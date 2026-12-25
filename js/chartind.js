/* Indicadores del gráfico de velas: SMA 50, SMA 200, EMA 21, Bollinger (20, 2) sobre el precio y paneles
 * RSI 14 y MACD (12, 26, 9) debajo (panes de lightweight-charts 5: mismo eje de tiempo y zoom).
 * Cálculo local (js/indicators.js) sobre las velas cargadas; los chips activos se guardan en localStorage. */
(function () {
  'use strict';
  var HC = window.HC, I = window.HCInd;
  if (!HC || !I) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok;

  HC.addStr({
    es: { 'ind.group': 'Indicadores', 'ind.signal': 'Señal', 'ind.hist': 'Hist.' },
    en: { 'ind.group': 'Indicators', 'ind.signal': 'Signal', 'ind.hist': 'Hist.' }
  });

  // warm = velas previas necesarias; pane = va en un panel propio
  var DEFS = [
    { id: 'sma50', label: 'SMA 50', color: '#f59e0b', warm: 50 },
    { id: 'sma200', label: 'SMA 200', color: '#a855f7', warm: 200 },
    { id: 'ema21', label: 'EMA 21', color: '#06b6d4', warm: 63 },
    { id: 'bb', label: 'Bollinger', color: '#5b8def', warm: 20 },
    { id: 'rsi', label: 'RSI 14', color: '#a78bfa', warm: 100, pane: true },
    { id: 'macd', label: 'MACD', color: '#3b82f6', warm: 120, pane: true }
  ];
  var SIG_COLOR = '#f97316';
  var KEY = 'hc-ind';
  var on = (function () {
    try {
      var a = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(a) ? a.filter(function (x) { return DEFS.some(function (d) { return d.id === x; }); }) : [];
    } catch (e) { return []; }
  })();
  var series = {};   // id → { list: [series…], keys: [nombre de la serie en el cálculo] }
  var calc = null;   // último cálculo { time: [...], sma50: [...], … }
  var lastTimes = {}; // serie → último time pintado (para update en vivo)

  function def(id) { return DEFS.filter(function (d) { return d.id === id; })[0]; }
  function isOn(id) { return on.indexOf(id) >= 0; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(on)); } catch (e) { /* modo privado */ } }

  // ---------- UI ----------
  function buildUi() {
    var bar = document.querySelector('#view-chart .chart-bar');
    if (!bar || HC.$('ind-chips')) return;
    var g = document.createElement('div');
    g.className = 'ind-chips'; g.id = 'ind-chips'; g.setAttribute('role', 'group'); g.setAttribute('aria-label', t('ind.group'));
    g.innerHTML = DEFS.map(function (d) {
      return '<button type="button" class="ind-chip" data-ind="' + d.id + '" aria-pressed="' + isOn(d.id) + '">' +
        '<i aria-hidden="true" style="background:' + d.color + '"></i>' + esc(d.label) + '</button>';
    }).join('');
    bar.parentNode.insertBefore(g, bar.nextSibling);
    var leg = document.createElement('div');
    leg.className = 'ind-legend'; leg.id = 'ind-legend';
    var main = HC.$('chart-legend');
    main.parentNode.insertBefore(leg, main.nextSibling);
    g.addEventListener('click', function (e) {
      var b = e.target.closest('[data-ind]');
      if (!b) return;
      toggle(b.dataset.ind);
      b.setAttribute('aria-pressed', isOn(b.dataset.ind) ? 'true' : 'false');
      HC.haptic('light');
    });
  }

  function toggle(id) {
    var i = on.indexOf(id);
    if (i >= 0) { on.splice(i, 1); removeInd(id); }
    else { on.push(id); addInd(id); HC.ensureWarmup(warmup()); }
    save();
    sizeChart();
    legend(null);
  }

  // ---------- series ----------
  function api() { return HC.chartApi(); }
  function lineOpts(color, extra) {
    var o = { color: color, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false };
    if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
    return o;
  }
  function addInd(id) {
    var a = api();
    if (!a || series[id]) return;
    var L = a.LWC, ch = a.chart, d = def(id), list = [], keys = [];
    var paneIdx = d.pane ? ch.panes().length : 0;
    if (id === 'sma50' || id === 'sma200' || id === 'ema21') {
      list.push(ch.addSeries(L.LineSeries, lineOpts(d.color))); keys.push(id);
    } else if (id === 'bb') {
      list.push(ch.addSeries(L.LineSeries, lineOpts(d.color, { lineWidth: 1 }))); keys.push('bbUp');
      list.push(ch.addSeries(L.LineSeries, lineOpts(d.color, { lineWidth: 1, lineStyle: L.LineStyle.Dashed }))); keys.push('bbMid');
      list.push(ch.addSeries(L.LineSeries, lineOpts(d.color, { lineWidth: 1 }))); keys.push('bbLo');
    } else if (id === 'rsi') {
      var r = ch.addSeries(L.LineSeries, lineOpts(d.color, {
        lastValueVisible: true, autoscaleInfoProvider: function () { return { priceRange: { minValue: 0, maxValue: 100 } }; }
      }), paneIdx);
      var lines = [70, 30].map(function (lv) {
        return r.createPriceLine({ price: lv, color: HC.cssVar('--muted'), lineWidth: 1, lineStyle: L.LineStyle.Dashed, axisLabelVisible: false, title: String(lv) });
      });
      list.push(r); keys.push('rsi');
      series[id] = { list: list, keys: keys, lines: lines };
      paint(id);
      return;
    } else if (id === 'macd') {
      list.push(ch.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, paneIdx)); keys.push('hist');
      list.push(ch.addSeries(L.LineSeries, lineOpts(d.color, { lineWidth: 1.5 }), paneIdx)); keys.push('macd');
      list.push(ch.addSeries(L.LineSeries, lineOpts(SIG_COLOR, { lineWidth: 1.5 }), paneIdx)); keys.push('signal');
    }
    series[id] = { list: list, keys: keys };
    paint(id);
  }
  function removeInd(id) {
    var a = api(), s = series[id];
    if (!s) return;
    delete series[id];
    if (!a) return;
    s.list.forEach(function (x) { delete lastTimes[sid(x)]; try { a.chart.removeSeries(x); } catch (e) { /* ya quitada */ } });
    // Paneles que quedan vacíos (nunca el principal)
    var panes = a.chart.panes();
    for (var i = panes.length - 1; i >= 1; i--) {
      if (!panes[i].getSeries().length) { try { a.chart.removePane(i); } catch (e) { /* ignorar */ } }
    }
  }
  var ids = typeof WeakMap === 'function' ? new WeakMap() : null, seq = 0;
  function sid(x) { if (!ids) return 'x'; if (!ids.has(x)) ids.set(x, ++seq); return ids.get(x); }

  // Alto del gráfico: +130 px por panel (RSI, MACD); el principal pesa el triple
  function sizeChart() {
    var a = api(), el = HC.$('chart');
    var n = (isOn('rsi') ? 1 : 0) + (isOn('macd') ? 1 : 0);
    el.style.height = n ? 'calc(min(62vh, 520px) + ' + (n * 130) + 'px)' : '';
    if (!a) return;
    var panes = a.chart.panes();
    panes.forEach(function (p, i) { try { p.setStretchFactor(i === 0 ? 3 : 1); } catch (e) { /* ignorar */ } });
  }

  // ---------- cálculo y pintado ----------
  function compute(bars) {
    var c = bars.map(function (b) { return b.close; });
    calc = I.suite(c);
    calc.time = bars.map(function (b) { return b.time; });
  }
  // En vivo: si solo cambió la vela en curso, se recalcula ese índice (O(periodo)); vela nueva = cálculo completo
  function computeLive(bars) {
    var n = bars.length;
    if (!calc || calc.time.length !== n || calc.time[n - 1] !== bars[n - 1].time) { compute(bars); return; }
    var c = bars.map(function (b) { return b.close; });
    I.suiteLast(calc, c);
  }
  function point(key, i) {
    var v = calc[key][i];
    if (v == null) return null;
    var p = { time: calc.time[i], value: v };
    if (key === 'hist') p.color = (v >= 0 ? HC.cssVar('--up') : HC.cssVar('--down')) + '99';
    return p;
  }
  function paint(id) {
    var s = series[id];
    if (!s || !calc) return;
    s.list.forEach(function (x, k) {
      var key = s.keys[k], data = [];
      for (var i = 0; i < calc.time.length; i++) { var p = point(key, i); if (p) data.push(p); }
      x.setData(data);
      lastTimes[sid(x)] = data.length ? data[data.length - 1].time : null;
    });
  }
  // En vivo: solo las dos últimas velas (la que se cerró y la nueva), sin repintar todo
  function tail(id) {
    var s = series[id];
    if (!s || !calc) return;
    var n = calc.time.length;
    s.list.forEach(function (x, k) {
      var key = s.keys[k], last = lastTimes[sid(x)];
      for (var i = Math.max(0, n - 2); i < n; i++) {
        var p = point(key, i);
        if (!p || (last != null && p.time < last)) continue;
        try { x.update(p); lastTimes[sid(x)] = p.time; } catch (e) { paint(id); return; }
      }
    });
  }

  // ---------- leyenda ----------
  function fmtV(v) { return ok(v) ? HC.fmtPrice(v) : HC.NA; }
  function valAt(key, time) {
    if (!calc) return null;
    var i = time == null ? calc.time.length - 1 : calc.time.indexOf(time);
    return i >= 0 ? calc[key][i] : null;
  }
  function legend(time) {
    var el = HC.$('ind-legend');
    if (!el) return;
    if (!on.length || !calc || !calc.time.length) { el.innerHTML = ''; return; }
    var parts = [];
    DEFS.forEach(function (d) {
      if (!isOn(d.id)) return;
      var dot = '<i aria-hidden="true" style="background:' + d.color + '"></i>';
      var v;
      if (d.id === 'bb') {
        v = fmtV(valAt('bbUp', time)) + ' / ' + fmtV(valAt('bbMid', time)) + ' / ' + fmtV(valAt('bbLo', time));
        parts.push(dot + 'BB <b>' + v + '</b>');
      } else if (d.id === 'rsi') {
        var r = valAt('rsi', time);
        parts.push(dot + esc(d.label) + ' <b>' + (ok(r) ? HC.fmtNum(r, 1) : HC.NA) + '</b>');
      } else if (d.id === 'macd') {
        var h = valAt('hist', time);
        parts.push(dot + 'MACD <b>' + fmtV(valAt('macd', time)) + '</b> · ' + esc(t('ind.signal')) + ' <b>' + fmtV(valAt('signal', time)) +
          '</b> · ' + esc(t('ind.hist')) + ' <b class="' + (ok(h) ? (h >= 0 ? 'up' : 'down') : '') + '">' + fmtV(h) + '</b>');
      } else {
        parts.push(dot + esc(d.label) + ' <b>' + fmtV(valAt(d.id, time)) + '</b>');
      }
    });
    el.innerHTML = parts.map(function (p) { return '<span>' + p + '</span>'; }).join('');
  }

  function warmup() {
    var w = 0;
    on.forEach(function (id) { w = Math.max(w, def(id).warm); });
    return w;
  }

  HC.setChartPlugin({
    warmup: warmup,
    onData: function (bars) {
      buildUi();
      if (!bars.length) { calc = null; on.forEach(function (id) { if (series[id]) series[id].list.forEach(function (x) { x.setData([]); }); }); legend(null); return; }
      compute(bars);
      on.forEach(function (id) { if (series[id]) paint(id); else addInd(id); });
      sizeChart();
      legend(null);
    },
    onLive: function (bars) {
      if (!bars.length) return;
      computeLive(bars);
      if (!on.length) return;
      on.forEach(tail);
      legend(null);
    },
    onCross: function (param) { legend(param && param.time != null ? param.time : null); },
    onStyle: function () {
      if (series.macd) paint('macd');
      // Las líneas 30/70 usan el color del tema
      if (series.rsi && series.rsi.lines) series.rsi.lines.forEach(function (l) { l.applyOptions({ color: HC.cssVar('--muted') }); });
    }
  });

  // Chips visibles desde el principio (antes de cargar velas)
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', buildUi); else buildUi();
})();
