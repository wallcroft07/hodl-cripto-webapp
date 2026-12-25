/* Miedo y codicia histórico: 1 año (o 90 días) con las zonas coloreadas, valor actual, media de 30 días,
 * máximo/mínimo del periodo y reparto de días por zona. Una llamada (cache 1 h); gráfico SVG propio. */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok;

  HC.addStr({
    es: {
      'fngh.now': 'Hoy', 'fngh.avg30': 'Media 30 días', 'fngh.avgP': 'Media del periodo', 'fngh.max': 'Máximo', 'fngh.min': 'Mínimo',
      'fngh.zones': 'Días en cada zona', 'fngh.chart': 'Gráfico del índice de miedo y codicia: {n} días, de {a} a {b}. Usa las flechas para recorrerlo.',
      'fngh.note': 'Índice diario de 0 (miedo extremo) a 100 (codicia extrema). Toca o arrastra sobre el gráfico para ver cada día.',
      'fngh.err': 'No se pudo cargar el histórico de miedo y codicia.', 'fngh.days': '{n} d', 'fngh.ago': 'Hace 1 año'
    },
    en: {
      'fngh.now': 'Today', 'fngh.avg30': '30-day average', 'fngh.avgP': 'Period average', 'fngh.max': 'High', 'fngh.min': 'Low',
      'fngh.zones': 'Days in each zone', 'fngh.chart': 'Fear & Greed index chart: {n} days, from {a} to {b}. Use the arrow keys to move through it.',
      'fngh.note': 'Daily index from 0 (extreme fear) to 100 (extreme greed). Tap or drag over the chart to see each day.',
      'fngh.err': 'Could not load the Fear & Greed history.', 'fngh.days': '{n}d', 'fngh.ago': '1 year ago'
    }
  });

  // Zonas del índice (límite superior incluido) y colores para tema oscuro / claro (contraste sobre el fondo)
  var ZONES = [
    { k: 'Extreme Fear', max: 25, dark: '#ea3943', light: '#d62f3a' },
    { k: 'Fear', max: 46, dark: '#f3a33a', light: '#b85c00' },
    { k: 'Neutral', max: 54, dark: '#e6d34a', light: '#8a7600' },
    { k: 'Greed', max: 75, dark: '#93d900', light: '#4c8500' },
    { k: 'Extreme Greed', max: 100, dark: '#16c784', light: '#0a7f4f' }
  ];
  function zoneIdx(v) { for (var i = 0; i < ZONES.length; i++) if (v <= ZONES[i].max) return i; return ZONES.length - 1; }
  function zColor(i) { return ZONES[i][HC.scheme() === 'light' ? 'light' : 'dark']; }
  function zLabel(i) { return t('fng.' + ZONES[i].k); }

  var period = '1y', built = false, data = null, req = 0, cursor = null, kbd = false;
  try { var sp = localStorage.getItem('hc-fngp'); if (sp === '90d' || sp === '1y') period = sp; } catch (e) { /* ignorar */ }

  function load(force) {
    return HC.cached('fngh', 3600000, function () {
      return HC.fetchJson('https://api.alternative.me/fng/?limit=400', 12000).then(function (j) {
        if (!j || !Array.isArray(j.data) || !j.data.length) throw new Error('vacío');
        var out = j.data.map(function (d) { return [+d.timestamp, +d.value]; })
          .filter(function (x) { return ok(x[0]) && ok(x[1]) && x[1] >= 0 && x[1] <= 100; });
        out.sort(function (a, b) { return a[0] - b[0]; });
        if (!out.length) throw new Error('vacío');
        return out;
      });
    }, force);
  }
  function fmtDay(sec, withYear) {
    var o = { day: 'numeric', month: 'short', timeZone: 'UTC' };
    if (withYear) o.year = 'numeric';
    return new Intl.DateTimeFormat(HC.LANG === 'en' ? 'en-GB' : 'es-ES', o).format(new Date(sec * 1000));
  }
  function slice() {
    if (!data) return [];
    var n = period === '90d' ? 90 : 365;
    var last = data.v[data.v.length - 1][0];
    return data.v.filter(function (x) { return x[0] > last - n * 86400; });
  }

  function build() {
    if (built) return;
    built = true;
    var seg = ['90d', '1y'].map(function (p) {
      return '<button type="button" role="radio" data-fp="' + p + '" aria-checked="' + (p === period) + '">' + esc(p === '1y' ? t('1y') : p) + '</button>';
    }).join('');
    HC.$('fng-body').innerHTML =
      '<div class="fng-top" id="fng-top"></div>' +
      '<div class="chart-bar"><div class="seg" id="fng-period" role="radiogroup" aria-label="' + esc(t('period')) + '">' + seg + '</div></div>' +
      '<div class="fng-read" id="fng-read" aria-live="polite"></div>' +
      '<div class="chart-wrap fng-wrap" id="fng-chart" tabindex="0"></div>' +
      '<div class="legend fng-legend">' + ZONES.map(function (z, i) {
        return '<span><i data-z="' + i + '"></i>' + esc(zLabel(i)) + '</span>';
      }).join('') + '</div>' +
      '<div class="cards fng-cards"><article class="card"><dl class="kv" id="fng-stats"></dl></article>' +
      '<article class="card"><h2>' + esc(t('fngh.zones')) + '</h2><div id="fng-zones"></div></article></div>' +
      '<div id="fng-status" class="status"></div>' +
      '<p class="note">' + esc(t('fngh.note')) + '</p>';
    HC.$('fng-period').addEventListener('click', function (e) {
      var b = e.target.closest('[data-fp]');
      if (!b) return;
      period = b.dataset.fp;
      try { localStorage.setItem('hc-fngp', period); } catch (er) { /* modo privado */ }
      HC.$('fng-period').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      HC.haptic('select');
      cursor = null;
      render();
    });
    var box = HC.$('fng-chart');
    function pick(e) {
      var pts = slice(), svg = box.querySelector('svg');
      if (!pts.length || !svg) return;
      var r = svg.getBoundingClientRect(), g = geom(r.width, pts.length);
      var x = e.clientX - r.left;
      cursor = Math.max(0, Math.min(pts.length - 1, Math.round((x - g.l) / g.step)));
      kbd = false;
      drawCursor();
    }
    box.addEventListener('pointerdown', pick);
    box.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' || e.buttons) pick(e); });
    box.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') { cursor = null; drawCursor(); } });
    box.addEventListener('keydown', function (e) {
      var pts = slice();
      if (!pts.length) return;
      var d = { ArrowLeft: -1, ArrowRight: 1, PageUp: -30, PageDown: 30 }[e.key];
      if (e.key === 'Home') cursor = 0;
      else if (e.key === 'End') cursor = pts.length - 1;
      else if (d) cursor = Math.max(0, Math.min(pts.length - 1, (cursor == null ? pts.length - 1 : cursor) + d));
      else return;
      e.preventDefault();
      kbd = true;
      drawCursor();
    });
  }
  // Márgenes y paso horizontal del gráfico
  function geom(W, n) {
    var l = 30, r = 10, top = 10, bottom = 24, H = 240;
    return { W: W, H: H, l: l, r: r, top: top, bottom: bottom, step: n > 1 ? (W - l - r) / (n - 1) : 0,
      y: function (v) { return top + (100 - v) / 100 * (H - top - bottom); } };
  }
  function render() {
    var box = HC.$('fng-chart'), pts = slice();
    renderTop(); renderStats(pts); renderZones(pts);
    document.querySelectorAll('.fng-legend i[data-z]').forEach(function (i) { i.style.background = zColor(+i.dataset.z); });
    var W = box.clientWidth;
    if (!pts.length || !W) { box.innerHTML = ''; return; }
    var g = geom(W, pts.length), muted = HC.cssVar('--muted'), line = HC.cssVar('--line');
    var light = HC.scheme() === 'light';
    var s = '<svg width="' + W + '" height="' + g.H + '" viewBox="0 0 ' + W + ' ' + g.H + '" aria-hidden="true">';
    // Zonas de fondo
    var lo = 0;
    ZONES.forEach(function (z, i) {
      var y1 = g.y(z.max), y2 = g.y(lo);
      s += '<rect x="' + g.l + '" y="' + y1.toFixed(1) + '" width="' + (W - g.l - g.r) + '" height="' + (y2 - y1).toFixed(1) + '" fill="' + zColor(i) + '" fill-opacity="' + (light ? 0.13 : 0.12) + '"/>';
      lo = z.max;
    });
    [0, 25, 50, 75, 100].forEach(function (v) {
      var y = g.y(v).toFixed(1);
      s += '<line x1="' + g.l + '" x2="' + (W - g.r) + '" y1="' + y + '" y2="' + y + '" stroke="' + line + '" stroke-dasharray="2 3"/>' +
        '<text x="' + (g.l - 6) + '" y="' + y + '" fill="' + muted + '" font-size="11" text-anchor="end" dominant-baseline="middle">' + v + '</text>';
    });
    // Eje X: inicio de cada mes (1 año) o días 1 y 15 (90 días), sin solaparse
    var lastX = -1e9;
    pts.forEach(function (p, i) {
      var d = new Date(p[0] * 1000), day = d.getUTCDate();
      var mark = period === '1y' ? day === 1 : (day === 1 || day === 15);
      if (!mark) return;
      var x = g.l + i * g.step;
      s += '<line x1="' + x.toFixed(1) + '" x2="' + x.toFixed(1) + '" y1="' + g.top + '" y2="' + (g.H - g.bottom) + '" stroke="' + line + '" stroke-opacity="0.6"/>';
      if (x - lastX < 44 || x > W - 20) return;
      lastX = x;
      var lbl = period === '1y' ? new Intl.DateTimeFormat(HC.LANG === 'en' ? 'en-GB' : 'es-ES', { month: 'short', timeZone: 'UTC' }).format(d) : fmtDay(p[0]);
      s += '<text x="' + x.toFixed(1) + '" y="' + (g.H - 7) + '" fill="' + muted + '" font-size="11" text-anchor="middle">' + esc(lbl.replace('.', '')) + '</text>';
    });
    // Línea coloreada por zona (degradado vertical con cortes en los límites)
    var stops = '';
    for (var i = ZONES.length - 1; i >= 0; i--) {
      var hi = ZONES[i].max, low = i ? ZONES[i - 1].max : 0;
      var o1 = ((100 - hi) / 100 * 100).toFixed(2), o2 = ((100 - low) / 100 * 100).toFixed(2);
      stops += '<stop offset="' + o1 + '%" stop-color="' + zColor(i) + '"/><stop offset="' + o2 + '%" stop-color="' + zColor(i) + '"/>';
    }
    s += '<defs><linearGradient id="fng-grad" gradientUnits="userSpaceOnUse" x1="0" y1="' + g.y(100) + '" x2="0" y2="' + g.y(0) + '">' + stops + '</linearGradient></defs>';
    var d = pts.map(function (p, k) { return (k ? 'L' : 'M') + (g.l + k * g.step).toFixed(1) + ' ' + g.y(p[1]).toFixed(1); }).join('');
    s += '<path d="' + d + '" fill="none" stroke="url(#fng-grad)" stroke-width="2" stroke-linejoin="round"/>';
    var lp = pts[pts.length - 1], lx = g.l + (pts.length - 1) * g.step;
    s += '<circle cx="' + lx.toFixed(1) + '" cy="' + g.y(lp[1]).toFixed(1) + '" r="4" fill="' + zColor(zoneIdx(lp[1])) + '" stroke="' + HC.cssVar('--bg') + '" stroke-width="1.5"/>';
    s += '<g id="fng-cur" style="display:none"><line y1="' + g.top + '" y2="' + (g.H - g.bottom) + '" stroke="' + HC.cssVar('--text') + '" stroke-opacity="0.6"/>' +
      '<circle r="5" stroke="' + HC.cssVar('--text') + '" stroke-width="1.5"/></g>';
    s += '</svg>';
    box.innerHTML = s;
    box.setAttribute('role', 'img');
    box.setAttribute('aria-label', t('fngh.chart', { n: pts.length, a: fmtDay(pts[0][0], true), b: fmtDay(lp[0], true) }));
    if (cursor != null && cursor >= pts.length) cursor = null;
    drawCursor();
  }
  function drawCursor() {
    var pts = slice(), box = HC.$('fng-chart'), g0 = box.querySelector('#fng-cur'), read = HC.$('fng-read');
    if (!pts.length) { read.textContent = ''; return; }
    var i = cursor == null ? pts.length - 1 : cursor, p = pts[i], z = zoneIdx(p[1]);
    read.setAttribute('aria-live', kbd ? 'polite' : 'off');
    read.innerHTML = '<b>' + esc(fmtDay(p[0], true)) + '</b> · <span class="fng-val" style="color:' + zColor(z) + '">' + HC.fmtNum(p[1], 0) + '</span> · ' + esc(zLabel(z));
    if (!g0) return;
    if (cursor == null) { g0.style.display = 'none'; return; }
    var svg = box.querySelector('svg'), g = geom(+svg.getAttribute('width'), pts.length);
    var x = (g.l + i * g.step).toFixed(1);
    g0.style.display = '';
    var ln = g0.querySelector('line'), c = g0.querySelector('circle');
    ln.setAttribute('x1', x); ln.setAttribute('x2', x);
    c.setAttribute('cx', x); c.setAttribute('cy', g.y(p[1]).toFixed(1)); c.setAttribute('fill', zColor(z));
  }
  function renderTop() {
    var el = HC.$('fng-top');
    if (!data) { el.innerHTML = ''; return; }
    var v = data.v, now = v[v.length - 1], z = zoneIdx(now[1]);
    var yest = v.length > 1 ? v[v.length - 2][1] : null;
    var ch = ok(yest) ? now[1] - yest : null;
    el.innerHTML = '<div class="big"><span style="color:' + zColor(z) + '">' + HC.fmtNum(now[1], 0) + '</span> <span class="fng-lbl">' + esc(zLabel(z)) + '</span></div>' +
      '<div class="gauge" role="img" aria-label="' + esc(HC.fmtNum(now[1], 0) + '/100') + '"><i style="left:' + now[1] + '%"></i></div>' +
      (ok(ch) ? '<div class="fng-sub">' + esc(t('yesterday')) + ': ' + HC.fmtNum(yest, 0) + ' (' + (ch > 0 ? '+' : ch < 0 ? '−' : '') + HC.fmtNum(Math.abs(ch), 0) + ')</div>' : '');
  }
  function avg(arr) { return arr.length ? arr.reduce(function (a, x) { return a + x[1]; }, 0) / arr.length : null; }
  function renderStats(pts) {
    var el = HC.$('fng-stats');
    if (!data || !pts.length) { el.innerHTML = ''; return; }
    var v = data.v, last30 = v.slice(-30), mx = pts[0], mn = pts[0];
    pts.forEach(function (p) { if (p[1] > mx[1]) mx = p; if (p[1] < mn[1]) mn = p; });
    var plbl = period === '1y' ? t('1y') : '90d';
    var lastSec = v[v.length - 1][0], yearAgo = null;
    for (var i = v.length - 1; i >= 0; i--) { if (v[i][0] <= lastSec - 365 * 86400) { yearAgo = v[i]; break; } }
    function val(p) { var z = zoneIdx(p[1]); return HC.fmtNum(p[1], 0) + ' · ' + esc(zLabel(z)); }
    el.innerHTML =
      '<dt>' + esc(t('fngh.avg30')) + '</dt><dd>' + HC.fmtNum(avg(last30), 0) + '</dd>' +
      '<dt>' + esc(t('fngh.avgP')) + ' (' + esc(plbl) + ')</dt><dd>' + HC.fmtNum(avg(pts), 0) + '</dd>' +
      '<dt>' + esc(t('fngh.max')) + ' (' + esc(plbl) + ')</dt><dd>' + val(mx) + '<small>' + esc(fmtDay(mx[0], true)) + '</small></dd>' +
      '<dt>' + esc(t('fngh.min')) + ' (' + esc(plbl) + ')</dt><dd>' + val(mn) + '<small>' + esc(fmtDay(mn[0], true)) + '</small></dd>' +
      (yearAgo ? '<dt>' + esc(t('fngh.ago')) + '</dt><dd>' + val(yearAgo) + '</dd>' : '');
  }
  function renderZones(pts) {
    var el = HC.$('fng-zones');
    if (!pts.length) { el.innerHTML = ''; return; }
    var cnt = ZONES.map(function () { return 0; });
    pts.forEach(function (p) { cnt[zoneIdx(p[1])]++; });
    el.innerHTML = '<div class="bar fng-bar" aria-hidden="true">' + cnt.map(function (c, i) {
      return c ? '<span style="width:' + (c / pts.length * 100).toFixed(2) + '%;background:' + zColor(i) + '"></span>' : '';
    }).join('') + '</div>' +
      '<dl class="kv">' + cnt.map(function (c, i) {
        return '<dt><i class="fng-dot" style="background:' + zColor(i) + '"></i>' + esc(zLabel(i)) + '</dt><dd>' +
          esc(t('fngh.days', { n: c })) + ' <small class="fng-pct">' + (c && c / pts.length < 0.01 ? HC.fmtPct(c / pts.length * 100, 1) : HC.fmtPct(c / pts.length * 100, 0)) + '</small></dd>';
      }).join('') + '</dl>';
  }
  function show(force) {
    build();
    var my = ++req, st = HC.$('fng-status');
    if (!data) st.textContent = t('loading');
    return load(force).then(function (r) {
      if (my !== req) return;
      data = r;
      st.textContent = r.stale ? t('stale', { a: HC.fmtAge(Date.now() - r.t) }) : '';
      render();
    }, function () {
      if (my !== req) return;
      if (!data) HC.showStatus(st, t('fngh.err'), function () { show(true); });
    });
  }

  HC.registerView('fng', {
    home: 'summary',
    onShow: function () { show(false); },
    refresh: function () { return show(true); }
  });
  var rz;
  function relayout() { clearTimeout(rz); rz = setTimeout(function () { if (built && data && HC.currentView() === 'fng') render(); }, 150); }
  window.addEventListener('resize', relayout);
  if (HC.onTheme) HC.onTheme(function () { if (built && data) render(); });
})();
