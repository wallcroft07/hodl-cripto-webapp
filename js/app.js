/* HODL Cripto · panel de mercado (Mini App de Telegram de @hodl_cripto_bot).
 * JS plano sin build. Fuentes públicas sin clave y con CORS: CoinGecko, Binance, alternative.me. */
(function () {
  'use strict';

  // ---------- i18n ----------
  var STR = {
    es: {
      skip: 'Saltar al contenido', subtitle: 'Panel de mercado', refresh: 'Actualizar',
      'tab.prices': 'Precios', 'tab.chart': 'Gráfico', 'tab.heatmap': 'Mapa', 'tab.summary': 'Resumen',
      search: 'Buscar moneda', searchPh: 'Buscar (btc, ethereum…)', 'col.coin': 'Moneda', 'col.price': 'Precio',
      symbol: 'Moneda', timeframe: 'Temporalidad', period: 'Periodo',
      chartNote: 'Velas de Binance (par USDT), hora local. Pellizca para hacer zoom y arrastra para moverte.',
      hmHint: 'Top 50 sin estables · tamaño según capitalización',
      hmHintFallback: 'Monedas de Binance · tamaño según volumen 24 h (CoinGecko no responde)',
      fng: 'Miedo y codicia', global: 'Mercado global', funding: 'Funding de BTC',
      footer: 'Datos: Binance, CoinGecko, alternative.me · no es asesoramiento · <a href="https://t.me/hodl_cripto_bot" target="_blank" rel="noopener">@hodl_cripto_bot</a>',
      tvCredit: 'Gráficos: <a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView Lightweight Charts™</a> (Apache-2.0)',
      loading: 'Cargando…', retry: 'Reintentar', noResults: 'Sin resultados para «{q}».',
      errPrices: 'No se pudieron cargar los precios.', errChart: 'No se pudo cargar el gráfico.',
      errHeatmap: 'No se pudo cargar el mapa de calor.', errCard: 'Fuente no disponible ahora mismo.',
      noPair: 'Binance no tiene el par {s}/USDT.', stale: 'Datos guardados de hace {a} (la fuente no responde).',
      fallback: 'CoinGecko no responde: precios de Binance (sin 7d ni capitalización).',
      updated: 'Actualizado: {t}', ago: 'hace {a}', yesterday: 'Ayer', lastWeek: 'Hace una semana',
      totalCap: 'Capitalización total', vol24: 'Volumen 24 h', change24: 'Variación 24 h',
      btcDom: 'Dominancia BTC', ethDom: 'Dominancia ETH', others: 'Resto',
      lastRate: 'Último (8 h)', avg7d: 'Media 7 días', annual: 'Anualizado (7 d)', nextFunding: 'Próximo cobro',
      fundingNote: 'Perpetuo BTCUSDT de Binance. Positivo: los largos pagan a los cortos.',
      fundingNoteOkx: 'Perpetuo BTC-USDT de OKX (Binance no responde). Positivo: los largos pagan a los cortos.',
      fundingHot: 'caliente', fundingNeutral: 'normal', fundingCold: 'negativo',
      'fng.Extreme Fear': 'Miedo extremo', 'fng.Fear': 'Miedo', 'fng.Neutral': 'Neutral',
      'fng.Greed': 'Codicia', 'fng.Extreme Greed': 'Codicia extrema',
      open: 'A', high: 'Máx', low: 'Mín', close: 'C', vol: 'Vol', openChart: 'Abrir gráfico de {s}'
    },
    en: {
      skip: 'Skip to content', subtitle: 'Market dashboard', refresh: 'Refresh',
      'tab.prices': 'Prices', 'tab.chart': 'Chart', 'tab.heatmap': 'Heatmap', 'tab.summary': 'Overview',
      search: 'Search coin', searchPh: 'Search (btc, ethereum…)', 'col.coin': 'Coin', 'col.price': 'Price',
      symbol: 'Coin', timeframe: 'Timeframe', period: 'Period',
      chartNote: 'Binance candles (USDT pair), local time. Pinch to zoom and drag to pan.',
      hmHint: 'Top 50 ex-stablecoins · size by market cap',
      hmHintFallback: 'Binance coins · size by 24h volume (CoinGecko not responding)',
      fng: 'Fear & Greed', global: 'Global market', funding: 'BTC funding',
      footer: 'Data: Binance, CoinGecko, alternative.me · not financial advice · <a href="https://t.me/hodl_cripto_bot" target="_blank" rel="noopener">@hodl_cripto_bot</a>',
      tvCredit: 'Charts: <a href="https://www.tradingview.com/" target="_blank" rel="noopener">TradingView Lightweight Charts™</a> (Apache-2.0)',
      loading: 'Loading…', retry: 'Retry', noResults: 'No results for “{q}”.',
      errPrices: 'Could not load prices.', errChart: 'Could not load the chart.',
      errHeatmap: 'Could not load the heatmap.', errCard: 'Source unavailable right now.',
      noPair: 'Binance has no {s}/USDT pair.', stale: 'Saved data from {a} ago (source not responding).',
      fallback: 'CoinGecko is not responding: Binance prices (no 7d or market cap).',
      updated: 'Updated: {t}', ago: '{a} ago', yesterday: 'Yesterday', lastWeek: 'Last week',
      totalCap: 'Total market cap', vol24: '24h volume', change24: '24h change',
      btcDom: 'BTC dominance', ethDom: 'ETH dominance', others: 'Others',
      lastRate: 'Last (8h)', avg7d: '7-day average', annual: 'Annualized (7d)', nextFunding: 'Next payment',
      fundingNote: 'Binance BTCUSDT perpetual. Positive: longs pay shorts.',
      fundingNoteOkx: 'OKX BTC-USDT perpetual (Binance not responding). Positive: longs pay shorts.',
      fundingHot: 'hot', fundingNeutral: 'normal', fundingCold: 'negative',
      'fng.Extreme Fear': 'Extreme fear', 'fng.Fear': 'Fear', 'fng.Neutral': 'Neutral',
      'fng.Greed': 'Greed', 'fng.Extreme Greed': 'Extreme greed',
      open: 'O', high: 'H', low: 'L', close: 'C', vol: 'Vol', openChart: 'Open {s} chart'
    }
  };

  var params = new URLSearchParams(location.search);
  var tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
  var inTg = !!(tg && tg.initData);

  function pickLang() {
    var q = (params.get('lang') || '').toLowerCase();
    if (q === 'es' || q === 'en') return q;
    var lc = tg && tg.initDataUnsafe && tg.initDataUnsafe.user && tg.initDataUnsafe.user.language_code;
    if (lc && /^en/i.test(lc)) return 'en';
    return 'es';
  }
  var LANG = pickLang();
  function t(key, vars) {
    var s = (STR[LANG] && STR[LANG][key]) || STR.es[key] || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, function (_, k) { return vars[k] == null ? '' : String(vars[k]); });
    return s;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function applyI18n() {
    document.documentElement.lang = LANG;
    document.title = LANG === 'en' ? 'HODL Cripto · Market dashboard' : 'HODL Cripto · Panel de mercado';
    document.querySelectorAll('[data-i18n]').forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-html]').forEach(function (el) { el.innerHTML = t(el.dataset.i18nHtml); });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) { el.placeholder = t(el.dataset.i18nPh); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  }

  // ---------- formato (es-ES, como el bot: coma decimal, punto de miles, − U+2212) ----------
  var nfCache = {};
  function nf(min, max) {
    var k = min + ':' + max;
    if (!nfCache[k]) {
      var o = { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: 'always' }, f;
      try { f = new Intl.NumberFormat('es-ES', o); }
      catch (e) { o.useGrouping = true; f = new Intl.NumberFormat('es-ES', o); }
      // Motores sin useGrouping:'always' (Safari < 15.4) lo leen como true y es-ES no agrupa 4 cifras: 8432 → 8.432 a mano
      if (f.format(1000) === '1000') {
        var plain = new Intl.NumberFormat('es-ES', { minimumFractionDigits: min, maximumFractionDigits: max, useGrouping: false });
        f = { format: function (n) {
          var parts = plain.format(n).split(',');
          parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, '.');
          return parts.join(',');
        } };
      }
      nfCache[k] = f;
    }
    return nfCache[k];
  }
  function ok(n) { return typeof n === 'number' && isFinite(n); }
  var NA = LANG === 'en' ? 'n/a' : 'n/d';
  function fmtNum(n, dec) { if (!ok(n)) return NA; return (n < 0 ? '−' : '') + nf(dec, dec).format(Math.abs(n)); }
  function fmtPrice(n) {
    if (!ok(n)) return NA;
    var a = Math.abs(n), s;
    if (a >= 1) s = nf(2, 2).format(a);
    else if (a === 0) s = '0';
    else { var z = -Math.floor(Math.log10(a)); s = nf(0, Math.min(20, Math.max(4, z + 3))).format(a); }
    return (n < 0 ? '−' : '') + s;
  }
  function fmtUsdPrice(n) { return ok(n) ? (n < 0 ? '−$' : '$') + fmtPrice(Math.abs(n)) : NA; }
  function fmtPct(n, dec, signed) {
    if (!ok(n)) return NA;
    dec = dec == null ? 2 : dec;
    var abs = nf(dec, dec).format(Math.abs(n));
    var zero = Number(Math.abs(n).toFixed(dec)) === 0;
    return (n < 0 && !zero ? '−' : n > 0 && !zero && signed ? '+' : '') + abs + '%';
  }
  function compactAbs(a, dec) {
    var units = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (var i = 0; i < units.length; i++) if (a >= units[i][0]) return nf(0, dec).format(a / units[i][0]) + units[i][1];
    return nf(0, dec).format(a);
  }
  function fmtUsdShort(n, dec) { return ok(n) ? (n < 0 ? '−' : '') + '$' + compactAbs(Math.abs(n), dec == null ? 2 : dec) : NA; }
  function fmtAge(ms) {
    var m = Math.round(ms / 60000);
    if (m < 1) return LANG === 'en' ? '<1 min' : '<1 min';
    if (m < 60) return m + ' min';
    var h = Math.round(m / 60);
    return h + ' h';
  }
  function fmtClock(d) {
    return new Intl.DateTimeFormat(LANG === 'en' ? 'en-GB' : 'es-ES', { hour: '2-digit', minute: '2-digit' }).format(d);
  }
  function fmtDateTime(d) {
    return new Intl.DateTimeFormat(LANG === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(d);
  }
  // Clase de color: un valor que redondea a cero (2 decimales) va sin color, como fmtPct
  function cls(n) { return ok(n) && Math.abs(n) >= 0.005 ? (n > 0 ? 'up' : 'down') : ''; }

  // ---------- tema ----------
  function scheme() {
    var q = params.get('theme');
    if (q === 'light' || q === 'dark') return q;
    if (inTg && tg.colorScheme) return tg.colorScheme;
    return 'dark';
  }
  function cssVar(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }
  function applyTheme() {
    var root = document.documentElement;
    var s = scheme();
    root.dataset.scheme = s;
    ['--bg', '--bg2', '--card', '--text', '--muted', '--accent', '--accent-text'].forEach(function (v) { root.style.removeProperty(v); });
    if (s === 'light' && inTg && tg.themeParams) {
      var p = tg.themeParams;
      if (p.bg_color) root.style.setProperty('--bg', p.bg_color);
      if (p.secondary_bg_color) { root.style.setProperty('--bg2', p.secondary_bg_color); root.style.setProperty('--card', p.secondary_bg_color); }
      if (p.text_color) root.style.setProperty('--text', p.text_color);
      if (p.hint_color) root.style.setProperty('--muted', p.hint_color);
      if (p.button_color) root.style.setProperty('--accent', p.button_color);
      if (p.button_text_color) root.style.setProperty('--accent-text', p.button_text_color);
    }
    var bg = cssVar('--bg');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', bg);
    if (inTg && tg.isVersionAtLeast && tg.isVersionAtLeast('6.1')) {
      try { tg.setHeaderColor(bg); tg.setBackgroundColor(bg); } catch (e) { /* cliente antiguo */ }
    }
    if (chart) styleChart();
    if (lastMarkets) renderHeatmap();
  }

  // ---------- red y cache ----------
  function fetchJson(url, timeoutMs) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, timeoutMs || 10000);
    return fetch(url, { signal: ctl ? ctl.signal : undefined, headers: { Accept: 'application/json' } })
      .then(function (r) {
        if (!r.ok) { var e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
        return r.json();
      })
      .finally(function () { clearTimeout(timer); });
  }
  function firstOk(urls, timeoutMs) {
    var i = 0, lastErr;
    function next() {
      if (i >= urls.length) return Promise.reject(lastErr || new Error('sin fuentes'));
      var u = urls[i++];
      return fetchJson(u, timeoutMs).catch(function (e) {
        // Un 400 es "este símbolo no existe": otra réplica dirá lo mismo
        if (e.status === 400) throw e;
        lastErr = e; return next();
      });
    }
    return next();
  }

  var mem = {};
  var inflight = {};
  function store(key, v) {
    var rec = { t: Date.now(), v: v };
    mem[key] = rec;
    try { localStorage.setItem('hc:' + key, JSON.stringify(rec)); } catch (e) { /* cuota o modo privado */ }
    return rec;
  }
  function stored(key) {
    if (mem[key]) return mem[key];
    try {
      var raw = localStorage.getItem('hc:' + key);
      if (raw) { var rec = JSON.parse(raw); if (rec && rec.t) { mem[key] = rec; return rec; } }
    } catch (e) { /* ignorar */ }
    return null;
  }
  // Devuelve { v, t, stale }. Cache fresca → sin red; si la red falla y hay copia vieja, la usa marcada.
  function cached(key, ttlMs, fetcher, force) {
    var rec = stored(key);
    if (!force && rec && Date.now() - rec.t < ttlMs) return Promise.resolve({ v: rec.v, t: rec.t, stale: false });
    if (inflight[key]) return inflight[key];
    var p = fetcher().then(function (v) {
      var r = store(key, v); return { v: r.v, t: r.t, stale: false };
    }, function (e) {
      if (rec) return { v: rec.v, t: rec.t, stale: true, err: e };
      throw e;
    }).finally(function () { delete inflight[key]; });
    inflight[key] = p;
    return p;
  }

  var BINANCE_SPOT = ['https://api.binance.com', 'https://data-api.binance.vision', 'https://api.binance.us'];

  // ---------- mercados (precios + mapa de calor + sparklines: UNA llamada a CoinGecko) ----------
  var FALLBACK_SYMS = ['BTC', 'ETH', 'XRP', 'BNB', 'SOL', 'DOGE', 'TRX', 'ADA', 'LINK', 'AVAX', 'XLM', 'SUI', 'BCH',
    'HBAR', 'LTC', 'TON', 'DOT', 'UNI', 'PEPE', 'AAVE', 'NEAR', 'APT', 'ICP', 'ETC', 'TAO', 'ONDO', 'POL', 'ARB',
    'FIL', 'ATOM', 'RENDER', 'OP', 'INJ', 'SHIB', 'WLD', 'SEI', 'ALGO', 'VET', 'FET', 'TIA', 'STX', 'IMX', 'GRT',
    'JUP', 'ENA', 'BONK', 'LDO', 'CRV', 'SAND', 'TRUMP'];
  // Monedas sin par USDT útil en Binance (estables, envueltas, staking)
  var NO_CHART = { USDT: 1, USDC: 1, DAI: 1, USDE: 1, FDUSD: 1, USDS: 1, TUSD: 1, PYUSD: 1, USD1: 1, BUIDL: 1, USDTB: 1,
    STETH: 1, WSTETH: 1, WBTC: 1, WETH: 1, WEETH: 1, WBETH: 1, CBBTC: 1, RSETH: 1, METH: 1, LBTC: 1, SUSDE: 1, BSC_USD: 1,
    'BSC-USD': 1, USDY: 1, USYC: 1, RLUSD: 1, USD0: 1, GHO: 1, FRAX: 1, EURC: 1, JITOSOL: 1, BNSOL: 1, CBETH: 1, RETH: 1, SOLVBTC: 1, USDT0: 1, XAUT: 1, PAXG: 1, LEO: 1, OKB: 1, CRO: 1, GT: 1 };

  // Estables fuera del mapa de calor (ocupan sitio sin moverse): lista + heurística de precio fijo
  var STABLES = { USYC: 1, BUIDL: 1, DAI: 1, GHO: 1, FRAX: 1, USDTB: 1, USD1: 1, USDT0: 1, SUSDE: 1, SUSDS: 1, USDY: 1, OUSG: 1 };
  function isStable(c) {
    if (/^(USD|EUR)/.test(c.sym) || /USD$/.test(c.sym) || STABLES[c.sym]) return true;
    return ok(c.price) && Math.abs(c.price - 1) < 0.02 && ok(c.ch7) && Math.abs(c.ch7) < 0.6 && ok(c.ch24) && Math.abs(c.ch24) < 0.4;
  }
  function downsample(arr, n) {
    if (!Array.isArray(arr) || arr.length <= n) return arr || [];
    var out = [], step = (arr.length - 1) / (n - 1);
    for (var i = 0; i < n; i++) out.push(arr[Math.round(i * step)]);
    return out;
  }
  function loadCoinGecko() {
    var url = 'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=50&page=1' +
      '&sparkline=true&price_change_percentage=24h%2C7d';
    return fetchJson(url, 12000).then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
      return {
        src: 'coingecko',
        coins: rows.map(function (c) {
          return {
            id: c.id, sym: String(c.symbol || '').toUpperCase(), name: c.name || '', img: c.image || '',
            price: c.current_price, cap: c.market_cap, rank: c.market_cap_rank,
            ch24: c.price_change_percentage_24h_in_currency != null ? c.price_change_percentage_24h_in_currency : c.price_change_percentage_24h,
            ch7: c.price_change_percentage_7d_in_currency,
            spark: downsample(c.sparkline_in_7d && c.sparkline_in_7d.price, 42)
          };
        })
      };
    });
  }
  function loadBinanceFallback() {
    // Solo los símbolos de la lista (~14 KB en vez de ~1 MB). binance.us no tiene todos y con uno
    // inexistente responde 400 a toda la lista: allí va el ticker completo, que es pequeño.
    var syms = encodeURIComponent(JSON.stringify(FALLBACK_SYMS.map(function (s) { return s + 'USDT'; })));
    var urls = BINANCE_SPOT.map(function (h) {
      return h + '/api/v3/ticker/24hr?type=MINI' + (/binance\.us$/.test(h) ? '' : '&symbols=' + syms);
    });
    return firstOk(urls, 15000).then(function (rows) {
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
  }
  function loadMarkets(force) {
    return cached('markets', 120000, function () { return loadCoinGecko(); }, force).catch(function () {
      return cached('markets-bn', 60000, loadBinanceFallback, force);
    });
  }

  // ---------- vista: precios ----------
  var lastMarkets = null;
  var $ = function (id) { return document.getElementById(id); };

  function sparkSvg(pts, up) {
    if (!pts || pts.length < 2) return '<span></span>';
    var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), rng = max - min || 1;
    var w = 72, h = 28, d = '';
    pts.forEach(function (p, i) {
      var x = (i / (pts.length - 1)) * w, y = h - 2 - ((p - min) / rng) * (h - 4);
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    });
    return '<svg class="spark" viewBox="0 0 72 28" aria-hidden="true"><path d="' + d + '" fill="none" stroke="var(' +
      (up ? '--up' : '--down') + ')" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  }
  function statusHtml(msg, retryFn) {
    return '<div class="err">' + esc(msg) + '</div>' + (retryFn ? '<button class="btn" type="button" data-retry>' + esc(t('retry')) + '</button>' : '');
  }
  function showStatus(el, msg, retryFn) {
    el.innerHTML = statusHtml(msg, retryFn);
    var b = el.querySelector('[data-retry]');
    if (b) b.addEventListener('click', retryFn);
  }
  function skeleton(n) { var s = ''; for (var i = 0; i < n; i++) s += '<li class="skel" aria-hidden="true"></li>'; return s; }

  function renderPrices() {
    var list = $('price-list');
    if (!lastMarkets) return;
    var q = $('search').value.trim().toLowerCase();
    var coins = lastMarkets.v.coins.filter(function (c) {
      return !q || c.sym.toLowerCase().indexOf(q) >= 0 || c.name.toLowerCase().indexOf(q) >= 0 || c.id.indexOf(q) >= 0;
    });
    if (!q) coins = coins.slice(0, 20);
    list.innerHTML = coins.map(function (c) {
      var spark = sparkSvg(c.spark, c.spark.length > 1 && c.spark[c.spark.length - 1] >= c.spark[0]);
      var img = c.img ? '<img src="' + esc(c.img) + '" alt="" loading="lazy" decoding="async" width="24" height="24">' : '';
      // Estables y envueltas no tienen par USDT en Binance: fila sin botón de gráfico
      var tag = NO_CHART[c.sym] ? 'div' : 'button';
      var attrs = NO_CHART[c.sym] ? ' class="row nochart"' : ' class="row" type="button" data-sym="' + esc(c.sym) + '" aria-label="' + esc(t('openChart', { s: c.sym })) + '"';
      return '<li><' + tag + attrs + '>' +
        '<span class="rank">' + esc(c.rank || '') + '</span>' +
        '<span class="coin">' + img + '<span class="coin-txt"><div class="coin-sym">' + esc(c.sym) + '</div><div class="coin-name">' + esc(c.name) + '</div></span></span>' +
        '<span class="num">' + fmtUsdPrice(c.price) + '</span>' +
        '<span class="num ' + cls(c.ch24) + '">' + fmtPct(c.ch24, 2, true) + '</span>' +
        '<span class="num c7d ' + cls(c.ch7) + '">' + fmtPct(c.ch7, 2, true) + '</span>' +
        spark + '</' + tag + '></li>';
    }).join('');
    var st = $('prices-status');
    if (!coins.length) st.textContent = t('noResults', { q: q });
    else if (lastMarkets.stale) st.textContent = t('stale', { a: fmtAge(Date.now() - lastMarkets.t) });
    else if (lastMarkets.v.src === 'binance') st.textContent = t('fallback');
    else st.textContent = '';
  }

  function refreshMarkets(force) {
    if (!lastMarkets) $('price-list').innerHTML = skeleton(10);
    return loadMarkets(force).then(function (r) {
      lastMarkets = r;
      $('updated').textContent = t('updated', { t: fmtClock(new Date(r.t)) });
      renderPrices();
      fillSymbolSelect();
      renderHeatmap();
    }, function () {
      if (!lastMarkets) {
        $('price-list').innerHTML = '';
        showStatus($('prices-status'), t('errPrices'), function () { refreshMarkets(true); });
        $('heatmap').innerHTML = '';
        showStatus($('heatmap-status'), t('errHeatmap'), function () { refreshMarkets(true); });
      }
    });
  }

  // ---------- vista: gráfico (lightweight-charts) ----------
  var chart = null, candleSeries = null, volSeries = null;
  var chartSym = (params.get('sym') || 'BTC').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'BTC';
  var chartTf = '4h';
  var chartReq = 0, liveTimer = null, lastBars = [];
  var TZ_SHIFT = -new Date().getTimezoneOffset() * 60; // velas en hora local (el gráfico pinta en UTC)

  function fillSymbolSelect() {
    var sel = $('chart-symbol');
    var syms = [];
    if (lastMarkets) lastMarkets.v.coins.forEach(function (c) { if (!NO_CHART[c.sym] && syms.indexOf(c.sym) < 0) syms.push(c.sym); });
    if (!syms.length) syms = FALLBACK_SYMS.slice(0, 20);
    if (syms.indexOf(chartSym) < 0) syms.unshift(chartSym);
    sel.innerHTML = syms.map(function (s) { return '<option value="' + esc(s) + '"' + (s === chartSym ? ' selected' : '') + '>' + esc(s) + '/USDT</option>'; }).join('');
  }
  function styleChart() {
    if (!chart) return;
    var text = cssVar('--muted'), line = cssVar('--line'), bg = cssVar('--bg');
    chart.applyOptions({
      layout: { background: { type: 'solid', color: bg }, textColor: text, attributionLogo: true },
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: { borderColor: line },
      timeScale: { borderColor: line }
    });
    var up = cssVar('--up'), down = cssVar('--down');
    candleSeries.applyOptions({ upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    if (lastBars.length) volSeries.setData(volData(lastBars));
  }
  function ensureChart() {
    if (chart) return true;
    var LWC = window.LightweightCharts;
    if (!LWC) return false;
    var el = $('chart');
    chart = LWC.createChart(el, {
      autoSize: true,
      localization: {
        locale: LANG === 'en' ? 'en-GB' : 'es-ES',
        priceFormatter: function (p) { return fmtPrice(p); }
      },
      crosshair: { mode: LWC.CrosshairMode.Normal },
      timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 4 },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }
    });
    candleSeries = chart.addSeries(LWC.CandlestickSeries, { priceLineVisible: true });
    volSeries = chart.addSeries(LWC.HistogramSeries, { priceScaleId: 'vol', priceFormat: { type: 'volume' }, lastValueVisible: false, priceLineVisible: false });
    chart.priceScale('vol').applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } });
    candleSeries.priceScale().applyOptions({ scaleMargins: { top: 0.08, bottom: 0.24 } });
    chart.subscribeCrosshairMove(function (param) {
      var d = param && param.time != null ? param.seriesData.get(candleSeries) : null;
      var v = param && param.time != null ? param.seriesData.get(volSeries) : null;
      renderLegend(d, v);
    });
    styleChart();
    return true;
  }
  function volData(bars) {
    var up = cssVar('--up'), down = cssVar('--down');
    return bars.map(function (b) { return { time: b.time, value: b.qv, color: (b.close >= b.open ? up : down) + '80' }; });
  }
  function renderLegend(d, v) {
    var el = $('chart-legend');
    if (!d) {
      var last = lastBars[lastBars.length - 1];
      if (!last) { el.textContent = ''; return; }
      d = last; v = { value: last.qv };
    }
    var ch = d.open ? (d.close / d.open - 1) * 100 : null;
    el.innerHTML = '<b>' + esc(chartSym) + '/USDT · ' + esc(chartTf) + '</b> ' +
      t('open') + ' ' + fmtPrice(d.open) + ' · ' + t('high') + ' ' + fmtPrice(d.high) + ' · ' + t('low') + ' ' + fmtPrice(d.low) +
      ' · ' + t('close') + ' ' + fmtPrice(d.close) + ' <span class="' + cls(ch) + '">' + fmtPct(ch, 2, true) + '</span>' +
      (v && ok(v.value) ? ' · ' + t('vol') + ' ' + fmtUsdShort(v.value, 1) : '');
  }
  function parseKlines(rows) {
    return rows.map(function (k) {
      return { time: Math.floor(k[0] / 1000) + TZ_SHIFT, open: +k[1], high: +k[2], low: +k[3], close: +k[4], qv: +k[7] };
    });
  }
  function klineUrls(limit) {
    return BINANCE_SPOT.map(function (h) {
      return h + '/api/v3/klines?symbol=' + encodeURIComponent(chartSym + 'USDT') + '&interval=' + chartTf + '&limit=' + limit;
    });
  }
  // Fuera de api.binance.com, el 400 de un par inexistente llega sin cabecera CORS: el navegador lo da como
  // error de red sin status. Si ese host contesta a /ping, el fallo era el par: se trata como 400.
  function fetchKlines(limit) {
    var hosts = BINANCE_SPOT.slice(), i = 0, lastErr;
    function next() {
      if (i >= hosts.length) return Promise.reject(lastErr || new Error('sin fuentes'));
      var h = hosts[i++];
      var url = h + '/api/v3/klines?symbol=' + encodeURIComponent(chartSym + 'USDT') + '&interval=' + chartTf + '&limit=' + limit;
      return fetchJson(url, 12000).catch(function (e) {
        if (e.status === 400) throw e;
        if (e.status) { lastErr = e; return next(); }
        return fetchJson(h + '/api/v3/ping', 5000).then(function () {
          var bad = new Error('par inexistente'); bad.status = 400; throw bad;
        }, function () { lastErr = e; return next(); });
      });
    }
    return next();
  }
  function loadChart() {
    var st = $('chart-status');
    if (!ensureChart()) { showStatus(st, t('errChart'), loadChart); return; }
    var req = ++chartReq;
    st.textContent = t('loading');
    fetchKlines(500).then(function (rows) {
      if (req !== chartReq) return;
      if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
      lastBars = parseKlines(rows);
      candleSeries.setData(lastBars.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }));
      volSeries.setData(volData(lastBars));
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, lastBars.length - 120), to: lastBars.length + 3 });
      st.textContent = '';
      renderLegend(null);
      startLive();
    }).catch(function (e) {
      if (req !== chartReq) return;
      lastBars = [];
      candleSeries.setData([]); volSeries.setData([]);
      renderLegend(null);
      showStatus(st, e && e.status === 400 ? t('noPair', { s: chartSym }) : t('errChart'), e && e.status === 400 ? null : loadChart);
    });
  }
  function startLive() {
    if (liveTimer) clearInterval(liveTimer);
    liveTimer = setInterval(function () {
      if (document.hidden || currentView !== 'chart' || !lastBars.length) return;
      var req = chartReq;
      firstOk(klineUrls(2), 8000).then(function (rows) {
        if (req !== chartReq || !Array.isArray(rows)) return;
        parseKlines(rows).forEach(function (b) {
          var last = lastBars[lastBars.length - 1];
          if (b.time < last.time) return;
          if (b.time === last.time) lastBars[lastBars.length - 1] = b; else lastBars.push(b);
          candleSeries.update({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
          volSeries.update(volData([b])[0]);
        });
        renderLegend(null);
      }).catch(function () { /* el siguiente tick reintenta */ });
    }, 15000);
  }
  function openChart(sym) {
    chartSym = sym;
    fillSymbolSelect();
    showView('chart');
    loadChart();
  }

  // ---------- vista: mapa de calor (treemap squarify) ----------
  var hmPeriod = '24h';
  function worst(row, side) {
    var s = 0, mx = -Infinity, mn = Infinity;
    row.forEach(function (a) { s += a; if (a > mx) mx = a; if (a < mn) mn = a; });
    var s2 = s * s, w2 = side * side;
    return Math.max(w2 * mx / s2, s2 / (w2 * mn));
  }
  function squarify(vals, x, y, w, h) {
    var total = vals.reduce(function (a, b) { return a + b; }, 0);
    var scale = (w * h) / total, areas = vals.map(function (v) { return v * scale; });
    var out = [], i = 0;
    while (i < areas.length) {
      var side = Math.min(w, h), row = [areas[i]], j = i + 1, cur = worst(row, side);
      while (j < areas.length) {
        var next = row.concat(areas[j]), nw = worst(next, side);
        if (nw > cur) break;
        row = next; cur = nw; j++;
      }
      var s = row.reduce(function (a, b) { return a + b; }, 0);
      if (w >= h) {
        var cw = s / h, cy = y;
        row.forEach(function (a) { out.push({ x: x, y: cy, w: cw, h: a / cw }); cy += a / cw; });
        x += cw; w -= cw;
      } else {
        var ch = s / w, cx = x;
        row.forEach(function (a) { out.push({ x: cx, y: y, w: a / ch, h: ch }); cx += a / ch; });
        y += ch; h -= ch;
      }
      i = j;
    }
    return out;
  }
  function hex2rgb(hx) {
    var m = /^#?([0-9a-f]{6})$/i.exec(hx.trim());
    if (!m) return [128, 128, 128];
    var n = parseInt(m[1], 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function tileColor(pct, cap) {
    // Tema claro: neutro y verde/rojo más oscuros para que el texto blanco pase de 4,5:1
    var light = scheme() === 'light';
    var neutral = light ? [96, 106, 122] : [42, 50, 66];
    if (!ok(pct)) return 'rgb(' + neutral.join(',') + ')';
    var k = Math.min(1, Math.abs(pct) / cap);
    k = 0.25 + 0.75 * Math.sqrt(k);
    if (Math.abs(pct) < 0.05) k = 0;
    var target = hex2rgb(pct >= 0 ? (light ? '#0a7f4f' : '#16c784') : (light ? '#d62f3a' : '#ea3943'));
    var c = neutral.map(function (n, i) { return Math.round(n + (target[i] - n) * k); });
    return 'rgb(' + c.join(',') + ')';
  }
  function renderHeatmap() {
    var box = $('heatmap');
    if (!lastMarkets || currentView !== 'heatmap') return;
    var W = box.clientWidth, H = box.clientHeight;
    if (!W || !H) return;
    var coins = lastMarkets.v.coins.filter(function (c) { return ok(c.cap) && c.cap > 0 && !isStable(c); }).slice(0, 50);
    // Respaldo de Binance: sin 7d (todo saldría gris) y tamaño por volumen, no capitalización
    var fb = lastMarkets.v.src === 'binance';
    var b7 = document.querySelector('#hm-period [data-p="7d"]');
    if (b7) b7.hidden = fb;
    if (fb && hmPeriod === '7d') {
      hmPeriod = '24h';
      document.querySelectorAll('#hm-period button').forEach(function (x) { x.setAttribute('aria-checked', x.dataset.p === '24h' ? 'true' : 'false'); });
    }
    var hint = document.querySelector('[data-i18n="hmHint"]');
    if (hint) hint.textContent = t(fb ? 'hmHintFallback' : 'hmHint');
    var key = hmPeriod === '7d' ? 'ch7' : 'ch24';
    var capPct = hmPeriod === '7d' ? 20 : 8;
    var rects = squarify(coins.map(function (c) { return Math.sqrt(c.cap); }), 0, 0, W, H);
    box.innerHTML = rects.map(function (r, i) {
      var c = coins[i], pct = c[key];
      if (!r.w || !r.h) return '';
      var minSide = Math.min(r.w, r.h);
      var fs = Math.max(9, Math.min(26, minSide / 4.2));
      var size = minSide < 18 ? ' micro' : minSide < 44 ? ' tiny' : '';
      return '<div class="tile' + size + '" role="listitem" tabindex="0" data-sym="' + esc(c.sym) + '" ' +
        'aria-label="' + esc(c.sym + ' ' + fmtPct(pct, 2, true)) + '" title="' + esc(c.name + ' · ' + fmtPct(pct, 2, true)) + '" ' +
        'style="left:' + r.x.toFixed(1) + 'px;top:' + r.y.toFixed(1) + 'px;width:' + r.w.toFixed(1) + 'px;height:' + r.h.toFixed(1) +
        'px;background:' + tileColor(pct, capPct) + ';--fs:' + fs.toFixed(0) + 'px"><b>' + esc(c.sym) + '</b><span>' + fmtPct(pct, 1, true) + '</span></div>';
    }).join('');
    var st = $('heatmap-status');
    if (lastMarkets.v.src === 'binance') st.textContent = t('fallback');
    else if (lastMarkets.stale) st.textContent = t('stale', { a: fmtAge(Date.now() - lastMarkets.t) });
    else st.textContent = '';
  }

  // ---------- vista: resumen ----------
  function cardError(id, retry) { showStatus(document.querySelector('#' + id + ' .card-body'), t('errCard'), retry); }
  function cardLoading(id) { document.querySelector('#' + id + ' .card-body').innerHTML = '<div class="status">' + esc(t('loading')) + '</div>'; }

  function loadFng(force) {
    cardLoading('card-fng');
    cached('fng', 600000, function () {
      return fetchJson('https://api.alternative.me/fng/?limit=8', 10000).then(function (j) {
        if (!j || !Array.isArray(j.data) || !j.data.length) throw new Error('vacío');
        return j.data.map(function (d) { return { v: +d.value, c: d.value_classification, ts: +d.timestamp }; });
      });
    }, force).then(function (r) {
      var d = r.v, now = d[0];
      var label = function (x) { return x ? esc(t('fng.' + x.c)) : NA; };
      document.querySelector('#card-fng .card-body').innerHTML =
        '<div class="big">' + fmtNum(now.v, 0) + ' <span style="font-size:18px">' + label(now) + '</span></div>' +
        '<div class="gauge" role="img" aria-label="' + esc(fmtNum(now.v, 0) + '/100') + '"><i style="left:' + Math.max(0, Math.min(100, now.v)) + '%"></i></div>' +
        '<dl class="kv"><dt>' + esc(t('yesterday')) + '</dt><dd>' + (d[1] ? fmtNum(d[1].v, 0) + ' · ' + label(d[1]) : NA) + '</dd>' +
        '<dt>' + esc(t('lastWeek')) + '</dt><dd>' + (d[7] ? fmtNum(d[7].v, 0) + ' · ' + label(d[7]) : NA) + '</dd></dl>';
    }, function () { cardError('card-fng', function () { loadFng(true); }); });
  }
  function loadGlobal(force) {
    cardLoading('card-global');
    cached('global', 120000, function () {
      return fetchJson('https://api.coingecko.com/api/v3/global', 10000).then(function (j) {
        var g = j && j.data;
        if (!g || !g.total_market_cap) throw new Error('vacío');
        return { cap: g.total_market_cap.usd, vol: g.total_volume.usd, ch: g.market_cap_change_percentage_24h_usd,
          btc: g.market_cap_percentage.btc, eth: g.market_cap_percentage.eth };
      });
    }, force).then(function (r) {
      var g = r.v, rest = ok(g.btc) && ok(g.eth) ? Math.max(0, 100 - g.btc - g.eth) : null;
      document.querySelector('#card-global .card-body').innerHTML =
        '<div class="big">' + fmtUsdShort(g.cap, 2) + '</div>' +
        '<dl class="kv"><dt>' + esc(t('change24')) + '</dt><dd class="' + cls(g.ch) + '">' + fmtPct(g.ch, 2, true) + '</dd>' +
        '<dt>' + esc(t('vol24')) + '</dt><dd>' + fmtUsdShort(g.vol, 1) + '</dd>' +
        '<dt>' + esc(t('btcDom')) + '</dt><dd>' + fmtPct(g.btc, 1) + '</dd>' +
        '<dt>' + esc(t('ethDom')) + '</dt><dd>' + fmtPct(g.eth, 1) + '</dd></dl>' +
        '<div class="bar" aria-hidden="true"><span style="width:' + (g.btc || 0) + '%"></span><span style="width:' + (g.eth || 0) + '%"></span></div>' +
        '<div class="legend"><span><i style="background:#f7931a"></i>BTC</span><span><i style="background:#627eea"></i>ETH</span>' +
        '<span><i style="background:var(--line)"></i>' + esc(t('others')) + ' ' + fmtPct(rest, 1) + '</span></div>' +
        (r.stale ? '<p class="note">' + esc(t('stale', { a: fmtAge(Date.now() - r.t) })) + '</p>' : '');
    }, function () { cardError('card-global', function () { loadGlobal(true); }); });
  }
  function loadFunding(force) {
    cardLoading('card-funding');
    cached('funding', 120000, function () {
      function mean(rates) {
        rates = rates.filter(ok);
        return rates.length ? rates.reduce(function (a, b) { return a + b; }, 0) / rates.length : null;
      }
      // Binance futuros da 451 en EE. UU. y otras regiones: respaldo OKX (pública, con CORS, también cada 8 h)
      return Promise.all([
        fetchJson('https://fapi.binance.com/fapi/v1/premiumIndex?symbol=BTCUSDT', 10000),
        fetchJson('https://fapi.binance.com/fapi/v1/fundingRate?symbol=BTCUSDT&limit=21', 10000)
      ]).then(function (res) {
        var p = res[0], hist = res[1];
        if (!p || !ok(+p.lastFundingRate)) throw new Error('vacío');
        return { src: 'binance', last: +p.lastFundingRate, next: +p.nextFundingTime,
          avg: mean((Array.isArray(hist) ? hist : []).map(function (h) { return +h.fundingRate; })) };
      }).catch(function () {
        var okx = 'https://www.okx.com/api/v5/public/';
        return Promise.all([
          fetchJson(okx + 'funding-rate?instId=BTC-USDT-SWAP', 10000),
          fetchJson(okx + 'funding-rate-history?instId=BTC-USDT-SWAP&limit=21', 10000)
        ]).then(function (res) {
          var cur = res[0] && Array.isArray(res[0].data) ? res[0].data[0] : null;
          var hist = res[1] && Array.isArray(res[1].data) ? res[1].data : [];
          if (!cur || !ok(+cur.fundingRate)) throw new Error('vacío');
          return { src: 'okx', last: +cur.fundingRate, next: +cur.fundingTime,
            avg: mean(hist.map(function (h) { return +(h.realizedRate || h.fundingRate); })) };
        });
      });
    }, force).then(function (r) {
      var f = r.v;
      var annual = ok(f.avg) ? f.avg * 3 * 365 * 100 : null;
      var mood = !ok(annual) ? '' : annual < 0 ? t('fundingCold') : annual > 20 ? t('fundingHot') : t('fundingNeutral');
      document.querySelector('#card-funding .card-body').innerHTML =
        '<div class="big ' + cls(f.last * 100) + '">' + fmtPct(f.last * 100, 4, true) + '</div>' +
        '<dl class="kv"><dt>' + esc(t('lastRate')) + '</dt><dd>' + fmtPct(f.last * 100, 4, true) + '</dd>' +
        '<dt>' + esc(t('avg7d')) + '</dt><dd>' + fmtPct(ok(f.avg) ? f.avg * 100 : null, 4, true) + '</dd>' +
        '<dt>' + esc(t('annual')) + '</dt><dd class="' + cls(annual) + '">' + fmtPct(annual, 1, true) + (mood ? ' · ' + esc(mood) : '') + '</dd>' +
        '<dt>' + esc(t('nextFunding')) + '</dt><dd>' + (ok(f.next) && f.next > 0 ? esc(fmtDateTime(new Date(f.next))) : NA) + '</dd></dl>' +
        '<p class="note">' + esc(t(f.src === 'okx' ? 'fundingNoteOkx' : 'fundingNote')) + '</p>' +
        (r.stale ? '<p class="note">' + esc(t('stale', { a: fmtAge(Date.now() - r.t) })) + '</p>' : '');
    }, function () { cardError('card-funding', function () { loadFunding(true); }); });
  }
  var summaryLoaded = false;
  function loadSummary(force) { summaryLoaded = true; loadFng(force); loadGlobal(force); loadFunding(force); }

  // ---------- navegación ----------
  var currentView = 'prices';
  var chartLoaded = false;
  function showView(name) {
    if (name === currentView && !$('view-' + name).hidden) return;
    currentView = name;
    document.querySelectorAll('.tabs [role="tab"]').forEach(function (b) {
      var on = b.dataset.view === name;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + name; });
    if (inTg) {
      try {
        if (name === 'prices') tg.BackButton.hide(); else tg.BackButton.show();
        if (tg.HapticFeedback && tg.isVersionAtLeast('6.1')) tg.HapticFeedback.selectionChanged();
      } catch (e) { /* cliente antiguo */ }
    }
    if (name === 'chart' && !chartLoaded) { chartLoaded = true; loadChart(); }
    if (name === 'heatmap') renderHeatmap();
    if (name === 'summary' && !summaryLoaded) loadSummary(false);
    window.scrollTo(0, 0);
  }

  function bind() {
    var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
    tabs.forEach(function (b, i) {
      b.addEventListener('click', function () { showView(b.dataset.view); });
      b.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!d) return;
        var n = tabs[(i + d + tabs.length) % tabs.length];
        n.focus(); showView(n.dataset.view);
      });
    });
    $('search').addEventListener('input', renderPrices);
    $('price-list').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-sym]');
      if (b && !NO_CHART[b.dataset.sym]) openChart(b.dataset.sym);
    });
    function tileOpen(e) {
      var el = e.target.closest('.tile');
      if (el && el.dataset.sym && !NO_CHART[el.dataset.sym]) openChart(el.dataset.sym);
    }
    $('heatmap').addEventListener('click', tileOpen);
    $('heatmap').addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tileOpen(e); } });
    $('chart-symbol').addEventListener('change', function (e) { chartSym = e.target.value; loadChart(); });
    function seg(id, attr, onPick) {
      var g = $(id);
      g.addEventListener('click', function (e) {
        var b = e.target.closest('button'); if (!b) return;
        g.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
        onPick(b.getAttribute(attr));
      });
    }
    seg('tf', 'data-tf', function (v) { chartTf = v; loadChart(); });
    seg('hm-period', 'data-p', function (v) { hmPeriod = v; renderHeatmap(); });
    $('refresh').addEventListener('click', function () {
      var b = $('refresh'); b.classList.add('spin');
      var jobs = [refreshMarkets(true)];
      if (currentView === 'chart') loadChart();
      if (summaryLoaded) loadSummary(true);
      Promise.all(jobs).finally(function () { setTimeout(function () { b.classList.remove('spin'); }, 300); });
    });
    var rz;
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(renderHeatmap, 150); });
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && lastMarkets && Date.now() - lastMarkets.t > 120000) refreshMarkets(false);
    });
    if (inTg) {
      try {
        tg.BackButton.onClick(function () { showView('prices'); });
        tg.onEvent('themeChanged', applyTheme);
        tg.onEvent('viewportChanged', function () { clearTimeout(rz); rz = setTimeout(renderHeatmap, 150); });
      } catch (e) { /* cliente antiguo */ }
    }
  }

  function init() {
    if (tg) { try { tg.ready(); tg.expand(); } catch (e) { /* fuera de Telegram */ } }
    applyI18n();
    applyTheme();
    bind();
    fillSymbolSelect();
    var start = params.get('view') || (tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param) || '';
    refreshMarkets(false);
    if (/^(prices|chart|heatmap|summary)$/.test(start)) showView(start);
    // Precios cada 2 min con la pestaña visible (la cache evita llamadas de más a CoinGecko)
    setInterval(function () { if (!document.hidden) refreshMarkets(false); }, 120000);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
