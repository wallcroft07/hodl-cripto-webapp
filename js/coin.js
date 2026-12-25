/* Ficha de moneda: una llamada de detalle por moneda, solo al abrirla (cache 5 min). */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok, NA = HC.NA;

  HC.addStr({
    es: {
      'coin.loading': 'Cargando ficha…', 'coin.err': 'No se pudo cargar la ficha.', 'coin.partial': 'Ficha completa no disponible ahora: datos básicos.',
      'coin.notFound': 'No se encontró la moneda {s}.', 'coin.rank': 'Puesto #{n}', 'coin.viewChart': 'Ver gráfico de velas',
      'coin.noChart': 'Sin gráfico de velas para esta moneda.', 'coin.chart7d': 'Últimos 7 días', 'coin.max7': 'Máx {v}', 'coin.min7': 'Mín {v}',
      'coin.market': 'Mercado', 'coin.supply': 'Suministro', 'coin.records': 'Máximos y mínimos', 'coin.about': 'Categorías y enlaces',
      'coin.cap': 'Capitalización', 'coin.fdv': 'Valoración diluida (FDV)', 'coin.vol': 'Volumen 24 h', 'coin.range': 'Rango 24 h',
      'coin.circ': 'Circulante', 'coin.total': 'Total', 'coin.max': 'Máximo', 'coin.noCap': 'sin tope', 'coin.circPct': '{p} del máximo',
      'coin.ath': 'Máximo histórico', 'coin.atl': 'Mínimo histórico', 'coin.fromAth': '{p} desde el máximo · {d}', 'coin.fromAtl': '{p} desde el mínimo · {d}',
      'coin.web': 'Web', 'coin.explorer': 'Explorador', 'coin.x': 'X', 'coin.noLinks': 'Sin enlaces.', 'coin.noCats': 'Sin categorías.',
      'coin.chartOf': 'Precio de {s} en 7 días', 'coin.compare': 'Comparar con {s}'
    },
    en: {
      'coin.loading': 'Loading details…', 'coin.err': 'Could not load the coin details.', 'coin.partial': 'Full details unavailable right now: basic data.',
      'coin.notFound': 'Coin {s} not found.', 'coin.rank': 'Rank #{n}', 'coin.viewChart': 'View candlestick chart',
      'coin.noChart': 'No candlestick chart for this coin.', 'coin.chart7d': 'Last 7 days', 'coin.max7': 'High {v}', 'coin.min7': 'Low {v}',
      'coin.market': 'Market', 'coin.supply': 'Supply', 'coin.records': 'Highs and lows', 'coin.about': 'Categories and links',
      'coin.cap': 'Market cap', 'coin.fdv': 'Fully diluted value (FDV)', 'coin.vol': '24h volume', 'coin.range': '24h range',
      'coin.circ': 'Circulating', 'coin.total': 'Total', 'coin.max': 'Max', 'coin.noCap': 'no cap', 'coin.circPct': '{p} of max',
      'coin.ath': 'All-time high', 'coin.atl': 'All-time low', 'coin.fromAth': '{p} from the high · {d}', 'coin.fromAtl': '{p} from the low · {d}',
      'coin.web': 'Website', 'coin.explorer': 'Explorer', 'coin.x': 'X', 'coin.noLinks': 'No links.', 'coin.noCats': 'No categories.',
      'coin.chartOf': '{s} price over 7 days', 'coin.compare': 'Compare with {s}'
    }
  });

  var URL_RE = /^https?:\/\/[^\s"'<>\\]+$/i;
  var X_RE = /^[A-Za-z0-9_]{1,15}$/;
  // Fuera: índices, carteras de fondos y listas de plataformas (no describen la moneda)
  var NOISE_CAT_RE = /\bindex\b|portfolio|holdings|\bfund\b|binance|coinbase|okx|bybit|kraken|gate\.?io|kucoin|bitget|upbit|robinhood|launchpool|launchpad|hodler|airdrop|coingecko|alameda|ftx|yzi labs|world liberty/i;
  var CAT_MAX = 6;

  var state = { id: null, sym: null, req: 0, focus: false };

  function num(x) { var n = typeof x === 'number' ? x : x == null ? NaN : +x; return isFinite(n) ? n : null; }
  function usd(o) { return o && typeof o === 'object' ? num(o.usd) : null; }
  function fmtDate(iso) {
    var d = iso ? new Date(iso) : null;
    if (!d || isNaN(d.getTime())) return NA;
    return new Intl.DateTimeFormat(HC.LANG === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', year: 'numeric' }).format(d);
  }
  // Cifras grandes con 2 decimales fijos ($1,02T, no $1T)
  function bigUsd(n) {
    if (!ok(n)) return NA;
    var a = Math.abs(n), u = [[1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K']];
    for (var i = 0; i < u.length; i++) if (a >= u[i][0]) return (n < 0 ? '−' : '') + '$' + HC.nf(2, 2).format(a / u[i][0]) + u[i][1];
    return HC.fmtUsdPrice(n);
  }
  function fmtSupply(n, sym) {
    if (!ok(n) || n <= 0) return NA;
    return (n >= 1e6 ? HC.compactAbs(n, 2) : HC.nf(0, n >= 100 ? 0 : 2).format(n)) + ' ' + esc(sym);
  }

  function reduce(d) {
    var m = d && d.market_data;
    if (!m) throw new Error('vacío');
    var links = d.links || {};
    var web = (Array.isArray(links.homepage) ? links.homepage : []).filter(function (u) { return typeof u === 'string' && URL_RE.test(u); })[0] || null;
    var explorer = (Array.isArray(links.blockchain_site) ? links.blockchain_site : []).filter(function (u) { return typeof u === 'string' && URL_RE.test(u); })[0] || null;
    var x = typeof links.twitter_screen_name === 'string' && X_RE.test(links.twitter_screen_name) ? links.twitter_screen_name : null;
    var cats = (Array.isArray(d.categories) ? d.categories : []).filter(function (c) { return typeof c === 'string' && c.trim() && !NOISE_CAT_RE.test(c); })
      .map(function (c) { return c.trim().slice(0, 40); });
    cats = cats.filter(function (c, i) { return cats.indexOf(c) === i; }).slice(0, CAT_MAX);
    var img = d.image && typeof d.image.small === 'string' && /^https:\/\//.test(d.image.small) ? d.image.small : '';
    var spark = m.sparkline_7d && Array.isArray(m.sparkline_7d.price) ? m.sparkline_7d.price.filter(ok) : [];
    return {
      id: String(d.id || ''), sym: String(d.symbol || '').toUpperCase(), name: String(d.name || ''), img: img,
      rank: num(d.market_cap_rank != null ? d.market_cap_rank : m.market_cap_rank),
      price: usd(m.current_price),
      ch1h: usd(m.price_change_percentage_1h_in_currency), ch24: usd(m.price_change_percentage_24h_in_currency),
      ch7: usd(m.price_change_percentage_7d_in_currency), ch30: usd(m.price_change_percentage_30d_in_currency),
      ch1y: usd(m.price_change_percentage_1y_in_currency),
      ath: usd(m.ath), athPct: usd(m.ath_change_percentage), athDate: m.ath_date && m.ath_date.usd || null,
      atl: usd(m.atl), atlPct: usd(m.atl_change_percentage), atlDate: m.atl_date && m.atl_date.usd || null,
      cap: usd(m.market_cap), fdv: usd(m.fully_diluted_valuation), vol: usd(m.total_volume),
      hi24: usd(m.high_24h), lo24: usd(m.low_24h),
      circ: num(m.circulating_supply), total: num(m.total_supply), max: num(m.max_supply), maxInf: m.max_supply_infinite === true,
      cats: cats, web: web, explorer: explorer, x: x, spark: HC.downsample(spark, 84)
    };
  }

  // Símbolo → id: primero la lista de mercados ya cargada; si no está, una búsqueda (cache 1 día)
  function resolveId(sym) {
    var mk = HC.markets();
    if (mk && mk.v.src === 'coingecko') {
      var hit = mk.v.coins.filter(function (c) { return c.sym === sym; })[0];
      if (hit) return Promise.resolve(hit.id);
    }
    return HC.cached('sym2id:' + sym, 86400000, function () {
      return HC.fetchJson('https://api.coingecko.com/api/v3/search?query=' + encodeURIComponent(sym), 10000).then(function (j) {
        var list = j && Array.isArray(j.coins) ? j.coins : [];
        var exact = list.filter(function (c) { return c && String(c.symbol || '').toUpperCase() === sym; });
        exact.sort(function (a, b) { return (a.market_cap_rank || 1e9) - (b.market_cap_rank || 1e9); });
        if (!exact.length || typeof exact[0].id !== 'string') { var e = new Error('no existe'); e.notFound = true; throw e; }
        return exact[0].id;
      });
    }).then(function (r) { return r.v; });
  }
  function loadDetail(id, force) {
    return HC.cached('coin:' + id, 300000, function () {
      return HC.fetchJson('https://api.coingecko.com/api/v3/coins/' + encodeURIComponent(id) +
        '?localization=false&tickers=false&market_data=true&community_data=false&developer_data=false&sparkline=true', 12000).then(reduce);
    }, force);
  }

  function chartSvg(pts, sym) {
    if (!pts || pts.length < 2) return '';
    var min = Math.min.apply(null, pts), max = Math.max.apply(null, pts), rng = max - min || 1;
    var W = 300, H = 96, line = '';
    pts.forEach(function (p, i) {
      var x = (i / (pts.length - 1)) * W, y = H - 4 - ((p - min) / rng) * (H - 8);
      line += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    });
    var up = pts[pts.length - 1] >= pts[0], col = up ? 'var(--up)' : 'var(--down)';
    var gid = 'g' + (up ? 'u' : 'd');
    return '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(t('coin.chartOf', { s: sym })) + '">' +
      '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + col + '" stop-opacity="0.28"/>' +
      '<stop offset="1" stop-color="' + col + '" stop-opacity="0"/></linearGradient></defs>' +
      '<path d="' + line + 'L' + W + ' ' + H + 'L0 ' + H + 'Z" fill="url(#' + gid + ')"/>' +
      '<path d="' + line + '" fill="none" stroke="' + col + '" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>' +
      '<div class="mini-foot"><span>' + esc(t('coin.chart7d')) + '</span><span>' + esc(t('coin.max7', { v: HC.fmtUsdPrice(max) })) + ' · ' +
      esc(t('coin.min7', { v: HC.fmtUsdPrice(min) })) + '</span></div>';
  }
  function chip(label, v) {
    return '<div class="chip"><small>' + esc(label) + '</small><span class="' + HC.cls(v) + '">' + HC.fmtPct(v, 1, true) + '</span></div>';
  }
  function kv(label, valueHtml) { return '<dt>' + esc(label) + '</dt><dd>' + valueHtml + '</dd>'; }

  function render(c, note) {
    var body = HC.$('coin-body');
    var img = c.img ? '<img src="' + esc(c.img) + '" alt="" width="40" height="40" decoding="async">' : '<span class="noimg" aria-hidden="true"></span>';
    var canChart = !HC.NO_CHART[c.sym];
    var h = '<div class="coin-head">' + img + '<div><h2 id="coin-title" tabindex="-1">' + esc(c.name || c.sym) + '</h2><div class="sub">' + esc(c.sym) +
      (ok(c.rank) ? ' · ' + esc(t('coin.rank', { n: c.rank })) : '') + '</div></div>' + HC.starBtn(c.sym) + '</div>';
    h += '<div class="coin-price"><span class="big">' + HC.fmtUsdPrice(c.price) + '</span><span class="' + HC.cls(c.ch24) + '">' + HC.fmtPct(c.ch24, 2, true) + ' · 24h</span></div>';
    h += '<div class="chips">' + chip('1h', c.ch1h) + chip('24h', c.ch24) + chip('7d', c.ch7) + chip(HC.LANG === 'en' ? '30d' : '30d', c.ch30) + chip(HC.LANG === 'en' ? '1y' : '1a', c.ch1y) + '</div>';
    h += '<div class="mini">' + (chartSvg(c.spark, c.sym) || '') +
      (canChart ? '<div class="mini-btns"><button type="button" class="btn" data-coin-chart="' + esc(c.sym) + '">' + esc(t('coin.viewChart')) + '</button>' +
        '<button type="button" class="btn btn-2" data-compare="' + esc(c.sym) + '">' + esc(t('coin.compare', { s: c.sym === 'BTC' ? 'ETH' : 'BTC' })) + '</button></div>'
        : '<p class="note">' + esc(t('coin.noChart')) + '</p>') + '</div>';
    if (note) h += '<p class="status">' + note + '</p>';

    var cards = '';
    var range = '';
    if (ok(c.lo24) && ok(c.hi24) && c.hi24 > c.lo24) {
      var pos = ok(c.price) ? Math.max(0, Math.min(100, (c.price - c.lo24) / (c.hi24 - c.lo24) * 100)) : null;
      range = '<div class="range"><div class="range-bar" aria-hidden="true">' + (pos != null ? '<i style="left:' + pos.toFixed(1) + '%"></i>' : '') + '</div>' +
        '<div class="range-lbl"><span>' + HC.fmtUsdPrice(c.lo24) + '</span><span>' + HC.fmtUsdPrice(c.hi24) + '</span></div></div>';
    }
    cards += '<article class="card"><h2>' + esc(t('coin.market')) + '</h2><dl class="kv">' +
      kv(t('coin.cap'), bigUsd(c.cap)) + kv(t('coin.fdv'), bigUsd(c.fdv)) + kv(t('coin.vol'), bigUsd(c.vol)) +
      kv(t('coin.range'), ok(c.lo24) && ok(c.hi24) ? HC.fmtUsdPrice(c.lo24) + ' – ' + HC.fmtUsdPrice(c.hi24) : NA) + '</dl>' + range + '</article>';
    if ('circ' in c) {
      var maxTxt = ok(c.max) && c.max > 0 ? fmtSupply(c.max, c.sym) : (c.maxInf || c.max == null ? esc(t('coin.noCap')) : NA);
      var circPct = ok(c.circ) && ok(c.max) && c.max > 0 ? '<small>' + esc(t('coin.circPct', { p: HC.fmtPct(c.circ / c.max * 100, 1) })) + '</small>' : '';
      cards += '<article class="card"><h2>' + esc(t('coin.supply')) + '</h2><dl class="kv">' +
        kv(t('coin.circ'), fmtSupply(c.circ, c.sym) + circPct) + kv(t('coin.total'), fmtSupply(c.total, c.sym)) + kv(t('coin.max'), maxTxt) + '</dl></article>';
      cards += '<article class="card"><h2>' + esc(t('coin.records')) + '</h2><dl class="kv">' +
        kv(t('coin.ath'), HC.fmtUsdPrice(c.ath) + '<small class="' + HC.cls(c.athPct) + '">' + esc(t('coin.fromAth', { p: HC.fmtPct(c.athPct, 1, true), d: fmtDate(c.athDate) })) + '</small>') +
        kv(t('coin.atl'), HC.fmtUsdPrice(c.atl) + '<small>' + esc(t('coin.fromAtl', { p: HC.fmtPct(c.atlPct, 0, true), d: fmtDate(c.atlDate) })) + '</small>') +
        '</dl></article>';
      var links = [];
      if (c.web) links.push('<a href="' + esc(c.web) + '" target="_blank" rel="noopener noreferrer">' + esc(t('coin.web')) + '</a>');
      if (c.explorer) links.push('<a href="' + esc(c.explorer) + '" target="_blank" rel="noopener noreferrer">' + esc(t('coin.explorer')) + '</a>');
      if (c.x) links.push('<a href="https://x.com/' + esc(c.x) + '" target="_blank" rel="noopener noreferrer">' + esc(t('coin.x')) + '</a>');
      cards += '<article class="card"><h2>' + esc(t('coin.about')) + '</h2>' +
        (c.cats.length ? '<ul class="tags">' + c.cats.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '<p class="note">' + esc(t('coin.noCats')) + '</p>') +
        '<div class="links" style="margin-top:12px">' + (links.length ? links.join('') : '<span class="note">' + esc(t('coin.noLinks')) + '</span>') + '</div></article>';
    }
    h += '<div class="coin-cards">' + cards + '</div>';
    body.innerHTML = h;
    if (state.focus) { state.focus = false; var ht = HC.$('coin-title'); if (ht) try { ht.focus({ preventScroll: true }); } catch (e) { /* ignorar */ } }
  }

  // Datos básicos de la lista de mercados (si la ficha completa no llega)
  function fromMarkets(sym, id) {
    var mk = HC.markets();
    if (!mk) return null;
    var c = mk.v.coins.filter(function (x) { return (id && x.id === id) || x.sym === sym; })[0];
    if (!c) return null;
    return { sym: c.sym, name: c.name, img: c.img, rank: c.rank, price: c.price, ch24: c.ch24, ch7: c.ch7, ch1h: null, ch30: null, ch1y: null,
      cap: mk.v.src === 'coingecko' ? c.cap : null, fdv: null, vol: null, spark: c.spark };
  }

  function load(force) {
    var req = ++state.req, sym = state.sym, body = HC.$('coin-body');
    if (!body.querySelector('.coin-head') || force !== true) body.innerHTML = '<div class="status">' + esc(t('coin.loading')) + '</div>';
    var idP = state.id ? Promise.resolve(state.id) : resolveId(sym);
    return idP.then(function (id) {
      state.id = id;
      return loadDetail(id, force === true);
    }).then(function (r) {
      if (req !== state.req) return;
      var c = r.v;
      render(c, r.stale ? esc(t('stale', { a: HC.fmtAge(Date.now() - r.t) })) : '');
    }).catch(function (e) {
      if (req !== state.req) return;
      var basic = fromMarkets(sym, state.id);
      if (basic) {
        render(basic, esc(t('coin.partial')) + ' <button type="button" class="btn" data-coin-retry>' + esc(t('retry')) + '</button>');
      } else if (e && e.notFound) {
        body.innerHTML = '';
        HC.showStatus(body, t('coin.notFound', { s: sym }));
      } else {
        body.innerHTML = '';
        HC.showStatus(body, t('coin.err'), function () { load(true); });
      }
    });
  }

  function openCoin(o) {
    var sym = String(o.sym || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    if (!sym) return;
    // El id solo vale si viene de la lista principal (en el respaldo los ids son el símbolo)
    var mk = HC.markets();
    var id = o.id && mk && mk.v.src === 'coingecko' ? String(o.id) : null;
    var same = state.sym === sym && HC.currentView() === 'coin';
    state.sym = sym; state.id = id;
    if (o.push !== false) HC.showView('coin', { push: true }); else HC.showView('coin');
    if (!same) { state.focus = true; load(false); }
  }

  HC.registerView('coin', {
    route: function (o) { openCoin({ sym: o.sym || 'BTC', push: false }); },
    refresh: function () { return state.sym ? load(true) : Promise.resolve(); }
  });
  HC.openCoin = openCoin;

  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-coin-chart]');
    if (b) { HC.openChart(b.dataset.coinChart, true); return; }
    if (e.target.closest('[data-coin-retry]')) load(true);
  });
})();
