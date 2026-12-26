/* Capa de datos: TODAS las peticiones REST de la app pasan por aquí.
 *
 * Tabla por dato { key, backendPath, publicFetch, ttl, cacheKey, check, persist, stale }:
 *   - publicFetch(params, H): pide el dato a la fuente pública y lo devuelve ya normalizado.
 *   - backendPath: ruta (o función de params) en API_BASE que devuelve ESE MISMO JSON normalizado.
 *   - ttl: frescura de la cache (memoria + localStorage, «hc:<cacheKey>»).
 * Con API_BASE vacía solo se usan las fuentes públicas. Con API_BASE (https), primero API_BASE + backendPath con un
 * plazo corto y, si falla o no pasa `check`, la fuente pública. El origen se apunta solo internamente (origin()).
 * Una petición por dato a la vez (single-flight); si la red falla se devuelve la última copia marcada `stale`;
 * un 429 abre una pausa con backoff durante la que no se vuelve a pedir ese dato.
 *
 * Navegador: window.HCData; Node: module.exports (lo usa tools/test-data.mjs con fetch simulado). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HCData = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // API_BASE válida: https, sin credenciales, sin query ni fragmento; sin barra final. Si no, ''.
  function validApiBase(s) {
    if (typeof s !== 'string' || !s.trim()) return '';
    var u;
    try { u = new URL(s.trim()); } catch (e) { return ''; }
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash) return '';
    return (u.origin + u.pathname).replace(/\/+$/, '');
  }

  function isNum(n) { return typeof n === 'number' && isFinite(n); }
  function num(x) { var n = typeof x === 'number' ? x : x == null ? NaN : +x; return isFinite(n) ? n : null; }

  // ---------- motor ----------
  function create(opts) {
    opts = opts || {};
    var doFetch = opts.fetch || (typeof fetch === 'function' ? fetch.bind(typeof self !== 'undefined' ? self : this) : null);
    var now = opts.now || function () { return Date.now(); };
    var storage = opts.storage || null; // { getItem, setItem, removeItem }
    var apiBase = validApiBase(opts.apiBase || '');
    var backendTimeout = opts.backendTimeout || 4000;
    var mem = {}, inflight = {}, cool = {}, origins = {}, defs = {}, hosts = {};
    var COOL_MIN = 15000, COOL_MAX = 600000, GUESS_MAX = 120000, HOST_OK_MS = 120000;

    // Límite por HOST: un 429 pausa ese host para todos los datos que lo usan. Los hosts de GUESS_429_HOSTS devuelven
    // el 429 sin cabecera CORS: el navegador solo ve un fallo de red sin status. En ellos se trata como límite (pausa
    // más corta, tope GUESS_MAX) si el host respondió hace poco o si es el segundo fallo de red seguido. En el resto
    // no: en las réplicas de contado ese mismo fallo es el 400 de un par inexistente (ver klines()).
    function hostOf(url) { var m = /^https?:\/\/([^/?#]+)/i.exec(url); return m ? m[1].toLowerCase() : ''; }
    function limitErr(h, retryAfter) {
      var e = new Error('pausa por límite'); e.status = 429; e.cooling = true; e.host = h;
      if (retryAfter) e.retryAfter = retryAfter;
      return e;
    }
    function hostCool(h, retryAfter, guessed) {
      var st = hosts[h] || (hosts[h] = { okAt: 0, netFails: 0, n: 0, until: 0 });
      st.n++;
      var wait = Math.min(guessed ? GUESS_MAX : COOL_MAX, Math.max(retryAfter || 0, COOL_MIN * Math.pow(2, st.n - 1)));
      st.until = now() + wait;
      return wait;
    }
    function fetchJson(url, timeoutMs) {
      var h = hostOf(url), st = hosts[h];
      if (st && now() < st.until) return Promise.reject(limitErr(h, st.until - now()));
      var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeoutMs || 10000);
      return Promise.resolve().then(function () {
        return doFetch(url, { signal: ctl ? ctl.signal : undefined, headers: { Accept: 'application/json' } });
      }).then(function (r) {
        var s = hosts[h] || (hosts[h] = { okAt: 0, netFails: 0, n: 0, until: 0 });
        s.netFails = 0;
        if (r.status === 429) {
          var ra = r.headers && r.headers.get ? +r.headers.get('Retry-After') : NaN;
          var e4 = limitErr(h, isFinite(ra) && ra > 0 ? ra * 1000 : 0); e4.cooling = false;
          hostCool(h, e4.retryAfter, false);
          throw e4;
        }
        s.okAt = now(); s.n = 0;
        if (!r.ok) {
          var e = new Error('HTTP ' + r.status); e.status = r.status;
          throw e;
        }
        return r.json();
      }, function (err) {
        // Plazo propio agotado (AbortError) = lentitud, no límite
        if (err && (err.name === 'AbortError' || err.status)) throw err;
        var s = hosts[h] || (hosts[h] = { okAt: 0, netFails: 0, n: 0, until: 0 });
        s.netFails++;
        if (GUESS_429_HOSTS[h] && (s.netFails >= 2 || (s.okAt && now() - s.okAt < HOST_OK_MS))) {
          var wait = hostCool(h, 0, true);
          var e2 = limitErr(h, wait); e2.cooling = false; e2.guessed = true;
          throw e2;
        }
        throw err;
      }).finally(function () { clearTimeout(timer); });
    }
    // ¿Alguno de estos datos está en pausa por límite? Claves de cache exactas o prefijos acabados en «:» ('coin:')
    function cooling(keys) {
      var t = now();
      return Object.keys(cool).some(function (k) {
        return cool[k].until > t && (keys || []).some(function (p) { return p.slice(-1) === ':' ? k.indexOf(p) === 0 : k === p; });
      });
    }
    function firstOk(urls, timeoutMs) {
      var i = 0, lastErr;
      function next() {
        if (i >= urls.length) return Promise.reject(lastErr || new Error('sin fuentes'));
        var u = urls[i++];
        return fetchJson(u, timeoutMs).catch(function (e) {
          if (e.status === 400) throw e; // «no existe»: otra réplica dirá lo mismo
          lastErr = e; return next();
        });
      }
      return next();
    }

    function store(key, v, persist) {
      var rec = { t: now(), v: v };
      mem[key] = rec;
      if (persist !== false && storage) { try { storage.setItem('hc:' + key, JSON.stringify(rec)); } catch (e) { /* cuota o modo privado */ } }
      return rec;
    }
    function stored(key, persist) {
      if (mem[key]) return mem[key];
      if (persist === false || !storage) return null;
      try {
        var raw = storage.getItem('hc:' + key);
        if (raw) { var rec = JSON.parse(raw); if (rec && rec.t) { mem[key] = rec; return rec; } }
      } catch (e) { /* ignorar */ }
      return null;
    }
    function drop(key) {
      delete mem[key];
      if (storage) { try { storage.removeItem('hc:' + key); } catch (e) { /* ignorar */ } }
    }

    // Devuelve { v, t, stale }. Cache fresca → sin red. Fallo con copia vieja → la copia marcada (salvo stale: false).
    function cached(key, ttlMs, fetcher, force, o) {
      o = o || {};
      var persist = o.persist, allowStale = o.stale !== false;
      var rec = stored(key, persist);
      if (!force && rec && now() - rec.t < ttlMs) return Promise.resolve({ v: rec.v, t: rec.t, stale: false });
      if (inflight[key]) return inflight[key];
      var c = cool[key];
      if (c && now() < c.until) {
        if (rec && allowStale) return Promise.resolve({ v: rec.v, t: rec.t, stale: true, cooling: true });
        var ce = new Error('pausa por límite'); ce.status = 429; ce.cooling = true;
        return Promise.reject(ce);
      }
      var p = Promise.resolve().then(fetcher).then(function (v) {
        delete cool[key];
        var r = store(key, v, persist);
        return { v: r.v, t: r.t, stale: false };
      }, function (e) {
        if (e && e.status === 429) {
          var n = (cool[key] ? cool[key].n : 0) + 1;
          var wait = Math.min(COOL_MAX, Math.max(e.retryAfter || 0, COOL_MIN * Math.pow(2, n - 1)));
          cool[key] = { n: n, until: now() + wait };
        }
        if (rec && allowStale) return { v: rec.v, t: rec.t, stale: true, err: e };
        throw e;
      }).finally(function () { delete inflight[key]; });
      inflight[key] = p;
      return p;
    }

    function define(spec) {
      if (!spec || !spec.key || typeof spec.publicFetch !== 'function') throw new Error('definición no válida');
      defs[spec.key] = spec;
    }
    function keyOf(spec, params) {
      if (typeof spec.cacheKey === 'function') return spec.cacheKey(params);
      if (typeof spec.cacheKey === 'string') return spec.cacheKey;
      return spec.key;
    }
    function pathOf(spec, params) {
      var p = typeof spec.backendPath === 'function' ? spec.backendPath(params) : spec.backendPath;
      return typeof p === 'string' && p.charAt(0) === '/' ? p : '';
    }
    // opts: { force, ttl, stale }
    function get(key, params, o) {
      var spec = defs[key];
      if (!spec) return Promise.reject(new Error('dato desconocido: ' + key));
      params = params || {};
      o = o || {};
      var ck = keyOf(spec, params);
      function pub() {
        return Promise.resolve().then(function () { return spec.publicFetch(params, H); })
          .then(function (v) { origins[ck] = 'public'; return v; });
      }
      function fetcher() {
        var path = apiBase ? pathOf(spec, params) : '';
        if (!path) return pub();
        return fetchJson(apiBase + path, backendTimeout).then(function (j) {
          var v = spec.fromBackend ? spec.fromBackend(j, params) : j;
          if (spec.check && !spec.check(v, params)) throw new Error('respuesta no válida');
          origins[ck] = 'backend';
          return v;
        }).catch(pub);
      }
      var ttl = o.ttl != null ? o.ttl : spec.ttl || 0;
      var p = cached(ck, ttl, fetcher, !!o.force, { persist: spec.persist, stale: o.stale != null ? o.stale : spec.stale });
      // clean: limpia lo que se pinta como enlace o imagen, venga de donde venga (backend, fuente pública o copia guardada)
      return spec.clean ? p.then(function (r) { r.v = spec.clean(r.v); return r; }) : p;
    }
    function peek(key, params) {
      var spec = defs[key];
      var rec = spec ? stored(keyOf(spec, params || {}), spec.persist) : null;
      return rec ? { v: rec.v, t: rec.t } : null;
    }
    function invalidate(key, params) { var spec = defs[key]; if (spec) drop(keyOf(spec, params || {})); }
    function busy(key, params) { var spec = defs[key]; return !!(spec && inflight[keyOf(spec, params || {})]); }

    var H = {
      fetchJson: fetchJson, firstOk: firstOk, num: num, ok: isNum, now: now,
      get: function (k, p, o) { return get(k, p, o); }
    };
    var api = {
      define: define, get: get, cached: cached, peek: peek, invalidate: invalidate, busy: busy, drop: drop,
      fetchJson: fetchJson, firstOk: firstOk, H: H,
      origin: function (ck) { return origins[ck] || null; }, cooling: cooling,
      apiBase: function () { return apiBase; },
      table: function () { return Object.keys(defs).map(function (k) { var d = defs[k]; return { key: k, backendPath: d.backendPath || null, ttl: d.ttl || 0 }; }); }
    };
    if (opts.table !== false) TABLE.forEach(define);
    return api;
  }

  // =====================================================================================================
  // Tabla de datos
  // =====================================================================================================
  var BINANCE_SPOT = ['https://api.binance.com', 'https://data-api.binance.vision', 'https://api.binance.us'];
  var FUT_A = 'https://fapi.binance.com', FUT_B = 'https://api.bybit.com';
  var NET_FULL = ['https://mempool.space', 'https://mempool.emzy.de'], NET_BASIC = 'https://blockstream.info';
  var DAY = 86400000;
  // Hosts cuyo 429 llega sin cabecera CORS (fallo de red sin status en el navegador)
  var GUESS_429_HOSTS = { 'api.coingecko.com': 1 };
  // Respaldo de mercados: símbolos con par USDT conocido
  var FALLBACK_SYMS = ['BTC', 'ETH', 'XRP', 'BNB', 'SOL', 'DOGE', 'TRX', 'ADA', 'LINK', 'AVAX', 'XLM', 'SUI', 'BCH',
    'HBAR', 'LTC', 'TON', 'DOT', 'UNI', 'PEPE', 'AAVE', 'NEAR', 'APT', 'ICP', 'ETC', 'TAO', 'ONDO', 'POL', 'ARB',
    'FIL', 'ATOM', 'RENDER', 'OP', 'INJ', 'SHIB', 'WLD', 'SEI', 'ALGO', 'VET', 'FET', 'TIA', 'STX', 'IMX', 'GRT',
    'JUP', 'ENA', 'BONK', 'LDO', 'CRV', 'SAND', 'TRUMP'];
  var DRV_COINS = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE', 'ADA', 'TRX', 'LINK', 'AVAX', 'SUI', 'LTC', 'DOT', 'BCH', 'HYPE'];
  var DRV_RES = { '1d': { a: '1d', b: '1d', bk: 'D', n: 30 }, '4h': { a: '4h', b: '4h', bk: '240', n: 180 } };

  function downsample(arr, n) {
    if (!Array.isArray(arr) || arr.length <= n) return arr || [];
    var out = [], step = (arr.length - 1) / (n - 1);
    for (var i = 0; i < n; i++) out.push(arr[Math.round(i * step)]);
    return out;
  }
  function qs(o) {
    return Object.keys(o).filter(function (k) { return o[k] != null && o[k] !== ''; })
      .map(function (k) { return encodeURIComponent(k) + '=' + encodeURIComponent(o[k]); }).join('&');
  }
  function bpath(name, params) { var q = qs(params || {}); return '/api/webapp/' + name + (q ? '?' + q : ''); }

  // Velas de contado. Fuera del host principal, el 400 de un par inexistente llega sin cabecera CORS (error de red
  // sin status): si ese host responde a /ping, el fallo era el par y se trata como 400.
  function klines(H, sym, tf, limit) {
    var i = 0, lastErr;
    function next() {
      if (i >= BINANCE_SPOT.length) return Promise.reject(lastErr || new Error('sin fuentes'));
      var h = BINANCE_SPOT[i++];
      var url = h + '/api/v3/klines?symbol=' + encodeURIComponent(sym + 'USDT') + '&interval=' + tf + '&limit=' + limit;
      return H.fetchJson(url, 12000).catch(function (e) {
        if (e.status === 400) throw e;
        if (e.status) { lastErr = e; return next(); }
        return H.fetchJson(h + '/api/v3/ping', 5000).then(function () {
          var bad = new Error('par inexistente'); bad.status = 400; throw bad;
        }, function () { lastErr = e; return next(); });
      });
    }
    return next();
  }

  // Tickers de 24 h (respaldo del tiempo real). Una lista con un símbolo inexistente da 400 entera: se parte en dos
  // hasta aislarlo (los inexistentes se recuerdan en `bad`). El último host no admite lista: ticker completo filtrado.
  function miniTickers(H, syms, bad) {
    var want = syms.filter(function (s) { return !bad[s]; });
    if (!want.length) return Promise.resolve([]);
    function one(host, list) {
      var url = host + '/api/v3/ticker/24hr?type=MINI&symbols=' + encodeURIComponent(JSON.stringify(list.map(function (s) { return s + 'USDT'; })));
      return H.fetchJson(url, 8000).catch(function (e) {
        if (e.status === 400 || e.status) throw e;
        return H.fetchJson(host + '/api/v3/ping', 4000).then(function () { var b = new Error('lista no válida'); b.status = 400; throw b; }, function () { throw e; });
      });
    }
    function split(host, list) {
      return one(host, list).catch(function (e) {
        if (e.status !== 400) throw e;
        if (list.length === 1) { bad[list[0]] = 1; return []; }
        var m = Math.ceil(list.length / 2);
        return Promise.all([split(host, list.slice(0, m)), split(host, list.slice(m))]).then(function (x) { return x[0].concat(x[1]); });
      });
    }
    function viaHost(i) {
      var host = BINANCE_SPOT[i];
      if (/binance\.us$/.test(host)) {
        return H.fetchJson(host + '/api/v3/ticker/24hr?type=MINI', 10000).then(function (rows) {
          var set = {}; want.forEach(function (s) { set[s + 'USDT'] = 1; });
          return (Array.isArray(rows) ? rows : []).filter(function (r) { return set[r.symbol]; });
        });
      }
      return split(host, want).catch(function (e) { if (i + 1 < BINANCE_SPOT.length) return viaHost(i + 1); throw e; });
    }
    return viaHost(0).then(function (rows) {
      return rows.map(function (r) {
        return { s: String(r.symbol || ''), c: num(r.lastPrice), o: num(r.openPrice), h: num(r.highPrice), l: num(r.lowPrice), q: num(r.quoteVolume), E: num(r.closeTime) };
      }).filter(function (r) { return /USDT$/.test(r.s) && r.c != null; });
    });
  }

  // ---------- ficha de moneda ----------
  var URL_RE = /^https?:\/\/[^\s"'<>\\]+$/i;
  var X_RE = /^[A-Za-z0-9_]{1,15}$/;
  function safeUrl(u) { return typeof u === 'string' && URL_RE.test(u) ? u : null; }
  function safeImg(u) { return typeof u === 'string' && /^https:\/\/[^\s"'<>\\]+$/i.test(u) ? u : ''; }
  function cleanCoin(v) {
    if (!v || typeof v !== 'object') return v;
    v.web = safeUrl(v.web); v.explorer = safeUrl(v.explorer); v.img = safeImg(v.img);
    v.x = typeof v.x === 'string' && X_RE.test(v.x) ? v.x : null;
    v.cats = Array.isArray(v.cats) ? v.cats.filter(function (c) { return typeof c === 'string'; }) : [];
    return v;
  }
  function cleanMarkets(v) {
    if (v && Array.isArray(v.coins)) v.coins.forEach(function (c) { if (c && typeof c === 'object') c.img = safeImg(c.img); });
    return v;
  }
  var NOISE_CAT_RE = /\bindex\b|portfolio|holdings|\bfund\b|binance|coinbase|okx|bybit|kraken|gate\.?io|kucoin|bitget|upbit|robinhood|launchpool|launchpad|hodler|airdrop|coingecko|alameda|ftx|yzi labs|world liberty/i;
  function usdOf(o) { return o && typeof o === 'object' ? num(o.usd) : null; }
  function reduceCoin(d) {
    var m = d && d.market_data;
    if (!m) throw new Error('vacío');
    var links = d.links || {};
    var web = (Array.isArray(links.homepage) ? links.homepage : []).filter(function (u) { return typeof u === 'string' && URL_RE.test(u); })[0] || null;
    var explorer = (Array.isArray(links.blockchain_site) ? links.blockchain_site : []).filter(function (u) { return typeof u === 'string' && URL_RE.test(u); })[0] || null;
    var x = typeof links.twitter_screen_name === 'string' && X_RE.test(links.twitter_screen_name) ? links.twitter_screen_name : null;
    var cats = (Array.isArray(d.categories) ? d.categories : []).filter(function (c) { return typeof c === 'string' && c.trim() && !NOISE_CAT_RE.test(c); })
      .map(function (c) { return c.trim().slice(0, 40); });
    cats = cats.filter(function (c, i) { return cats.indexOf(c) === i; }).slice(0, 6);
    var img = d.image && typeof d.image.small === 'string' && /^https:\/\//.test(d.image.small) ? d.image.small : '';
    var spark = m.sparkline_7d && Array.isArray(m.sparkline_7d.price) ? m.sparkline_7d.price.filter(isNum) : [];
    return {
      id: String(d.id || ''), sym: String(d.symbol || '').toUpperCase(), name: String(d.name || ''), img: img,
      rank: num(d.market_cap_rank != null ? d.market_cap_rank : m.market_cap_rank),
      price: usdOf(m.current_price),
      ch1h: usdOf(m.price_change_percentage_1h_in_currency), ch24: usdOf(m.price_change_percentage_24h_in_currency),
      ch7: usdOf(m.price_change_percentage_7d_in_currency), ch30: usdOf(m.price_change_percentage_30d_in_currency),
      ch1y: usdOf(m.price_change_percentage_1y_in_currency),
      ath: usdOf(m.ath), athPct: usdOf(m.ath_change_percentage), athDate: m.ath_date && m.ath_date.usd || null,
      atl: usdOf(m.atl), atlPct: usdOf(m.atl_change_percentage), atlDate: m.atl_date && m.atl_date.usd || null,
      cap: usdOf(m.market_cap), fdv: usdOf(m.fully_diluted_valuation), vol: usdOf(m.total_volume),
      hi24: usdOf(m.high_24h), lo24: usdOf(m.low_24h),
      circ: num(m.circulating_supply), total: num(m.total_supply), max: num(m.max_supply), maxInf: m.max_supply_infinite === true,
      cats: cats, web: web, explorer: explorer, x: x, spark: downsample(spark, 84)
    };
  }

  // ---------- red de Bitcoin: dos réplicas completas (recuerda la última que respondió) y una básica ----------
  var netPref = 0;
  function netFull(H, path) {
    var order = [netPref, 1 - netPref], i = 0, lastErr;
    function next() {
      if (i >= order.length) return Promise.reject(lastErr || new Error('sin réplica'));
      var k = order[i++];
      return H.fetchJson(NET_FULL[k] + path, 8000).then(function (j) { netPref = k; return j; }, function (e) { lastErr = e; return next(); });
    }
    return next();
  }
  function netBasic(H, path) { return H.fetchJson(NET_BASIC + path, 8000); }

  // ---------- derivados: principal con respaldo; un fallo de la principal la salta el resto de la sesión ----------
  var drvADown = false;
  function nul() { return null; }
  function pool(items, n, fn) {
    var out = new Array(items.length), i = 0;
    function worker() {
      if (i >= items.length) return Promise.resolve();
      var k = i++;
      return Promise.resolve().then(function () { return fn(items[k]); })
        .then(function (v) { out[k] = v; }, function () { out[k] = null; }).then(worker);
    }
    var ws = [];
    for (var w = 0; w < Math.min(n, items.length); w++) ws.push(worker());
    return Promise.all(ws).then(function () { return out; });
  }
  function bGet(H, path) {
    return H.fetchJson(FUT_B + path, 10000).then(function (j) {
      if (!j || j.retCode !== 0 || !j.result) throw new Error('respuesta no válida');
      return j.result;
    });
  }
  function withFallback(primary, alt) {
    if (drvADown) return alt();
    return primary().catch(function (e) {
      if (!e || e.status !== 400) drvADown = true;
      return alt();
    });
  }
  function annualOf(rate, hours) { return isNum(rate) && hours > 0 ? rate * (24 / hours) * 365 * 100 : null; }
  function drvRow(sym, rate, hours, oi, oiCh, ls, longPct, next) {
    return { sym: sym, rate: isNum(rate) ? rate : null, hours: hours, annual: annualOf(rate, hours), oi: isNum(oi) && oi > 0 ? oi : null,
      oiCh: isNum(oiCh) ? oiCh : null, ls: isNum(ls) && ls > 0 ? ls : null, longPct: isNum(longPct) ? longPct : null,
      next: isNum(next) && next > 0 ? next : null };
  }
  function drvHas(r) { return r && (r.rate != null || r.oi != null || r.ls != null); }

  var TABLE = [
    // Mercados: top 50 con sparkline de 7 días (precios, mapa, conversor)
    { key: 'markets', cacheKey: 'markets', ttl: 85000, backendPath: bpath('markets'), clean: cleanMarkets,
      check: function (v) { return v && Array.isArray(v.coins) && v.coins.length > 0; },
      publicFetch: function (p, H) {
        var url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1' +
          '&sparkline=true&price_change_percentage=24h%2C7d';
        return H.fetchJson(url, 12000).then(function (rows) {
          if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
          return {
            src: 'coingecko',
            coins: rows.map(function (c) {
              return {
                id: c.id, sym: String(c.symbol || '').toUpperCase(), name: c.name || '', img: c.image || '',
                price: c.current_price, cap: c.market_cap, vol: c.total_volume, rank: c.market_cap_rank,
                ch24: c.price_change_percentage_24h_in_currency != null ? c.price_change_percentage_24h_in_currency : c.price_change_percentage_24h,
                ch7: c.price_change_percentage_7d_in_currency,
                spark: downsample(c.sparkline_in_7d && c.sparkline_in_7d.price, 42)
              };
            })
          };
        });
      } },
    // Respaldo de mercados (sin 7 d ni capitalización): tickers de 24 h de los símbolos conocidos
    { key: 'marketsAlt', cacheKey: 'markets-bn', ttl: 55000,
      publicFetch: function (p, H) {
        var syms = encodeURIComponent(JSON.stringify(FALLBACK_SYMS.map(function (s) { return s + 'USDT'; })));
        var urls = BINANCE_SPOT.map(function (h) { return h + '/api/v3/ticker/24hr?type=MINI' + (/binance\.us$/.test(h) ? '' : '&symbols=' + syms); });
        return H.firstOk(urls, 15000).then(function (rows) {
          var by = {};
          rows.forEach(function (r) { if (/USDT$/.test(r.symbol)) by[r.symbol.slice(0, -4)] = r; });
          var coins = [];
          FALLBACK_SYMS.forEach(function (s) {
            var r = by[s]; if (!r) return;
            var last = +r.lastPrice, open = +r.openPrice;
            coins.push({ id: s.toLowerCase(), sym: s, name: s, img: '', price: last, cap: +r.quoteVolume, rank: coins.length + 1,
              ch24: open > 0 ? (last / open - 1) * 100 : null, ch7: null, spark: [] });
          });
          if (!coins.length) throw new Error('vacío');
          return { src: 'binance', coins: coins };
        });
      } },
    { key: 'global', cacheKey: 'global', ttl: 115000, backendPath: bpath('global'),
      check: function (v) { return v && isNum(v.cap); },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.coingecko.com/api/v3/global', 10000).then(function (j) {
          var g = j && j.data;
          if (!g || !g.total_market_cap) throw new Error('vacío');
          return { cap: g.total_market_cap.usd, vol: g.total_volume.usd, ch: g.market_cap_change_percentage_24h_usd,
            btc: g.market_cap_percentage.btc, eth: g.market_cap_percentage.eth };
        });
      } },
    { key: 'fng', cacheKey: 'fng', ttl: 590000, backendPath: bpath('fng'),
      check: function (v) { return Array.isArray(v) && v.length > 0; },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.alternative.me/fng/?limit=8', 10000).then(function (j) {
          if (!j || !Array.isArray(j.data) || !j.data.length) throw new Error('vacío');
          return j.data.map(function (d) { return { v: +d.value, c: d.value_classification, ts: +d.timestamp }; });
        });
      } },
    { key: 'fngHistory', cacheKey: 'fngh', ttl: 590000, backendPath: bpath('fng-history'),
      check: function (v) { return Array.isArray(v) && v.length > 0; },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.alternative.me/fng/?limit=400', 12000).then(function (j) {
          if (!j || !Array.isArray(j.data) || !j.data.length) throw new Error('vacío');
          var out = j.data.map(function (d) { return [+d.timestamp, +d.value]; })
            .filter(function (x) { return isNum(x[0]) && isNum(x[1]) && x[1] >= 0 && x[1] <= 100; });
          out.sort(function (a, b) { return a[0] - b[0]; });
          if (!out.length) throw new Error('vacío');
          return out;
        });
      } },
    // Funding de BTC: principal y respaldo (la principal da 451 en algunas regiones)
    { key: 'funding', cacheKey: 'funding', ttl: 55000, backendPath: bpath('funding', { sym: 'BTC' }),
      check: function (v) { return v && isNum(v.last); },
      publicFetch: function (p, H) {
        function mean(rates) { rates = rates.filter(isNum); return rates.length ? rates.reduce(function (a, b) { return a + b; }, 0) / rates.length : null; }
        return Promise.all([
          H.fetchJson(FUT_A + '/fapi/v1/premiumIndex?symbol=BTCUSDT', 10000),
          H.fetchJson(FUT_A + '/fapi/v1/fundingRate?symbol=BTCUSDT&limit=21', 10000)
        ]).then(function (res) {
          var pi = res[0], hist = res[1];
          if (!pi || !isNum(+pi.lastFundingRate)) throw new Error('vacío');
          return { src: 'a', last: +pi.lastFundingRate, next: +pi.nextFundingTime,
            avg: mean((Array.isArray(hist) ? hist : []).map(function (h) { return +h.fundingRate; })) };
        }).catch(function () {
          var okx = 'https://www.okx.com/api/v5/public/';
          return Promise.all([
            H.fetchJson(okx + 'funding-rate?instId=BTC-USDT-SWAP', 10000),
            H.fetchJson(okx + 'funding-rate-history?instId=BTC-USDT-SWAP&limit=21', 10000)
          ]).then(function (res) {
            var cur = res[0] && Array.isArray(res[0].data) ? res[0].data[0] : null;
            var hist = res[1] && Array.isArray(res[1].data) ? res[1].data : [];
            if (!cur || !isNum(+cur.fundingRate)) throw new Error('vacío');
            return { src: 'b', last: +cur.fundingRate, next: +cur.fundingTime,
              avg: mean(hist.map(function (h) { return +(h.realizedRate || h.fundingRate); })) };
          });
        });
      } },
    { key: 'coin', cacheKey: function (p) { return 'coin:' + p.id; }, ttl: 55000,
      backendPath: function (p) { return bpath('coin', { id: p.id }); }, clean: cleanCoin,
      check: function (v) { return v && typeof v.sym === 'string'; },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.coingecko.com/api/v3/coins/' + encodeURIComponent(p.id) +
          '?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=true', 12000).then(reduceCoin);
      } },
    { key: 'sym2id', cacheKey: function (p) { return 'sym2id:' + p.sym; }, ttl: DAY,
      backendPath: function (p) { return bpath('resolve', { sym: p.sym }); },
      check: function (v) { return typeof v === 'string' && v.length > 0; },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.coingecko.com/api/v3/search?query=' + encodeURIComponent(p.sym), 10000).then(function (j) {
          var list = j && Array.isArray(j.coins) ? j.coins : [];
          var exact = list.filter(function (c) { return c && String(c.symbol || '').toUpperCase() === p.sym; });
          exact.sort(function (a, b) { return (a.market_cap_rank || 1e9) - (b.market_cap_rank || 1e9); });
          if (!exact.length || typeof exact[0].id !== 'string') { var e = new Error('no existe'); e.notFound = true; throw e; }
          return exact[0].id;
        });
      } },
    { key: 'eurusd', cacheKey: 'eurusd', ttl: 6 * 3600000, backendPath: bpath('eurusd'),
      check: function (v) { return isNum(v) && v > 0; },
      publicFetch: function (p, H) {
        return H.fetchJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=EUR', 8000).then(function (j) {
          var r = j && j.rates && +j.rates.EUR;
          if (!isNum(r) || r <= 0) throw new Error('vacío');
          return r;
        }).catch(function () {
          return H.fetchJson('https://api.coingecko.com/api/v3/exchange_rates', 8000).then(function (j) {
            var r = j && j.rates, e = r && r.eur && +r.eur.value, u = r && r.usd && +r.usd.value;
            if (!isNum(e) || !isNum(u) || u <= 0) throw new Error('vacío');
            return e / u;
          });
        });
      } },
    // Velas: sin cache persistente (el gráfico las pide frescas; el comparador las guarda con su propia clave)
    { key: 'klines', cacheKey: function (p) { return 'kl:' + p.sym + ':' + p.tf + ':' + p.limit; }, ttl: 0, persist: false, stale: false,
      backendPath: function (p) { return bpath('klines', { sym: p.sym, tf: p.tf, limit: p.limit }); },
      check: function (v) { return Array.isArray(v); },
      publicFetch: function (p, H) { return klines(H, p.sym, p.tf, p.limit); } },
    // Tickers de 24 h de una lista (respaldo del tiempo real)
    { key: 'tickers', cacheKey: function (p) { return 'tk:' + p.syms.join(','); }, ttl: 0, persist: false, stale: false,
      backendPath: function (p) { return bpath('tickers', { syms: p.syms.join(',') }); },
      check: function (v) { return Array.isArray(v); },
      publicFetch: function (p, H) { return miniTickers(H, p.syms, p.bad || {}); } },

    // ---------- red de Bitcoin ----------
    { key: 'netBlocks', cacheKey: 'net:blocks', ttl: 25000, backendPath: bpath('btc/blocks'),
      check: function (v) { return v && Array.isArray(v.list) && v.list.length > 0; },
      publicFetch: function (p, H) {
        function map(arr, basic) {
          if (!Array.isArray(arr) || !arr.length) throw new Error('vacío');
          var out = arr.map(function (b) { return { h: num(b.height), ts: num(b.timestamp), tx: num(b.tx_count), size: num(b.size) }; })
            .filter(function (b) { return isNum(b.h) && isNum(b.ts); });
          if (!out.length) throw new Error('vacío');
          return { basic: basic, list: out.slice(0, 10) };
        }
        return netFull(H, '/api/v1/blocks').then(function (a) { return map(a, false); }, function () {
          return netBasic(H, '/api/blocks').then(function (a) { return map(a, true); });
        });
      } },
    { key: 'netFees', cacheKey: 'net:fees', ttl: 25000, backendPath: bpath('btc/fees'),
      check: function (v) { return v && isNum(v.fast); },
      publicFetch: function (p, H) {
        return netFull(H, '/api/v1/fees/recommended').then(function (f) {
          if (!f || !isNum(+f.fastestFee)) throw new Error('vacío');
          return { fast: +f.fastestFee, mid: num(f.halfHourFee), slow: num(f.hourFee) };
        }).catch(function () {
          return netBasic(H, '/api/fee-estimates').then(function (f) {
            if (!f || !isNum(+f['1'])) throw new Error('vacío');
            return { fast: +f['1'], mid: num(f['3']), slow: num(f['6']) };
          });
        });
      } },
    { key: 'netMempool', cacheKey: 'net:mempool', ttl: 25000, backendPath: bpath('btc/mempool'),
      check: function (v) { return v && isNum(v.count); },
      publicFetch: function (p, H) {
        function map(m) {
          if (!m || !isNum(+m.count)) throw new Error('vacío');
          return { count: +m.count, vsize: num(m.vsize), fee: num(m.total_fee) };
        }
        return netFull(H, '/api/mempool').then(map).catch(function () { return netBasic(H, '/api/mempool').then(map); });
      } },
    { key: 'netDiff', cacheKey: 'net:diff', ttl: 290000, backendPath: bpath('btc/difficulty'),
      check: function (v) { return v && isNum(v.pct); },
      publicFetch: function (p, H) {
        return netFull(H, '/api/v1/difficulty-adjustment').then(function (d) {
          if (!d || !isNum(+d.progressPercent)) throw new Error('vacío');
          return { pct: +d.progressPercent, ch: num(d.difficultyChange), date: num(d.estimatedRetargetDate), left: num(d.remainingBlocks),
            prev: num(d.previousRetarget), avg: num(d.timeAvg), next: num(d.nextRetargetHeight) };
        });
      } },
    { key: 'netHashrate', cacheKey: 'net:hr', ttl: 590000, backendPath: bpath('btc/hashrate'),
      check: function (v) { return v && isNum(v.hr); },
      publicFetch: function (p, H) {
        return netFull(H, '/api/v1/mining/hashrate/3d').then(function (d) {
          if (!d || !isNum(+d.currentHashrate)) throw new Error('vacío');
          return { hr: +d.currentHashrate, diff: num(d.currentDifficulty) };
        });
      } },
    // Marca de tiempo del bloque de hace 2016 (ritmo real); se vuelve a pedir si cambia de época de 2016 bloques
    { key: 'netRate', cacheKey: function (p) { return 'net:rate:' + Math.floor(p.tip / 144); }, ttl: 3600000,
      backendPath: function (p) { return bpath('btc/block', { height: p.tip - 2016 }); },
      check: function (v) { return v && isNum(v.ts) && isNum(v.h); },
      publicFetch: function (p, H) {
        var h = p.tip - 2016;
        function first(arr) {
          var b = Array.isArray(arr) ? arr[0] : null;
          if (!b || +b.height !== h || !isNum(+b.timestamp)) throw new Error('vacío');
          return { h: h, ts: +b.timestamp };
        }
        return netFull(H, '/api/v1/blocks/' + h).then(first).catch(function () { return netBasic(H, '/api/blocks/' + h).then(first); });
      } },
    { key: 'netPrice', cacheKey: 'net:px', ttl: 300000, backendPath: bpath('btc/price'),
      check: function (v) { return isNum(v); },
      publicFetch: function (p, H) {
        return netFull(H, '/api/v1/prices').then(function (r) { if (!r || !isNum(+r.USD)) throw new Error('vacío'); return +r.USD; });
      } },

    // ---------- derivados ----------
    { key: 'drvIntervals', cacheKey: 'drv:iv', ttl: DAY,
      publicFetch: function (p, H) {
        return H.fetchJson(FUT_A + '/fapi/v1/fundingInfo', 12000).then(function (rows) {
          var m = {};
          (Array.isArray(rows) ? rows : []).forEach(function (r) {
            var s = String(r.symbol || '');
            if (/USDT$/.test(s) && DRV_COINS.indexOf(s.slice(0, -4)) >= 0 && +r.fundingIntervalHours > 0) m[s] = +r.fundingIntervalHours;
          });
          return m;
        });
      } },
    { key: 'drvTable', cacheKey: 'drv:tbl', ttl: 55000, backendPath: bpath('derivs'),
      check: function (v) { return v && Array.isArray(v.rows) && v.rows.length > 0; },
      publicFetch: function (p, H) {
        function tableA() {
          return Promise.all([
            H.fetchJson(FUT_A + '/fapi/v1/premiumIndex', 12000),
            H.get('drvIntervals').then(function (r) { return r.v || {}; }, function () { return {}; })
          ]).then(function (res) {
            var by = {};
            (Array.isArray(res[0]) ? res[0] : []).forEach(function (x) { by[x.symbol] = x; });
            if (!by.BTCUSDT) throw new Error('vacío');
            var iv = res[1];
            return pool(DRV_COINS, 5, function (s) {
              var sym = s + 'USDT', pi = by[sym];
              if (!pi) return null;
              return Promise.all([
                H.fetchJson(FUT_A + '/futures/data/openInterestHist?symbol=' + sym + '&period=1h&limit=25', 10000).catch(nul),
                H.fetchJson(FUT_A + '/futures/data/globalLongShortAccountRatio?symbol=' + sym + '&period=1h&limit=1', 10000).catch(nul)
              ]).then(function (x) {
                var oi = Array.isArray(x[0]) ? x[0] : [];
                var ls = Array.isArray(x[1]) && x[1].length ? x[1][x[1].length - 1] : null;
                var now = oi.length ? +oi[oi.length - 1].sumOpenInterestValue : null;
                var old = oi.length > 1 ? +oi[0].sumOpenInterestValue : null;
                return drvRow(s, +pi.lastFundingRate, iv[sym] || 8, now, old > 0 && isNum(now) ? (now / old - 1) * 100 : null,
                  ls ? +ls.longShortRatio : null, ls ? +ls.longAccount * 100 : null, +pi.nextFundingTime);
              });
            });
          }).then(function (rows) {
            rows = rows.filter(drvHas);
            if (!rows.length) throw new Error('vacío');
            return { src: 'a', rows: rows };
          });
        }
        function tableB() {
          return pool(DRV_COINS, 5, function (s) {
            var q = 'category=linear&symbol=' + s + 'USDT';
            return Promise.all([
              bGet(H, '/v5/market/tickers?' + q),
              bGet(H, '/v5/market/open-interest?' + q + '&intervalTime=1h&limit=25').catch(nul),
              bGet(H, '/v5/market/account-ratio?' + q + '&period=1h&limit=1').catch(nul)
            ]).then(function (x) {
              var tk = x[0].list && x[0].list[0];
              if (!tk) return null;
              var hist = x[1] && Array.isArray(x[1].list) ? x[1].list : [];
              var old = hist.length > 1 ? +hist[hist.length - 1].openInterest : null;
              var mark = +tk.markPrice, prev = +tk.prevPrice24h;
              var ch = old > 0 && prev > 0 && mark > 0 ? ((+tk.openInterest * mark) / (old * prev) - 1) * 100 : null;
              var ar = x[2] && Array.isArray(x[2].list) ? x[2].list[0] : null;
              var buy = ar ? +ar.buyRatio : null, sell = ar ? +ar.sellRatio : null;
              return drvRow(s, +tk.fundingRate, +tk.fundingIntervalHour || 8, +tk.openInterestValue, ch,
                buy > 0 && sell > 0 ? buy / sell : null, isNum(buy) ? buy * 100 : null, +tk.nextFundingTime);
            });
          }).then(function (rows) {
            rows = rows.filter(drvHas);
            if (!rows.length) throw new Error('vacío');
            return { src: 'b', rows: rows };
          });
        }
        return withFallback(tableA, tableB);
      } },
    { key: 'drvFunding', cacheKey: function (p) { return 'drv:f:' + p.sym; }, ttl: 55000,
      backendPath: function (p) { return bpath('derivs/funding', { sym: p.sym }); },
      check: function (v) { return Array.isArray(v) && v.length > 0; },
      publicFetch: function (p, H) {
        var since = H.now() - 30 * DAY;
        return withFallback(function () {
          return H.fetchJson(FUT_A + '/fapi/v1/fundingRate?symbol=' + p.sym + 'USDT&startTime=' + since + '&limit=1000', 10000).then(function (rows) {
            if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
            return rows.map(function (r) { return [Math.floor(+r.fundingTime / 1000), +r.fundingRate]; });
          });
        }, function () {
          return bGet(H, '/v5/market/funding/history?category=linear&symbol=' + p.sym + 'USDT&limit=200').then(function (res) {
            var l = (res.list || []).filter(function (r) { return +r.fundingRateTimestamp >= since; })
              .map(function (r) { return [Math.floor(+r.fundingRateTimestamp / 1000), +r.fundingRate]; }).reverse();
            if (!l.length) throw new Error('vacío');
            return l;
          });
        });
      } },
    { key: 'drvOi', cacheKey: function (p) { return 'drv:oi:' + p.sym + ':' + p.res; }, ttl: 55000,
      backendPath: function (p) { return bpath('derivs/oi', { sym: p.sym, res: p.res }); },
      check: function (v) { return Array.isArray(v) && v.length > 0; },
      publicFetch: function (p, H) {
        var r = DRV_RES[p.res];
        return withFallback(function () {
          return H.fetchJson(FUT_A + '/futures/data/openInterestHist?symbol=' + p.sym + 'USDT&period=' + r.a + '&limit=' + r.n, 10000).then(function (rows) {
            if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
            return rows.map(function (x) { return [Math.floor(+x.timestamp / 1000), +x.sumOpenInterestValue]; });
          });
        }, function () {
          var q = 'category=linear&symbol=' + p.sym + 'USDT';
          return Promise.all([
            bGet(H, '/v5/market/open-interest?' + q + '&intervalTime=' + r.b + '&limit=' + r.n),
            bGet(H, '/v5/market/kline?' + q + '&interval=' + r.bk + '&limit=' + r.n)
          ]).then(function (x) {
            var px = {};
            (x[1].list || []).forEach(function (k) { px[k[0]] = +k[1]; });
            var l = (x[0].list || []).map(function (o) { var c = px[o.timestamp]; return c > 0 ? [Math.floor(+o.timestamp / 1000), +o.openInterest * c] : null; })
              .filter(Boolean).reverse();
            if (!l.length) throw new Error('vacío');
            return l;
          });
        });
      } },
    { key: 'drvLs', cacheKey: function (p) { return 'drv:ls:' + p.sym + ':' + p.res; }, ttl: 55000,
      backendPath: function (p) { return bpath('derivs/ls', { sym: p.sym, res: p.res }); },
      check: function (v) { return Array.isArray(v) && v.length > 0; },
      publicFetch: function (p, H) {
        var r = DRV_RES[p.res];
        return withFallback(function () {
          return H.fetchJson(FUT_A + '/futures/data/globalLongShortAccountRatio?symbol=' + p.sym + 'USDT&period=' + r.a + '&limit=' + r.n, 10000).then(function (rows) {
            if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
            return rows.map(function (x) { return [Math.floor(+x.timestamp / 1000), +x.longShortRatio, +x.longAccount * 100]; });
          });
        }, function () {
          return bGet(H, '/v5/market/account-ratio?category=linear&symbol=' + p.sym + 'USDT&period=' + r.b + '&limit=' + r.n).then(function (res2) {
            var l = (res2.list || []).map(function (x) {
              var b = +x.buyRatio, s = +x.sellRatio;
              return b > 0 && s > 0 ? [Math.floor(+x.timestamp / 1000), b / s, b * 100] : null;
            }).filter(Boolean).reverse();
            if (!l.length) throw new Error('vacío');
            return l;
          });
        });
      } }
  ];

  return {
    create: create, validApiBase: validApiBase, downsample: downsample, annualOf: annualOf,
    FALLBACK_SYMS: FALLBACK_SYMS, DRV_COINS: DRV_COINS, DRV_RES: DRV_RES, BINANCE_SPOT: BINANCE_SPOT
  };
});
