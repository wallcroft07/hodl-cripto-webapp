/* HODL Cripto · panel de mercado (Mini App de Telegram de @hodl_cripto_bot).
 * JS plano sin build. Solo APIs públicas sin clave y con CORS. */
(function () {
  'use strict';

  // ---------- i18n ----------
  var STR = {
    es: {
      skip: 'Saltar al contenido', subtitle: 'Panel de mercado', refresh: 'Actualizar',
      'tab.prices': 'Precios', 'tab.chart': 'Gráfico', 'tab.heatmap': 'Mapa', 'tab.summary': 'Resumen', 'tab.more': 'Más',
      sections: 'Secciones', back: 'Volver', filter: 'Filtro', all: 'Todas', favs: 'Favoritas',
      favAdd: 'Añadir {s} a favoritas', favDel: 'Quitar {s} de favoritas', favAdded: '{s} añadida a favoritas', favRemoved: '{s} quitada de favoritas',
      favEmpty: 'Aún no tienes favoritas. Toca la estrella ☆ de una moneda para fijarla arriba.',
      favNote: 'Las favoritas se guardan solo en este dispositivo.', openCoin: 'Ver ficha de {s}', noMarket: 'fuera del top 50',
      'more.title': 'Más herramientas', 'more.convert': 'Conversor', 'more.convertD': 'Cripto a dólares o euros, y entre criptos',
      'more.favs': 'Favoritas', 'more.favsD': 'Tus monedas fijadas arriba en Precios', 'more.fng': 'Miedo y codicia',
      'more.fngD': 'Histórico de 1 año con zonas, media y extremos', fngHistory: 'Ver histórico', derivsLink: 'Derivados de las principales',
      search: 'Buscar moneda', searchPh: 'Buscar (btc, ethereum…)', 'col.coin': 'Moneda', 'col.price': 'Precio',
      symbol: 'Moneda', timeframe: 'Temporalidad', period: 'Periodo',
      chartNote: 'Velas del par USDT, hora local. Pellizca para hacer zoom y arrastra para moverte.',
      hmHint: 'Top 50 sin estables · tamaño según capitalización',
      hmHintFallback: 'Top 50 sin estables · tamaño según volumen 24 h',
      fng: 'Miedo y codicia', global: 'Mercado global', funding: 'Funding de BTC',
      footer: 'No es asesoramiento · <a href="https://t.me/hodl_cripto_bot" target="_blank" rel="noopener">@hodl_cripto_bot</a>',
      loading: 'Cargando…', retry: 'Reintentar', noResults: 'Sin resultados para «{q}».',
      errPrices: 'No se pudieron cargar los precios.', errChart: 'No se pudo cargar el gráfico.',
      errHeatmap: 'No se pudo cargar el mapa de calor.', errCard: 'Datos no disponibles ahora mismo.',
      noPair: 'Par {s}/USDT no disponible.', stale: 'Datos con retraso: guardados hace {a}.',
      fallback: 'Datos alternativos: sin 7d ni capitalización.',
      updated: 'Actualizado: {t}', ago: 'hace {a}', yesterday: 'Ayer', lastWeek: 'Hace una semana',
      totalCap: 'Capitalización total', vol24: 'Volumen 24 h', change24: 'Variación 24 h',
      btcDom: 'Dominancia BTC', ethDom: 'Dominancia ETH', others: 'Resto', globalApprox: 'Aproximado con las 50 mayores monedas: el dato global no está disponible ahora mismo.',
      lastRate: 'Último (8 h)', avg7d: 'Media 7 días', annual: 'Anualizado (7 d)', nextFunding: 'Próximo cobro',
      fundingNote: 'Perpetuo BTCUSDT. Positivo: los largos pagan a los cortos.',
      fundingNoteOkx: 'Perpetuo BTCUSDT (datos alternativos). Positivo: los largos pagan a los cortos.',
      fundingHot: 'caliente', fundingNeutral: 'normal', fundingCold: 'negativo',
      'fng.Extreme Fear': 'Miedo extremo', 'fng.Fear': 'Miedo', 'fng.Neutral': 'Neutral',
      'fng.Greed': 'Codicia', 'fng.Extreme Greed': 'Codicia extrema',
      open: 'A', high: 'Máx', low: 'Mín', close: 'C', vol: 'Vol', openChart: 'Abrir gráfico de {s}',
      'upd.live': 'En vivo', 'upd.ago': 'Actualizado hace {a}', 'upd.now': 'Actualizado ahora',
      'cd.in': 'en {d}', 'cd.now': 'ahora', 'cd.d': '{n} d', 'cd.h': '{n} h', 'cd.m': '{n} min', 'cd.s': '{n} s',
      'age.s': '{n} s', 'age.m': '{n} min', 'age.h': '{n} h'
    },
    en: {
      skip: 'Skip to content', subtitle: 'Market dashboard', refresh: 'Refresh',
      'tab.prices': 'Prices', 'tab.chart': 'Chart', 'tab.heatmap': 'Heatmap', 'tab.summary': 'Overview', 'tab.more': 'More',
      sections: 'Sections', back: 'Back', filter: 'Filter', all: 'All', favs: 'Favorites',
      favAdd: 'Add {s} to favorites', favDel: 'Remove {s} from favorites', favAdded: '{s} added to favorites', favRemoved: '{s} removed from favorites',
      favEmpty: 'No favorites yet. Tap a coin’s star ☆ to pin it to the top.',
      favNote: 'Favorites are saved on this device only.', openCoin: 'Open {s} details', noMarket: 'outside the top 50',
      'more.title': 'More tools', 'more.convert': 'Converter', 'more.convertD': 'Crypto to dollars or euros, and between cryptos',
      'more.favs': 'Favorites', 'more.favsD': 'Your coins pinned to the top of Prices', 'more.fng': 'Fear & Greed',
      'more.fngD': '1-year history with zones, average and extremes', fngHistory: 'View history', derivsLink: 'Derivatives of the majors',
      search: 'Search coin', searchPh: 'Search (btc, ethereum…)', 'col.coin': 'Coin', 'col.price': 'Price',
      symbol: 'Coin', timeframe: 'Timeframe', period: 'Period',
      chartNote: 'USDT pair candles, local time. Pinch to zoom and drag to pan.',
      hmHint: 'Top 50 ex-stablecoins · size by market cap',
      hmHintFallback: 'Top 50 ex-stablecoins · size by 24h volume',
      fng: 'Fear & Greed', global: 'Global market', funding: 'BTC funding',
      footer: 'Not financial advice · <a href="https://t.me/hodl_cripto_bot" target="_blank" rel="noopener">@hodl_cripto_bot</a>',
      loading: 'Loading…', retry: 'Retry', noResults: 'No results for “{q}”.',
      errPrices: 'Could not load prices.', errChart: 'Could not load the chart.',
      errHeatmap: 'Could not load the heatmap.', errCard: 'Data unavailable right now.',
      noPair: '{s}/USDT pair not available.', stale: 'Delayed data: saved {a} ago.',
      fallback: 'Alternative data: no 7d or market cap.',
      updated: 'Updated: {t}', ago: '{a} ago', yesterday: 'Yesterday', lastWeek: 'Last week',
      totalCap: 'Total market cap', vol24: '24h volume', change24: '24h change',
      btcDom: 'BTC dominance', ethDom: 'ETH dominance', others: 'Others', globalApprox: 'Approximation from the top 50 coins: global data is unavailable right now.',
      lastRate: 'Last (8h)', avg7d: '7-day average', annual: 'Annualized (7d)', nextFunding: 'Next payment',
      fundingNote: 'BTCUSDT perpetual. Positive: longs pay shorts.',
      fundingNoteOkx: 'BTCUSDT perpetual (alternative data). Positive: longs pay shorts.',
      fundingHot: 'hot', fundingNeutral: 'normal', fundingCold: 'negative',
      'fng.Extreme Fear': 'Extreme fear', 'fng.Fear': 'Fear', 'fng.Neutral': 'Neutral',
      'fng.Greed': 'Greed', 'fng.Extreme Greed': 'Extreme greed',
      open: 'O', high: 'H', low: 'L', close: 'C', vol: 'Vol', openChart: 'Open {s} chart',
      'upd.live': 'Live', 'upd.ago': 'Updated {a} ago', 'upd.now': 'Updated just now',
      'cd.in': 'in {d}', 'cd.now': 'now', 'cd.d': '{n}d', 'cd.h': '{n}h', 'cd.m': '{n}m', 'cd.s': '{n}s',
      'age.s': '{n}s', 'age.m': '{n} min', 'age.h': '{n}h'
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
  // Los módulos (js/*.js) añaden sus textos antes de init()
  function addStr(o) {
    ['es', 'en'].forEach(function (l) { Object.keys(o[l] || {}).forEach(function (k) { STR[l][k] = o[l][k]; }); });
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
  // Cuenta atrás «2 d 3 h 04 min 05 s» (siempre con segundos: se actualiza cada segundo)
  function fmtCountdown(ms) {
    var s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    var p2 = function (n) { return n < 10 ? '0' + n : String(n); }, parts = [];
    if (d) parts.push(t('cd.d', { n: d }));
    if (d || h) parts.push(t('cd.h', { n: d ? p2(h) : h }));
    parts.push(t('cd.m', { n: d || h ? p2(m) : m }));
    parts.push(t('cd.s', { n: p2(sec) }));
    return parts.join(' ');
  }
  function cdHtml(ms) { return ok(ms) && ms > 0 ? '<span class="cdt" data-cdt="' + Math.round(ms) + '">' + esc(cdText(ms)) + '</span>' : ''; }
  function cdText(at) { var left = at - Date.now(); return left > 0 ? t('cd.in', { d: fmtCountdown(left) }) : t('cd.now'); }
  function fmtAgeShort(ms) {
    var s = Math.max(0, Math.round(ms / 1000));
    if (s < 60) return t('age.s', { n: s });
    if (s < 3600) return t('age.m', { n: Math.floor(s / 60) });
    return t('age.h', { n: Math.floor(s / 3600) });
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
    themeListeners.forEach(function (fn) { try { fn(); } catch (e) { /* ignorar */ } });
  }
  var themeListeners = [];

  // ---------- red y cache: capa de datos (js/data.js) ----------
  // API_BASE de js/config.js o, SOLO en desarrollo local (localhost, fuera de Telegram), ?api=https://… para probar un
  // backend. En el sitio publicado se ignora: un enlace con ?api= no puede meter datos ajenos en la app.
  var DEV_HOST = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var testApi = !inTg && DEV_HOST ? window.HCData.validApiBase(params.get('api') || '') : '';
  function pickApiBase() {
    return testApi || window.HCData.validApiBase((window.HC_CONFIG && window.HC_CONFIG.API_BASE) || '');
  }
  var safeStorage = (function () { try { var k = 'hc:probe'; localStorage.setItem(k, '1'); localStorage.removeItem(k); return localStorage; } catch (e) { return null; } })();
  // Con un backend de prueba nada se guarda en el dispositivo (ni se sirve después como copia)
  var DATA = window.HCData.create({ storage: testApi ? null : safeStorage, apiBase: pickApiBase() });
  var fetchJson = DATA.fetchJson, firstOk = DATA.firstOk, cached = DATA.cached;


  // ---------- mercados (precios + mapa de calor + sparklines: UNA llamada) ----------
  var FALLBACK_SYMS = window.HCData.FALLBACK_SYMS;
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
  var downsample = window.HCData.downsample;
  function loadMarkets(force) {
    return DATA.get('markets', null, { force: force }).catch(function () {
      return DATA.get('marketsAlt', null, { force: force });
    });
  }

  // ---------- vista: precios ----------
  var lastMarkets = null;
  var marketListeners = [];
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

  // ---------- favoritas (solo localStorage del dispositivo: símbolos, sin cantidades) ----------
  var FAV_KEY = 'hc-favs', FAV_MAX = 50;
  var favs = (function () {
    try {
      var a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && /^[A-Z0-9]{1,15}$/.test(x); }).slice(0, FAV_MAX) : [];
    } catch (e) { return []; }
  })();
  var favListeners = [];
  function isFav(sym) { return favs.indexOf(sym) >= 0; }
  function toggleFav(sym) {
    var i = favs.indexOf(sym);
    if (i >= 0) favs.splice(i, 1); else { favs.push(sym); if (favs.length > FAV_MAX) favs.shift(); }
    try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) { /* modo privado: solo en memoria */ }
    toast(t(i >= 0 ? 'favRemoved' : 'favAdded', { s: sym }));
    haptic('light');
    favListeners.forEach(function (fn) { try { fn(sym); } catch (e) { /* ignorar */ } });
    return i < 0;
  }
  function starBtn(sym, extraCls) {
    var on = isFav(sym);
    return '<button type="button" class="star' + (extraCls ? ' ' + extraCls : '') + '" data-fav="' + esc(sym) + '" aria-pressed="' + on +
      '" aria-label="' + esc(t(on ? 'favDel' : 'favAdd', { s: sym })) + '">' + (on ? '★' : '☆') + '</button>';
  }
  var toastTimer;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg; el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.hidden = true; }, 1800);
  }
  function haptic(kind) {
    if (!inTg || !tg.HapticFeedback || !tg.isVersionAtLeast || !tg.isVersionAtLeast('6.1')) return;
    try { if (kind === 'select') tg.HapticFeedback.selectionChanged(); else tg.HapticFeedback.impactOccurred(kind); } catch (e) { /* cliente antiguo */ }
  }

  var priceFilter = 'all';
  function coinRow(c) {
    var spark = sparkSvg(c.spark, c.spark && c.spark.length > 1 && c.spark[c.spark.length - 1] >= c.spark[0]);
    var img = c.img ? '<img src="' + esc(c.img) + '" alt="" loading="lazy" decoding="async" width="24" height="24">' : '<span class="noimg" aria-hidden="true"></span>';
    return '<li>' + starBtn(c.sym) +
      '<button type="button" class="row" data-sym="' + esc(c.sym) + '"' + (c.id && !c.missing ? ' data-id="' + esc(c.id) + '"' : '') +
      ' aria-label="' + esc(t('openCoin', { s: c.sym })) + '">' +
      '<span class="rank">' + esc(c.rank || '') + '</span>' +
      '<span class="coin">' + img + '<span class="coin-txt"><div class="coin-sym">' + esc(c.sym) + '</div><div class="coin-name">' + esc(c.missing ? t('noMarket') : c.name) + '</div></span></span>' +
      '<span class="num">' + fmtUsdPrice(c.price) + '</span>' +
      '<span class="num ' + cls(c.ch24) + '">' + fmtPct(c.ch24, 2, true) + '</span>' +
      '<span class="num c7d ' + cls(c.ch7) + '">' + fmtPct(c.ch7, 2, true) + '</span>' +
      spark + '</button></li>';
  }
  function renderPrices() {
    var list = $('price-list');
    var fc = $('fav-count');
    if (fc) fc.textContent = favs.length ? ' (' + favs.length + ')' : '';
    if (!lastMarkets) return;
    var all = lastMarkets.v.coins;
    var q = $('search').value.trim().toLowerCase();
    var bySym = {};
    all.forEach(function (c) { if (!bySym[c.sym]) bySym[c.sym] = c; });
    // Favoritas en orden de capitalización; las de fuera del top 50 al final, sin datos (tocar abre su ficha)
    var favCoins = favs.map(function (s) { return bySym[s] || { sym: s, id: s.toLowerCase(), name: '', missing: true, spark: [] }; })
      .sort(function (a, b) { return (a.rank || 1e9) - (b.rank || 1e9); });
    var coins;
    if (priceFilter === 'fav') {
      coins = favCoins.filter(function (c) { return !q || c.sym.toLowerCase().indexOf(q) >= 0 || (c.name || '').toLowerCase().indexOf(q) >= 0; });
    } else if (q) {
      coins = all.filter(function (c) {
        return c.sym.toLowerCase().indexOf(q) >= 0 || c.name.toLowerCase().indexOf(q) >= 0 || c.id.indexOf(q) >= 0;
      });
    } else {
      coins = favCoins.concat(all.filter(function (c) { return !isFav(c.sym); }).slice(0, 20));
    }
    keepFocus(list, function () { list.innerHTML = coins.map(coinRow).join(''); });
    priceSyms = coins.map(function (c) { return c.sym; }).filter(function (x) { return !NO_CHART[x]; });
    syncLive();
    var st = $('prices-status');
    if (!coins.length && priceFilter === 'fav' && !q) st.textContent = t('favEmpty');
    else if (!coins.length) st.textContent = t('noResults', { q: q });
    else if (lastMarkets.stale) st.textContent = t('stale', { a: fmtAge(Date.now() - lastMarkets.t) });
    else if (lastMarkets.v.src === 'binance') st.textContent = t('fallback');
    else st.textContent = priceFilter === 'fav' ? t('favNote') : '';
  }
  function setPriceFilter(f) {
    priceFilter = f === 'fav' ? 'fav' : 'all';
    document.querySelectorAll('#price-filter button').forEach(function (x) { x.setAttribute('aria-checked', x.dataset.f === priceFilter ? 'true' : 'false'); });
    renderPrices();
  }

  function refreshMarkets(force) {
    if (!lastMarkets) $('price-list').innerHTML = skeleton(10);
    return loadMarkets(force).then(function (r) {
      lastMarkets = r;
      overlayQuotes(r);
      $('updated').textContent = t('updated', { t: fmtClock(new Date(r.t)) });
      ['prices', 'heatmap', 'convert'].forEach(function (v) { stamp(v, r.t); });
      renderPrices();
      fillSymbolSelect();
      renderHeatmap();
      marketListeners.forEach(function (fn) { try { fn(r); } catch (e) { /* ignorar */ } });
    }, function () {
      if (!lastMarkets) {
        $('price-list').innerHTML = '';
        showStatus($('prices-status'), t('errPrices'), function () { refreshMarkets(true); });
        $('heatmap').innerHTML = '';
        showStatus($('heatmap-status'), t('errHeatmap'), function () { refreshMarkets(true); });
      }
    });
  }

  // ---------- tiempo real: precios (js/live.js) ----------
  // Último ticker por símbolo. Se aplica sobre la lista de mercados (precio y 24 h; el 7 d se escala con el precio)
  // y se repinta solo lo que cambió, en bloque, como mucho ~3 veces por segundo.
  var quotes = {}, dirty = {}, flushT = null, lastFlush = 0, priceSyms = [], heatSyms = [];
  var liveSeen = {}; // vista → última vez que recibió un dato en vivo
  var tickListeners = [];
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function baseOf(c) { if (c._p0 == null) { c._p0 = c.price; c._ch7 = c.ch7; } }
  function applyQuote(c, q) {
    baseOf(c);
    c.price = q.c;
    if (ok(q.o) && q.o > 0) c.ch24 = (q.c / q.o - 1) * 100;
    if (ok(c._ch7) && ok(c._p0) && c._p0 > 0) c.ch7 = ((1 + c._ch7 / 100) * (q.c / c._p0) - 1) * 100;
  }
  function overlayQuotes(r) {
    r.v.coins.forEach(function (c) { var q = quotes[c.sym]; baseOf(c); if (q && q.E > r.t) applyQuote(c, q); });
  }
  function coinsOf(sym) { return lastMarkets ? lastMarkets.v.coins.filter(function (c) { return c.sym === sym; }) : []; }
  function onLiveEvent(ev) {
    if (ev.type !== 'ticker') return;
    var prev = quotes[ev.sym];
    quotes[ev.sym] = ev;
    coinsOf(ev.sym).forEach(function (c) { applyQuote(c, ev); });
    dirty[ev.sym] = prev && prev.c !== ev.c ? (ev.c > prev.c ? 1 : -1) : (dirty[ev.sym] || 0);
    var now = Date.now();
    ['prices', 'heatmap', 'coin', 'convert'].forEach(function (v) { liveSeen[v] = now; });
    if (!flushT) flushT = setTimeout(function () { requestAnimationFrame(flush); }, Math.max(0, 330 - (now - lastFlush)));
  }
  function flash(el, dir) {
    if (!dir || (reduceMotion && reduceMotion.matches)) return;
    el.classList.remove('flash-up', 'flash-down');
    void el.offsetWidth; // reinicia la animación sin temporizadores
    el.classList.add(dir > 0 ? 'flash-up' : 'flash-down');
  }
  function flush() {
    flushT = null;
    lastFlush = Date.now();
    var d = dirty; dirty = {};
    var syms = Object.keys(d);
    if (!syms.length) return;
    if (currentView === 'prices') {
      syms.forEach(function (sym) {
        var q = quotes[sym], c = coinsOf(sym)[0];
        document.querySelectorAll('#price-list button.row[data-sym="' + sym + '"]').forEach(function (row) {
          var n = row.querySelectorAll('.num');
          if (n.length < 3) return;
          var price = c ? c.price : q.c, ch = c ? c.ch24 : (ok(q.o) && q.o > 0 ? (q.c / q.o - 1) * 100 : null);
          n[0].textContent = fmtUsdPrice(price); flash(n[0], d[sym]);
          n[1].textContent = fmtPct(ch, 2, true); n[1].className = 'num ' + cls(ch);
          if (c) { n[2].textContent = fmtPct(c.ch7, 2, true); n[2].className = 'num c7d ' + cls(c.ch7); }
        });
      });
    } else if (currentView === 'heatmap') {
      var key = hmPeriod === '7d' ? 'ch7' : 'ch24', capPct = hmPeriod === '7d' ? 20 : 8;
      syms.forEach(function (sym) {
        var c = coinsOf(sym)[0], el = c && document.querySelector('#heatmap .tile[data-sym="' + sym + '"]');
        if (!el) return;
        var pct = c[key];
        el.style.background = tileColor(pct, capPct);
        var sp = el.querySelector('span');
        if (sp) sp.textContent = fmtPct(pct, 1, true);
        el.setAttribute('aria-label', c.sym + ' ' + fmtPct(pct, 2, true));
        el.title = c.name + ' · ' + fmtPct(pct, 2, true);
      });
    }
    tickListeners.forEach(function (fn) { try { fn(d, quotes); } catch (e) { /* ignorar */ } });
  }
  // Streams que necesita cada vista; el socket se abre solo con algo que mirar y la app en primer plano
  var liveExtra = {}; // vista → símbolos (ficha, conversor: los pone su módulo)
  function syncLive() {
    if (!HC.live) return;
    var L = HC.live, ts = function (list) { return list.map(L.tickerStream); };
    L.want('prices', currentView === 'prices' ? ts(priceSyms) : []);
    L.want('heatmap', currentView === 'heatmap' ? ts(heatSyms) : []);
    Object.keys(liveExtra).forEach(function (v) { L.want(v, currentView === v ? ts(liveExtra[v]) : []); });
    L.want('chart', currentView === 'chart' && barsLive() ? [L.klineStream(chartSym, chartTf)] : []);
  }
  function setLiveSyms(view, syms) {
    liveExtra[view] = (syms || []).filter(function (x) { return x && !NO_CHART[x] && x !== 'USD' && x !== 'EUR'; });
    syncLive();
  }

  // ---------- «Actualizado hace N s» / «En vivo» en la cabecera de cada vista ----------
  var stamps = {};
  function stamp(view, at) { if (ok(at)) stamps[view] = Math.max(stamps[view] || 0, at); }
  var LIVE_VIEWS = { prices: 1, heatmap: 1, coin: 1, convert: 1, chart: 1 };
  function renderStamp() {
    var el = $('upd-' + currentView);
    if (!el) return;
    var now = Date.now(), seen = liveSeen[currentView] || 0;
    var live = LIVE_VIEWS[currentView] && HC.live && HC.live.state() === 'live' && now - seen < 8000;
    var last = Math.max(stamps[currentView] || 0, LIVE_VIEWS[currentView] ? seen : 0);
    var txt, cl = 'upd';
    if (live) { txt = t('upd.live'); cl += ' is-live'; }
    else if (!last) txt = '';
    else txt = now - last < 5000 ? t('upd.now') : t('upd.ago', { a: fmtAgeShort(now - last) });
    if (el.textContent !== txt) el.textContent = txt;
    if (el.className !== cl) el.className = cl;
  }
  // Cuentas atrás [data-cdt] de la vista visible
  function renderCountdowns() {
    var v = $('view-' + currentView);
    if (!v) return;
    v.querySelectorAll('[data-cdt]').forEach(function (el) {
      var txt = cdText(+el.dataset.cdt);
      if (el.textContent !== txt) el.textContent = txt;
    });
  }

  // Repintar un bloque sin perder el foco del teclado (refrescos automáticos)
  function focusKey(el) {
    if (!el || el === document.body) return null;
    if (el.id) return '#' + el.id;
    for (var i = 0; i < el.attributes.length; i++) {
      var a = el.attributes[i];
      if (/^data-/.test(a.name) && a.name !== 'data-cdt') return el.tagName.toLowerCase() + '[' + a.name + '="' + a.value.replace(/["\\]/g, '') + '"]';
    }
    return null;
  }
  function keepFocus(root, fn) {
    var a = document.activeElement, key = root && a && root.contains(a) ? focusKey(a) : null;
    fn();
    if (key) { var n = root.querySelector(key); if (n && n.focus) { try { n.focus({ preventScroll: true }); } catch (e) { /* ignorar */ } } }
  }

  // ---------- vista: gráfico (lightweight-charts) ----------
  var chart = null, candleSeries = null, volSeries = null;
  var chartSym = (params.get('sym') || 'BTC').toUpperCase().replace(/[^A-Z0-9]/g, '') || 'BTC';
  var chartTf = '4h';
  var chartReq = 0, lastBars = [], loadedLimit = 0, lastBarAt = 0;
  var barsKey = ''; // «SÍMBOLO:temporalidad» de las velas cargadas en lastBars ('' = ninguna)
  function curKey() { return chartSym + ':' + chartTf; }
  function barsLive() { return lastBars.length > 0 && barsKey === curKey(); }
  // Indicadores (js/chartind.js): { warmup(), onData(bars), onLive(bars), onCross(param), onStyle() }
  var chartPlug = null;
  function plug(fn, arg) { if (chartPlug && chartPlug[fn]) { try { return chartPlug[fn](arg); } catch (e) { /* un indicador no tumba el gráfico */ } } }
  // Velas en hora local (el gráfico pinta en UTC): desfase de CADA instante, así las de antes de un cambio de horario
  // de verano llevan el suyo. tz: segundos UTC → segundos «locales»; untz: la inversa (para rotular).
  function tzOff(sec) { return -new Date(sec * 1000).getTimezoneOffset() * 60; }
  function tz(sec) { return sec + tzOff(sec); }
  function untz(sec) { var u = sec - tzOff(sec); return sec - tzOff(u); }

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
      layout: { background: { type: 'solid', color: bg }, textColor: text, attributionLogo: true, panes: { separatorColor: line } }, // obligatorio (Apache-2.0 + NOTICE de TradingView): única atribución, no quitar
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: { borderColor: line },
      timeScale: { borderColor: line }
    });
    var up = cssVar('--up'), down = cssVar('--down');
    candleSeries.applyOptions({ upColor: up, downColor: down, wickUpColor: up, wickDownColor: down, borderVisible: false });
    if (lastBars.length) volSeries.setData(volData(lastBars));
    plug('onStyle');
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
      plug('onCross', param);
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
      return { time: tz(Math.floor(k[0] / 1000)), open: +k[1], high: +k[2], low: +k[3], close: +k[4], qv: +k[7] };
    });
  }
  function fetchKlines(limit) { return klines(chartSym, chartTf, limit); }
  // Velas de contado (capa de datos; un par inexistente llega como error 400)
  function klines(sym, tf, limit) {
    return DATA.get('klines', { sym: sym, tf: tf, limit: limit }, { force: true }).then(function (r) { return r.v; });
  }
  function loadChart() {
    var st = $('chart-status');
    if (!ensureChart()) { showStatus(st, t('errChart'), loadChart); return; }
    var req = ++chartReq, key = curKey();
    pendingBars = {};
    barsKey = ''; // hasta que lleguen las nuevas, ni tiempo real ni recuperación sobre las velas anteriores
    st.textContent = t('loading');
    // Velas extra de calentamiento para que las medias largas salgan completas en la ventana visible
    var limit = Math.min(1000, 500 + (plug('warmup') || 0));
    fetchKlines(limit).then(function (rows) {
      if (req !== chartReq) return;
      if (!Array.isArray(rows) || !rows.length) throw new Error('vacío');
      lastBars = parseKlines(rows);
      barsKey = key;
      candleSeries.setData(lastBars.map(function (b) { return { time: b.time, open: b.open, high: b.high, low: b.low, close: b.close }; }));
      volSeries.setData(volData(lastBars));
      loadedLimit = limit;
      plug('onData', lastBars);
      chart.timeScale().setVisibleLogicalRange({ from: Math.max(0, lastBars.length - 120), to: lastBars.length + 3 });
      st.textContent = '';
      renderLegend(null);
      lastBarAt = Date.now();
      stamp('chart', lastBarAt);
      syncLive();
    }).catch(function (e) {
      if (req !== chartReq) return;
      lastBars = []; loadedLimit = 0; barsKey = '';
      candleSeries.setData([]); volSeries.setData([]);
      plug('onData', lastBars);
      renderLegend(null);
      showStatus(st, e && e.status === 400 ? t('noPair', { s: chartSym }) : t('errChart'), e && e.status === 400 ? null : loadChart);
    });
  }
  // ---------- vela en curso en vivo (stream de velas del símbolo y temporalidad abiertos) ----------
  var TF_MS = { '15m': 900000, '1h': 3600000, '4h': 14400000, '1d': 86400000, '1w': 604800000 };
  var pendingBars = {}, barT = null, lastBarPaint = 0;
  function barOf(k) { return { time: tz(Math.floor(k.t / 1000)), open: k.o, high: k.h, low: k.l, close: k.c, qv: k.q }; }
  function onChartEvent(ev) {
    if (ev.type !== 'kline' || ev.sym + ':' + ev.tf !== barsKey || !barsLive()) return;
    pendingBars[ev.k.t] = barOf(ev.k);
    liveSeen.chart = lastBarAt = Date.now();
    // Como mucho 4 repintados por segundo
    if (!barT) barT = setTimeout(function () { requestAnimationFrame(function () { applyBars(); }); }, Math.max(0, 250 - (Date.now() - lastBarPaint)));
  }
  function applyBars(list) {
    barT = null;
    lastBarPaint = Date.now();
    var bars = Array.isArray(list) ? list : Object.keys(pendingBars).map(function (k) { return pendingBars[k]; });
    if (!Array.isArray(list)) pendingBars = {};
    if (!bars.length || !barsLive()) return;
    bars.sort(function (a, b) { return a.time - b.time; });
    var appended = false;
    bars.forEach(function (b) {
      var last = lastBars[lastBars.length - 1];
      if (b.time < last.time) return;
      if (b.time === last.time) lastBars[lastBars.length - 1] = b; else { lastBars.push(b); appended = true; }
      candleSeries.update({ time: b.time, open: b.open, high: b.high, low: b.low, close: b.close });
      volSeries.update(volData([b])[0]);
    });
    plug('onLive', lastBars);
    renderLegend(null);
    if (appended && lastBars.length > 1500) lastBars.splice(0, lastBars.length - 1500);
  }
  // Al volver tras un rato (app en segundo plano, otra vista): recuperar las velas que faltan
  function catchUpChart() {
    if (!barsLive() || currentView !== 'chart') return;
    var gap = Date.now() - lastBarAt, tf = TF_MS[chartTf] || 3600000;
    if (gap < Math.min(tf, 60000)) return;
    var req = chartReq, key = barsKey, n = Math.min(1000, Math.ceil(gap / tf) + 2);
    if (n > 900) { loadChart(); return; }
    fetchKlines(n).then(function (rows) {
      if (req !== chartReq || key !== barsKey || !Array.isArray(rows)) return;
      lastBarAt = Date.now();
      stamp('chart', lastBarAt);
      applyBars(parseKlines(rows));
    }).catch(function () { /* el tiempo real seguirá */ });
  }
  function openChart(sym, push) {
    chartSym = sym;
    fillSymbolSelect();
    chartLoaded = true;
    showView('chart', { push: !!push });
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
    heatSyms = coins.map(function (c) { return c.sym; }).filter(function (x) { return !NO_CHART[x]; });
    syncLive();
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
      return '<div class="tile' + size + '" role="listitem" tabindex="0" data-sym="' + esc(c.sym) + '" data-id="' + esc(c.id) + '" ' +
        'aria-label="' + esc(c.sym + ' ' + fmtPct(pct, 2, true)) + '" title="' + esc(c.name + ' · ' + fmtPct(pct, 2, true)) + '" ' +
        'style="left:' + r.x.toFixed(1) + 'px;top:' + r.y.toFixed(1) + 'px;width:' + r.w.toFixed(1) + 'px;height:' + r.h.toFixed(1) +
        'px;background:' + tileColor(pct, capPct) + ';--fs:' + fs.toFixed(0) + 'px"><b>' + esc(c.sym) + '</b><span>' + fmtPct(pct, 1, true) + '</span></div>';
    }).join('');
    var st = $('heatmap-status');
    if (lastMarkets.stale) st.textContent = t('stale', { a: fmtAge(Date.now() - lastMarkets.t) });
    else if (lastMarkets.v.src === 'binance') st.textContent = t('fallback');
    else st.textContent = '';
  }

  // ---------- vista: resumen ----------
  // Botón de una tarjeta a su vista detallada (solo si el módulo de esa vista está cargado)
  function cardLink(view, key) {
    return VIEWS[view] ? '<button type="button" class="btn btn-2 card-link" data-go="' + view + '">' + esc(t(key)) + ' <span aria-hidden="true">›</span></button>' : '';
  }
  function cardError(id, retry) { showStatus(document.querySelector('#' + id + ' .card-body'), t('errCard'), retry); }
  // «Cargando…» solo la primera vez (los refrescos automáticos no vacían la tarjeta)
  function cardLoading(id) {
    var b = document.querySelector('#' + id + ' .card-body');
    if (!b.innerHTML || b.querySelector('.err')) b.innerHTML = '<div class="status">' + esc(t('loading')) + '</div>';
  }
  // Un fallo en un refresco automático no borra lo que ya se ve
  function cardFail(id, retry) {
    var b = document.querySelector('#' + id + ' .card-body');
    if (!b.querySelector('.big')) cardError(id, retry);
  }
  function setCard(id, html) { var b = document.querySelector('#' + id + ' .card-body'); keepFocus(b, function () { b.innerHTML = html; }); }

  function loadFng(force) {
    cardLoading('card-fng');
    return DATA.get('fng', null, { force: force }).then(function (r) {
      stamp('summary', r.t);
      var d = r.v, now = d[0];
      var label = function (x) { return x ? esc(t('fng.' + x.c)) : NA; };
      setCard('card-fng',
        '<div class="big">' + fmtNum(now.v, 0) + ' <span style="font-size:18px">' + label(now) + '</span></div>' +
        '<div class="gauge" role="img" aria-label="' + esc(fmtNum(now.v, 0) + '/100') + '"><i style="left:' + Math.max(0, Math.min(100, now.v)) + '%"></i></div>' +
        '<dl class="kv"><dt>' + esc(t('yesterday')) + '</dt><dd>' + (d[1] ? fmtNum(d[1].v, 0) + ' · ' + label(d[1]) : NA) + '</dd>' +
        '<dt>' + esc(t('lastWeek')) + '</dt><dd>' + (d[7] ? fmtNum(d[7].v, 0) + ' · ' + label(d[7]) : NA) + '</dd></dl>' +
        cardLink('fng', 'fngHistory'));
    }, function () { cardFail('card-fng', function () { loadFng(true); }); });
  }
  // Respaldo sin otra llamada: cap. total, volumen y dominancias con las 50 mayores ya cargadas (aproximado)
  function globalFromMarkets() {
    return loadMarkets(false).then(function (m) {
      var cs = m && m.v && m.v.src === 'coingecko' ? m.v.coins.filter(function (c) { return ok(c.cap) && c.cap > 0; }) : [];
      if (cs.length < 10) throw new Error('sin mercados');
      var cap = 0, prev = 0, vol = 0, nv = 0, by = {};
      cs.forEach(function (c) {
        cap += c.cap;
        prev += ok(c.ch24) && c.ch24 > -100 ? c.cap / (1 + c.ch24 / 100) : c.cap;
        if (ok(c.vol)) { vol += c.vol; nv++; }
        if (!by[c.sym]) by[c.sym] = c.cap;
      });
      return { v: { cap: cap, vol: nv ? vol : null, ch: prev > 0 ? (cap / prev - 1) * 100 : null,
        btc: by.BTC ? by.BTC / cap * 100 : null, eth: by.ETH ? by.ETH / cap * 100 : null, approx: true }, t: m.t, stale: m.stale };
    });
  }
  function renderGlobal(r) {
    stamp('summary', r.t);
    var g = r.v, rest = ok(g.btc) && ok(g.eth) ? Math.max(0, 100 - g.btc - g.eth) : null;
    setCard('card-global',
      '<div class="big">' + (g.approx ? '≈ ' : '') + fmtUsdShort(g.cap, 2) + '</div>' +
      '<dl class="kv"><dt>' + esc(t('change24')) + '</dt><dd class="' + cls(g.ch) + '">' + fmtPct(g.ch, 2, true) + '</dd>' +
      '<dt>' + esc(t('vol24')) + '</dt><dd>' + fmtUsdShort(g.vol, 1) + '</dd>' +
      '<dt>' + esc(t('btcDom')) + '</dt><dd>' + fmtPct(g.btc, 1) + '</dd>' +
      '<dt>' + esc(t('ethDom')) + '</dt><dd>' + fmtPct(g.eth, 1) + '</dd></dl>' +
      '<div class="bar" aria-hidden="true"><span style="width:' + (g.btc || 0) + '%"></span><span style="width:' + (g.eth || 0) + '%"></span></div>' +
      '<div class="legend"><span><i style="background:#f7931a"></i>BTC</span><span><i style="background:#627eea"></i>ETH</span>' +
      '<span><i style="background:var(--line)"></i>' + esc(t('others')) + ' ' + fmtPct(rest, 1) + '</span></div>' +
      (g.approx ? '<p class="note">' + esc(t('globalApprox')) + '</p>' : '') +
      (r.stale ? '<p class="note">' + esc(t('stale', { a: fmtAge(Date.now() - r.t) })) + '</p>' : ''));
  }
  function loadGlobal(force) {
    cardLoading('card-global');
    return DATA.get('global', null, { force: force }).catch(globalFromMarkets).then(renderGlobal, function () { cardFail('card-global', function () { loadGlobal(true); }); });
  }
  function loadFunding(force) {
    cardLoading('card-funding');
    return DATA.get('funding', null, { force: force }).then(function (r) {
      stamp('summary', r.t);
      var f = r.v;
      var annual = ok(f.avg) ? f.avg * 3 * 365 * 100 : null;
      var mood = !ok(annual) ? '' : annual < 0 ? t('fundingCold') : annual > 20 ? t('fundingHot') : t('fundingNeutral');
      setCard('card-funding',
        '<div class="big ' + cls(f.last * 100) + '">' + fmtPct(f.last * 100, 4, true) + '</div>' +
        '<dl class="kv"><dt>' + esc(t('lastRate')) + '</dt><dd>' + fmtPct(f.last * 100, 4, true) + '</dd>' +
        '<dt>' + esc(t('avg7d')) + '</dt><dd>' + fmtPct(ok(f.avg) ? f.avg * 100 : null, 4, true) + '</dd>' +
        '<dt>' + esc(t('annual')) + '</dt><dd class="' + cls(annual) + '">' + fmtPct(annual, 1, true) + (mood ? ' · ' + esc(mood) : '') + '</dd>' +
        '<dt>' + esc(t('nextFunding')) + '</dt><dd>' + (ok(f.next) && f.next > 0 ? esc(fmtDateTime(new Date(f.next))) + '<small>' + cdHtml(f.next) + '</small>' : NA) + '</dd></dl>' +
        '<p class="note">' + esc(t(f.src === 'okx' || f.src === 'b' ? 'fundingNoteOkx' : 'fundingNote')) + '</p>' +
        (r.stale ? '<p class="note">' + esc(t('stale', { a: fmtAge(Date.now() - r.t) })) + '</p>' : '') +
        cardLink('derivs', 'derivsLink'));
    }, function () { cardFail('card-funding', function () { loadFunding(true); }); });
  }
  var summaryLoaded = false;
  function loadSummary(force) { summaryLoaded = true; return Promise.all([loadFng(force), loadGlobal(force), loadFunding(force)]); }

  // ---------- navegación ----------
  // Pestañas = vistas de primer nivel. Subvistas (ficha, conversor…) las registran los módulos con
  // registerView(name, { tab, home, onShow, refresh }); `tab` = pestaña que se marca siempre; sin él, la de la vista
  // de origen y, si no hay origen (abierta por enlace), `home`.
  var TABS = ['prices', 'chart', 'heatmap', 'summary', 'more'];
  var VIEWS = {};
  // Vistas pedidas por ?view= que aún viven dentro de otra: [vista, id del bloque al que bajar]
  var ALIASES = { favs: ['prices'], favorites: ['prices'] };
  var currentView = 'prices';
  var chartLoaded = false;
  var SCHED = window.HCSched.create({ currentView: function () { return currentView; } });
  var navStack = [];
  function registerView(name, def) { VIEWS[name] = def || {}; }
  function tabOf(name) {
    if (TABS.indexOf(name) >= 0) return name;
    if (VIEWS[name] && VIEWS[name].tab) return VIEWS[name].tab;
    for (var i = navStack.length - 1; i >= 0; i--) {
      var v = navStack[i];
      if (TABS.indexOf(v) >= 0) return v;
      if (VIEWS[v] && VIEWS[v].tab) return VIEWS[v].tab;
    }
    return (VIEWS[name] && VIEWS[name].home) || 'prices';
  }
  // opts.push: recordar la vista actual para volver con Atrás; sin push (pestañas) se vacía el historial
  function showView(name, opts) {
    opts = opts || {};
    if (!$('view-' + name)) name = 'prices';
    if (name === currentView && !$('view-' + name).hidden) { if (VIEWS[name] && VIEWS[name].onShow) VIEWS[name].onShow(opts); return; }
    if (opts.push) { if (navStack[navStack.length - 1] !== currentView) navStack.push(currentView); if (navStack.length > 20) navStack.shift(); }
    else if (!opts.back) navStack = [];
    currentView = name;
    var tab = tabOf(name);
    document.querySelectorAll('.tabs [role="tab"]').forEach(function (b) {
      var on = b.dataset.view === tab;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.tabIndex = on ? 0 : -1;
    });
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + name; });
    if (inTg) {
      try { if (name === 'prices' && !navStack.length) tg.BackButton.hide(); else tg.BackButton.show(); } catch (e) { /* cliente antiguo */ }
    }
    haptic('select');
    if (name === 'chart' && !chartLoaded) { chartLoaded = true; loadChart(); }
    else if (name === 'chart') catchUpChart();
    if (name === 'heatmap') renderHeatmap();
    if (name === 'summary' && !summaryLoaded) loadSummary(false);
    if (VIEWS[name] && VIEWS[name].onShow) VIEWS[name].onShow(opts);
    syncLive();
    renderStamp();
    // Lo caducado de la vista que se abre se refresca ya
    SCHED.poke();
    window.scrollTo(0, 0);
  }
  function goBack() {
    while (navStack.length) {
      var prev = navStack.pop();
      if (prev !== currentView && $('view-' + prev)) { showView(prev, { back: true }); return; }
    }
    // Sin historial (abierta por enlace): una subvista vuelve a su pestaña; una pestaña, a Precios
    if (currentView !== 'prices') showView(TABS.indexOf(currentView) < 0 ? tabOf(currentView) : 'prices', { back: true });
  }
  // ?view=coin&sym=ETH o start_param de Telegram (solo [A-Za-z0-9_-]): coin-ETH, chart_SOL, convert…
  // opts.push (botones data-go): recordar la vista de origen para volver a ella con Atrás
  function route(view, sym, opts) {
    view = String(view || '').toLowerCase();
    var push = !!(opts && opts.push);
    if (sym) sym = String(sym).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 15);
    var al = ALIASES[view];
    if (al) {
      if (view === 'favs' || view === 'favorites') setPriceFilter('fav');
      showView(al[0]);
      if (al[1]) setTimeout(function () { var el = $(al[1]); if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' }); }, 60);
      return;
    }
    if (view === 'chart' && sym) { openChart(sym); return; }
    if (VIEWS[view] && VIEWS[view].route) { VIEWS[view].route({ sym: sym, push: push }); return; }
    if (TABS.indexOf(view) >= 0) showView(view);
    else if (VIEWS[view]) showView(view, { push: push });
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
    // Estrella en cualquier vista (lista, ficha): un solo delegado
    document.addEventListener('click', function (e) {
      var s = e.target.closest('button[data-fav]');
      if (!s) return;
      e.preventDefault();
      var on = toggleFav(s.dataset.fav);
      document.querySelectorAll('button[data-fav="' + s.dataset.fav + '"]').forEach(function (x) {
        x.setAttribute('aria-pressed', on ? 'true' : 'false');
        x.setAttribute('aria-label', t(on ? 'favDel' : 'favAdd', { s: x.dataset.fav }));
        x.textContent = on ? '★' : '☆';
      });
      // En Precios se recoloca (sube o baja) al momento
      if (currentView === 'prices') renderPrices();
    });
    $('price-list').addEventListener('click', function (e) {
      var b = e.target.closest('button.row[data-sym]');
      if (b) openCoin({ sym: b.dataset.sym, id: b.dataset.id });
    });
    function tileOpen(e) {
      var el = e.target.closest('.tile');
      if (el && el.dataset.sym) openCoin({ sym: el.dataset.sym, id: el.dataset.id });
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
    seg('price-filter', 'data-f', function (v) { setPriceFilter(v); });
    document.addEventListener('click', function (e) {
      var b = e.target.closest('[data-go]');
      if (!b) return;
      e.preventDefault();
      if (b.dataset.go === 'back') { goBack(); return; }
      route(b.dataset.go, b.dataset.sym, { push: true });
    });
    $('refresh').addEventListener('click', function () {
      var b = $('refresh'); b.classList.add('spin');
      var jobs = [refreshMarkets(true)];
      if (currentView === 'chart') loadChart();
      if (summaryLoaded) jobs.push(loadSummary(true));
      if (VIEWS[currentView] && VIEWS[currentView].refresh) jobs.push(VIEWS[currentView].refresh());
      Promise.all(jobs).finally(function () { setTimeout(function () { b.classList.remove('spin'); }, 300); });
    });
    var rz;
    window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(renderHeatmap, 150); });
    document.addEventListener('visibilitychange', updateActive);
    window.addEventListener('pagehide', function () { setActive(false); });
    window.addEventListener('pageshow', updateActive);
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && TABS.indexOf(currentView) < 0) goBack();
    });
    if (inTg) {
      try {
        tg.BackButton.onClick(goBack);
        tg.onEvent('themeChanged', applyTheme);
        tg.onEvent('viewportChanged', function () { clearTimeout(rz); rz = setTimeout(renderHeatmap, 150); });
        // Bot API 8.0: la Mini App pasa a segundo plano (minimizada) o vuelve
        tg.onEvent('deactivated', function () { tgActive = false; updateActive(); });
        tg.onEvent('activated', function () { tgActive = true; updateActive(); });
      } catch (e) { /* cliente antiguo */ }
    }
  }

  // Ficha de moneda: la pone js/coin.js; sin el módulo, tocar una moneda abre su gráfico como antes
  function openCoin(o) {
    if (HC.openCoin) { HC.openCoin(o); return; }
    if (!NO_CHART[o.sym]) openChart(o.sym, true);
  }

  // ---------- primer plano / segundo plano ----------
  var tgActive = true, appActive = true;
  function setActive(on) {
    if (on === appActive) return;
    appActive = on;
    SCHED.setActive(on); // sin temporizadores en segundo plano; al volver, lo caducado se refresca ya
    if (HC.live) HC.live.setActive(on);
    if (on) { catchUpChart(); syncLive(); renderStamp(); }
  }
  function updateActive() { setActive(!document.hidden && tgActive); }

  // Cabecera «Actualizado hace N s» en cada vista (tras el «Volver» de las subvistas)
  function addStamps() {
    document.querySelectorAll('main > .view').forEach(function (v) {
      var name = v.id.replace(/^view-/, '');
      if (name === 'more' || $('upd-' + name)) return;
      var p = document.createElement('p');
      p.className = 'upd'; p.id = 'upd-' + name;
      var after = v.querySelector(':scope > .view-title') || v.querySelector(':scope > .back-link');
      if (after) v.insertBefore(p, after.nextSibling); else v.insertBefore(p, v.firstChild);
    });
  }

  function init() {
    if (tg) { try { tg.ready(); tg.expand(); } catch (e) { /* fuera de Telegram */ } }
    if (inTg) document.documentElement.classList.add('in-tg');
    applyI18n();
    applyTheme();
    addStamps();
    bind();
    fillSymbolSelect();
    renderPrices();
    refreshMarkets(false);
    var view = params.get('view'), sym = params.get('sym');
    var sp = tg && tg.initDataUnsafe && tg.initDataUnsafe.start_param;
    if (!view && sp) { var m = /^([a-z]+)(?:[-_]([A-Za-z0-9]{1,15}))?$/.exec(String(sp)); if (m) { view = m[1]; sym = sym || m[2]; } }
    if (view) route(view, sym);
    if (HC.live) {
      HC.live.on(onLiveEvent);
      HC.live.on(onChartEvent);
      if (params.get('live') === 'poll') HC.live._forcePoll(); // prueba del respaldo REST
    }
    // Refrescos por dato (solo con su vista visible; la cache de cada dato evita llamadas de más)
    schedule('markets', function () { return refreshMarkets(false); }, 90000, { views: ['prices', 'heatmap', 'convert'] });
    schedule('summary-global', function () { return loadGlobal(false); }, 120000, { views: ['summary'] });
    schedule('summary-fng', function () { return loadFng(false); }, 600000, { views: ['summary'] });
    schedule('summary-funding', function () { return loadFunding(false); }, 60000, { views: ['summary'] });
    // Cada segundo: cuentas atrás y cabecera de la vista visible
    SCHED.every('ui', function () { renderCountdowns(); renderStamp(); });
    updateActive();
    syncLive();
  }

  // API para los módulos (js/coin.js, js/convert.js…), cargados con defer después de este fichero
  // Datos (claves de cache, o prefijos con «:») de cada tarea: si quedan en pausa por límite, la tarea hace backoff
  // aunque haya capturado el error y pintado la copia guardada.
  var TASK_DATA = {
    markets: ['markets', 'markets-bn'], 'summary-global': ['global'], 'summary-fng': ['fng'], 'summary-funding': ['funding'],
    coin: ['coin:', 'sym2id:'], compare: ['cmp:', 'kl:'], derivs: ['drv:tbl', 'drv:iv'], deriv: ['drv:f:', 'drv:oi:', 'drv:ls:'],
    fng: ['fngh'], network: ['net:']
  };
  function schedule(k, fn, ms, o) {
    o = o || {};
    var keys = TASK_DATA[k];
    if (keys && !o.limited) o = { views: o.views, immediate: o.immediate, limited: function () { return DATA.cooling(keys); } };
    SCHED.schedule(k, fn, ms, o);
  }
  var HC = window.HC = {
    LANG: LANG, NA: NA, params: params, tg: tg, inTg: inTg, NO_CHART: NO_CHART,
    t: t, addStr: addStr, esc: esc, $: $, ok: ok, cls: cls, nf: nf, compactAbs: compactAbs,
    fmtNum: fmtNum, fmtPrice: fmtPrice, fmtUsdPrice: fmtUsdPrice, fmtPct: fmtPct, fmtUsdShort: fmtUsdShort, fmtAge: fmtAge,
    fetchJson: fetchJson, cached: cached, downsample: downsample, showStatus: showStatus, toast: toast, haptic: haptic,
    data: DATA, schedule: schedule, unschedule: function (k) { SCHED.unschedule(k); },
    every: function (k, fn, views) { SCHED.every(k, fn, views); }, touch: function (k) { SCHED.touch(k); }, sched: SCHED,
    stamp: stamp, keepFocus: keepFocus, fmtCountdown: fmtCountdown, cdHtml: cdHtml, setLiveSyms: setLiveSyms,
    onTicks: function (fn) { tickListeners.push(fn); }, quote: function (sym) { return quotes[sym] || null; },
    liveNow: function (view) { return !!(HC.live && HC.live.state() === 'live' && Date.now() - (liveSeen[view] || 0) < 8000); },
    markets: function () { return lastMarkets; }, onMarkets: function (fn) { marketListeners.push(fn); },
    isFav: isFav, toggleFav: toggleFav, starBtn: starBtn, onFav: function (fn) { favListeners.push(fn); },
    registerView: registerView, showView: showView, goBack: goBack, currentView: function () { return currentView; },
    openChart: openChart, scheme: scheme, cssVar: cssVar, klines: klines, tz: tz, untz: untz,
    fmtDateTime: fmtDateTime, onTheme: function (fn) { themeListeners.push(fn); },
    // Gráfico de velas para js/chartind.js
    setChartPlugin: function (p) { chartPlug = p; },
    chartApi: function () { return chart ? { chart: chart, candle: candleSeries, LWC: window.LightweightCharts } : null; },
    chartBars: function () { return lastBars; },
    chartLabel: function () { return chartSym + '/USDT · ' + chartTf; },
    // Recarga si un indicador nuevo necesita más calentamiento del que se pidió
    ensureWarmup: function (n) { if (chart && lastBars.length && loadedLimit < Math.min(1000, 500 + n)) loadChart(); }
  };

  // DOMContentLoaded llega después de TODOS los scripts defer: los módulos ya se han registrado
  if (document.readyState === 'complete') init(); else document.addEventListener('DOMContentLoaded', init);
})();
