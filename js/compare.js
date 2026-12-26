/* Comparador: 2–5 monedas en base 100 (7d con velas de 4 h; 30d, 90d y 1a con velas diarias).
 * Una petición de velas por moneda al abrir o cambiar la selección (cache 5 min) y, con la vista abierta, cada minuto
 * (sin mover el zoom). */
(function () {
  'use strict';
  var HC = window.HC, I = window.HCInd;
  if (!HC || !I) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok;

  HC.addStr({
    es: {
      'cmp.title': 'Comparador', 'cmp.desc': 'Rendimiento de 2 a 5 monedas en base 100', 'cmp.add': 'Añadir moneda',
      'cmp.addPh': 'Añadir (sol, cardano…)', 'cmp.remove': 'Quitar {s}', 'cmp.max': 'Máximo 5 monedas.', 'cmp.min': 'Elige al menos 2 monedas.',
      'cmp.addSym': 'Añadir {s}', 'cmp.noData': 'Sin datos de {s}.', 'cmp.since': '{s}: datos desde {d}.', 'cmp.drop': 'caída máx. {v}',
      'cmp.note': 'Base 100 = precio de cierre al inicio del periodo. Velas del par USDT; 7d en velas de 4 h.',
      'cmp.err': 'No se pudo cargar la comparación.', 'cmp.selected': 'Monedas elegidas', 'cmp.results': 'Resultados',
      'cmp.legend': 'De mejor a peor en el periodo', 'cmp.stale': 'Parte de los datos es de la última copia guardada.', 'cmp.with': 'Comparar', 'cmp.at': 'A {d}', 'cmp.diff': 'Mejor − peor: {v} puntos.',
      '1y': '1a'
    },
    en: {
      'cmp.title': 'Compare', 'cmp.desc': 'Performance of 2 to 5 coins, rebased to 100', 'cmp.add': 'Add coin',
      'cmp.addPh': 'Add (sol, cardano…)', 'cmp.remove': 'Remove {s}', 'cmp.max': 'Up to 5 coins.', 'cmp.min': 'Pick at least 2 coins.',
      'cmp.addSym': 'Add {s}', 'cmp.noData': 'No data for {s}.', 'cmp.since': '{s}: data since {d}.', 'cmp.drop': 'max drop {v}',
      'cmp.note': 'Base 100 = closing price at the start of the period. USDT pair candles; 7d uses 4h candles.',
      'cmp.err': 'Could not load the comparison.', 'cmp.selected': 'Selected coins', 'cmp.results': 'Results',
      'cmp.legend': 'Best to worst over the period', 'cmp.stale': 'Some data comes from the last saved copy.', 'cmp.with': 'Compare', 'cmp.at': 'At {d}', 'cmp.diff': 'Best − worst: {v} points.',
      '1y': '1y'
    }
  });

  var PERIODS = { '7d': { tf: '4h', n: 43 }, '30d': { tf: '1d', n: 31 }, '90d': { tf: '1d', n: 91 }, '1y': { tf: '1d', n: 366 } };
  var COLORS = ['#f59e0b', '#3b82f6', '#a855f7', '#06b6d4', '#ec4899'];
  var MAX = 5, MIN = 2, KEY = 'hc-cmp';
  var SYM_RE = /^[A-Z0-9]{1,15}$/;
  var st = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (o && Array.isArray(o.syms) && PERIODS[o.period]) {
        var syms = o.syms.filter(function (s) { return typeof s === 'string' && SYM_RE.test(s); }).slice(0, MAX);
        if (syms.length >= MIN) return { syms: syms, period: o.period };
      }
    } catch (e) { /* ignorar */ }
    return { syms: ['BTC', 'ETH', 'SOL'], period: '30d' };
  })();
  var built = false, chart = null, lines = [], req = 0, result = null;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* modo privado */ } }
  function colorOf(sym) { return COLORS[st.syms.indexOf(sym) % COLORS.length]; }

  // ---------- UI ----------
  function build() {
    if (built) return;
    built = true;
    var periods = ['7d', '30d', '90d', '1y'].map(function (p) {
      return '<button type="button" role="radio" data-cp="' + p + '" aria-checked="' + (p === st.period) + '">' + esc(p === '1y' ? t('1y') : p) + '</button>';
    }).join('');
    HC.$('compare-body').innerHTML =
      '<ul class="cmp-sel" id="cmp-sel" aria-label="' + esc(t('cmp.selected')) + '"></ul>' +
      '<div class="cmp-add"><label class="search"><span class="sr-only">' + esc(t('cmp.add')) + '</span>' +
      '<input id="cmp-q" type="search" autocomplete="off" spellcheck="false" placeholder="' + esc(t('cmp.addPh')) + '" aria-controls="cmp-res"></label>' +
      '<ul class="cmp-res" id="cmp-res" aria-label="' + esc(t('cmp.results')) + '" hidden></ul><div class="cmp-hint" id="cmp-hint" aria-live="polite"></div></div>' +
      '<div class="chart-bar"><div class="seg" id="cmp-period" role="radiogroup" aria-label="' + esc(t('period')) + '">' + periods + '</div></div>' +
      '<div class="chart-wrap"><div id="cmp-chart" class="chart cmp-chart"></div></div>' +
      '<div class="cmp-at" id="cmp-at" aria-live="off"></div>' +
      '<ol class="cmp-legend" id="cmp-legend" aria-label="' + esc(t('cmp.legend')) + '"></ol>' +
      '<div id="cmp-status" class="status"></div>' +
      '<p class="note">' + esc(t('cmp.note')) + '</p>';
    var q = HC.$('cmp-q');
    q.addEventListener('input', renderResults);
    q.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); var b = HC.$('cmp-res').querySelector('button'); if (b) addSym(b.dataset.add); }
      if (e.key === 'Escape') { q.value = ''; renderResults(); e.stopPropagation(); }
    });
    HC.$('cmp-res').addEventListener('click', function (e) { var b = e.target.closest('[data-add]'); if (b) addSym(b.dataset.add); });
    HC.$('cmp-sel').addEventListener('click', function (e) { var b = e.target.closest('[data-del]'); if (b && !b.disabled) delSym(b.dataset.del); });
    HC.$('cmp-period').addEventListener('click', function (e) {
      var b = e.target.closest('[data-cp]'); if (!b) return;
      st.period = b.dataset.cp; save();
      HC.$('cmp-period').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      HC.haptic('select');
      load(false);
    });
  }
  function renderSel() {
    var canDel = st.syms.length > MIN;
    HC.$('cmp-sel').innerHTML = st.syms.map(function (s) {
      return '<li><i aria-hidden="true" style="background:' + colorOf(s) + '"></i><b>' + esc(s) + '</b>' +
        '<button type="button" data-del="' + esc(s) + '" aria-label="' + esc(t('cmp.remove', { s: s })) + '"' + (canDel ? '' : ' disabled') + '>✕</button></li>';
    }).join('');
    var full = st.syms.length >= MAX;
    var q = HC.$('cmp-q');
    q.disabled = full;
    HC.$('cmp-hint').textContent = full ? t('cmp.max') : '';
    if (full) { q.value = ''; renderResults(); }
  }
  function renderResults() {
    var box = HC.$('cmp-res'), q = HC.$('cmp-q').value.trim().toLowerCase();
    if (!q) { box.hidden = true; box.innerHTML = ''; return; }
    var mk = HC.markets(), seen = {}, out = [];
    (mk ? mk.v.coins : []).forEach(function (c) {
      if (seen[c.sym] || HC.NO_CHART[c.sym] || st.syms.indexOf(c.sym) >= 0) return;
      if (c.sym.toLowerCase().indexOf(q) >= 0 || (c.name || '').toLowerCase().indexOf(q) >= 0 || (c.id || '').indexOf(q) >= 0) {
        seen[c.sym] = 1; out.push(c);
      }
    });
    out = out.slice(0, 8);
    var exact = q.toUpperCase().replace(/[^A-Z0-9]/g, '');
    var html = out.map(function (c) {
      return '<li><button type="button" data-add="' + esc(c.sym) + '"><b>' + esc(c.sym) + '</b> <span>' + esc(c.name || '') + '</span></button></li>';
    }).join('');
    // Fuera del top 50: se puede probar el símbolo tal cual (si no tiene par, sale el aviso «Sin datos»)
    if (SYM_RE.test(exact) && !seen[exact] && st.syms.indexOf(exact) < 0 && !HC.NO_CHART[exact]) {
      html += '<li><button type="button" data-add="' + esc(exact) + '">' + esc(t('cmp.addSym', { s: exact })) + '</button></li>';
    }
    box.innerHTML = html;
    box.hidden = !html;
  }
  function addSym(s) {
    if (!SYM_RE.test(s) || st.syms.indexOf(s) >= 0 || st.syms.length >= MAX) return;
    st.syms.push(s); save();
    HC.$('cmp-q').value = ''; renderResults();
    renderSel(); HC.haptic('light');
    load(false);
  }
  function delSym(s) {
    var i = st.syms.indexOf(s);
    if (i < 0 || st.syms.length <= MIN) return;
    st.syms.splice(i, 1); save();
    renderSel(); HC.haptic('light');
    load(false);
    var first = HC.$('cmp-sel').querySelector('button:not([disabled])') || HC.$('cmp-q');
    if (first) first.focus();
  }

  // ---------- gráfico ----------
  function ensureChart() {
    if (chart) return true;
    var L = window.LightweightCharts;
    if (!L) return false;
    chart = L.createChart(HC.$('cmp-chart'), {
      autoSize: true,
      localization: { locale: HC.LANG === 'en' ? 'en-GB' : 'es-ES', priceFormatter: function (p) { return HC.fmtNum(p, 1); } },
      crosshair: { mode: L.CrosshairMode.Magnet },
      timeScale: { timeVisible: true, secondsVisible: false, fixLeftEdge: true, fixRightEdge: true },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }
    });
    chart.subscribeCrosshairMove(function (param) { renderLegend(param && param.time != null ? param.time : null); });
    style();
    return true;
  }
  function style() {
    if (!chart) return;
    var text = HC.cssVar('--muted'), line = HC.cssVar('--line'), bg = HC.cssVar('--bg');
    chart.applyOptions({
      layout: { background: { type: 'solid', color: bg }, textColor: text, attributionLogo: true }, // obligatorio (Apache-2.0 + NOTICE de TradingView): no quitar
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: { borderColor: line },
      timeScale: { borderColor: line, timeVisible: st.period === '7d' }
    });
  }
  function clearLines() { lines.forEach(function (s) { try { chart.removeSeries(s); } catch (e) { /* ignorar */ } }); lines = []; }

  function fetchOne(sym, period, ttl) {
    var p = PERIODS[period];
    return HC.cached('cmp:' + sym + ':' + period, ttl || 300000, function () {
      return HC.klines(sym, p.tf, p.n).then(function (rows) {
        if (!Array.isArray(rows) || rows.length < 2) throw new Error('vacío');
        return rows.map(function (k) { return [Math.floor(k[0] / 1000), +k[4]]; });
      });
    }, false).then(function (r) { return { sym: sym, rows: r.v, stale: r.stale, t: r.t }; }, function (e) { return { sym: sym, err: e }; });
  }

  // silent: refresco automático (misma selección: se actualizan las líneas sin mover el zoom)
  function load(force, silent) {
    build();
    renderSel();
    var status = HC.$('cmp-status');
    if (!ensureChart()) { HC.showStatus(status, t('cmp.err'), function () { load(true); }); return Promise.resolve(); }
    style();
    if (st.syms.length < MIN) { status.textContent = t('cmp.min'); return Promise.resolve(); }
    var my = ++req, period = st.period, syms = st.syms.slice();
    if (!silent || !result) status.textContent = t('loading');
    if (force) syms.forEach(function (s) { try { localStorage.removeItem('hc:cmp:' + s + ':' + period); } catch (e) { /* ignorar */ } });
    return Promise.all(syms.map(function (s) { return fetchOne(s, period, silent ? 55000 : 0); })).then(function (res) {
      if (my !== req) return;
      var local = period === '7d'; // 7d en hora local (velas de 4 h); el resto, días UTC
      var notes = [], items = [];
      res.forEach(function (r) {
        if (r.err || !r.rows || r.rows.length < 2) { notes.push(t('cmp.noData', { s: r.sym })); return; }
        var base = r.rows[0][1];
        if (!(base > 0)) { notes.push(t('cmp.noData', { s: r.sym })); return; }
        var pts = r.rows.map(function (x) { return { time: local ? HC.tz(x[0]) : x[0], value: x[1] / base * 100 }; });
        var closes = r.rows.map(function (x) { return x[1]; });
        if (r.rows.length < PERIODS[period].n - 1) notes.push(t('cmp.since', { s: r.sym, d: dateLbl(pts[0].time, period) }));
        items.push({ sym: r.sym, color: colorOf(r.sym), pts: pts, ch: pts[pts.length - 1].value - 100, dd: I.maxDrawdown(closes), stale: r.stale, t: r.t });
      });
      var same = silent && result && result.period === period && result.items.length === items.length &&
        items.every(function (it) { return result.items.some(function (o) { return o.sym === it.sym && o.series; }); });
      if (same) {
        items.forEach(function (it) {
          var old = result.items.filter(function (o) { return o.sym === it.sym; })[0];
          old.series.setData(it.pts);
          it.series = old.series;
        });
        result = { items: items.slice().sort(function (a, b) { return b.ch - a.ch; }), period: period };
        renderLegend(null);
        HC.stamp('compare', Math.min.apply(null, items.map(function (x) { return x.t; })));
        if (items.some(function (x) { return x.stale; })) notes.push(t('cmp.stale'));
        status.textContent = notes.join(' ');
        return;
      }
      clearLines();
      var L = window.LightweightCharts;
      items.forEach(function (it, k) {
        var s = chart.addSeries(L.LineSeries, { color: it.color, lineWidth: 2, priceLineVisible: false, lastValueVisible: true, title: it.sym });
        s.setData(it.pts);
        if (k === 0) s.createPriceLine({ price: 100, color: HC.cssVar('--muted'), lineWidth: 1, lineStyle: L.LineStyle.Dashed, axisLabelVisible: false, title: '' });
        it.series = s;
        lines.push(s);
      });
      chart.timeScale().fitContent();
      result = { items: items.slice().sort(function (a, b) { return b.ch - a.ch; }), period: period };
      renderLegend(null);
      if (items.length) HC.stamp('compare', Math.min.apply(null, items.map(function (x) { return x.t; })));
      if (!items.length) { HC.showStatus(status, t('cmp.err'), function () { load(true); }); return; }
      if (items.some(function (x) { return x.stale; })) notes.push(t('cmp.stale'));
      status.textContent = notes.join(' ');
    });
  }
  function dateLbl(sec, period) {
    var d = new Date((period === '7d' ? HC.untz(sec) : sec) * 1000);
    var o = period === '7d' ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } : { day: 'numeric', month: 'short', year: 'numeric' };
    if (period !== '7d') o.timeZone = 'UTC';
    return new Intl.DateTimeFormat(HC.LANG === 'en' ? 'en-GB' : 'es-ES', o).format(d);
  }
  // Las velas de todas las monedas abren a la misma hora: basta el valor exacto de ese instante
  function valueAt(it, time) {
    if (!it.byTime) { it.byTime = {}; it.pts.forEach(function (p) { it.byTime[p.time] = p.value; }); }
    var v = it.byTime[time];
    return v == null ? null : v;
  }
  function renderLegend(time) {
    var el = HC.$('cmp-legend'), at = HC.$('cmp-at');
    if (!el) return;
    if (!result || !result.items.length) { el.innerHTML = ''; at.textContent = ''; return; }
    var rows = result.items.map(function (it) {
      var v = time == null ? it.ch : (function () { var x = valueAt(it, time); return ok(x) ? x - 100 : null; })();
      return { it: it, v: v };
    });
    if (time != null) rows.sort(function (a, b) { return (ok(b.v) ? b.v : -1e9) - (ok(a.v) ? a.v : -1e9); });
    el.innerHTML = rows.map(function (r, i) {
      return '<li><span class="cmp-rank">' + (i + 1) + '</span><i aria-hidden="true" style="background:' + r.it.color + '"></i>' +
        '<b class="cmp-sym">' + esc(r.it.sym) + '</b><span class="num ' + HC.cls(r.v) + '">' + HC.fmtPct(r.v, 2, true) + '</span>' +
        '<small>' + esc(t('cmp.drop', { v: HC.fmtPct(r.it.dd, 1, true) })) + '</small></li>';
    }).join('');
    var items = result.items;
    at.textContent = time != null ? t('cmp.at', { d: dateLbl(time, result.period) })
      : items.length > 1 ? t('cmp.diff', { v: HC.fmtNum(items[0].ch - items[items.length - 1].ch, 1) }) : '';
  }

  // ---------- vista ----------
  HC.registerView('compare', {
    tab: 'more',
    route: function (o) {
      if (o && o.sym && SYM_RE.test(o.sym) && !HC.NO_CHART[o.sym]) {
        st.syms = o.sym === 'BTC' ? ['BTC', 'ETH'] : [o.sym, 'BTC'];
        save();
      }
      HC.showView('compare');
    },
    onShow: function () { load(false); },
    refresh: function () { return built ? load(true) : Promise.resolve(); }
  });
  HC.onMarkets(function () { if (built && HC.$('cmp-q').value) renderResults(); });
  HC.schedule('compare', function () { return built ? load(false, true) : Promise.resolve(); }, 60000, { views: ['compare'] });
  // Ficha de moneda: «Comparar» abre esa moneda frente a BTC
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-compare]');
    if (!b) return;
    var s = b.dataset.compare;
    if (!SYM_RE.test(s)) return;
    st.syms = s === 'BTC' ? ['BTC', 'ETH'] : [s, 'BTC'];
    save();
    HC.showView('compare', { push: true });
  });
  if (HC.onTheme) HC.onTheme(function () { style(); if (result) load(false); });
})();
