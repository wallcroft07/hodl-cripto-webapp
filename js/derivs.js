/* Derivados: tabla de los perpetuos USDT de las monedas principales (funding, interés abierto y su variación
 * en 24 h, ratio largos/cortos de cuentas), ordenable, y gráficos de 30 días de cada moneda.
 * Datos de js/data.js (peticiones por moneda en lotes de 5, con fuente alternativa si la principal no responde);
 * con la vista abierta se refrescan cada minuto y la próxima financiación lleva cuenta atrás. */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok;

  HC.addStr({
    es: {
      'drv.title': 'Derivados', 'drv.desc': 'Funding, interés abierto y largos/cortos de las principales',
      'drv.coin': 'Moneda', 'drv.funding': 'Funding', 'drv.oi': 'OI', 'drv.oiCh': 'OI 24h', 'drv.ls': 'L/S',
      'drv.sortBy': 'Ordenar por {c}', 'drv.open': 'Ver gráficos de derivados de {s}', 'drv.caption': 'Derivados de las monedas principales',
      'drv.annual': 'anual.', 'drv.long': 'largos',
      'drv.totOi': 'Interés abierto total', 'drv.wFunding': 'Funding medio (por OI, anual.)', 'drv.posFunding': 'Con funding positivo',
      'drv.note': 'Perpetuos USDT. Funding: tipo del próximo cobro y anualizado según su intervalo. OI: interés abierto en USD y su variación en 24 h. L/S: cuentas en largo entre cuentas en corto. Toca una moneda para ver sus gráficos.',
      'drv.alt': 'Datos alternativos.', 'drv.err': 'No se pudieron cargar los derivados.', 'drv.partial': 'Sin datos de: {s}.',
      'drv.dTitle': '{s} · Derivados', 'drv.res': 'Resolución de OI y L/S', 'drv.last': 'Último funding', 'drv.avg30': 'Funding 30 d (anual.)',
      'drv.chartNote': '30 días. Funding: cada cobro (positivo: los largos pagan a los cortos). OI en USD. L/S: 1 = tantas cuentas en largo como en corto.',
      'drv.dErr': 'No se pudieron cargar los gráficos de {s}.', 'drv.noSeries': 'Sin datos: {s}.', 'drv.candles': 'Gráfico de velas de {s}',
      'drv.legend': 'Valores en el punto elegido', 'drv.next': 'Próximo cobro (BTC)'
    },
    en: {
      'drv.title': 'Derivatives', 'drv.desc': 'Funding, open interest and longs/shorts of the majors',
      'drv.coin': 'Coin', 'drv.funding': 'Funding', 'drv.oi': 'OI', 'drv.oiCh': 'OI 24h', 'drv.ls': 'L/S',
      'drv.sortBy': 'Sort by {c}', 'drv.open': 'Open {s} derivatives charts', 'drv.caption': 'Derivatives of the major coins',
      'drv.annual': 'ann.', 'drv.long': 'long',
      'drv.totOi': 'Total open interest', 'drv.wFunding': 'Average funding (OI-weighted, ann.)', 'drv.posFunding': 'With positive funding',
      'drv.note': 'USDT perpetuals. Funding: rate for the next payment, annualized by its interval. OI: open interest in USD and its 24h change. L/S: long accounts over short accounts. Tap a coin to see its charts.',
      'drv.alt': 'Alternative data.', 'drv.err': 'Could not load derivatives.', 'drv.partial': 'No data for: {s}.',
      'drv.dTitle': '{s} · Derivatives', 'drv.res': 'OI and L/S resolution', 'drv.last': 'Last funding', 'drv.avg30': 'Funding 30d (ann.)',
      'drv.chartNote': '30 days. Funding: each payment (positive: longs pay shorts). OI in USD. L/S: 1 = as many long accounts as short.',
      'drv.dErr': 'Could not load {s} charts.', 'drv.noSeries': 'No data: {s}.', 'drv.candles': '{s} candlestick chart',
      'drv.legend': 'Values at the selected point', 'drv.next': 'Next payment (BTC)'
    }
  });

  var COINS = window.HCData.DRV_COINS, annualOf = window.HCData.annualOf;
  var SYM_RE = /^[A-Z0-9]{1,15}$/;
  function loadTableData(force) { return HC.data.get('drvTable', null, { force: force }); }

  var SORT_KEY = 'hc-drv-sort';
  var COLS = [
    { k: 'sym', l: 'drv.coin' }, { k: 'rate', l: 'drv.funding' }, { k: 'oi', l: 'drv.oi' }, { k: 'oiCh', l: 'drv.oiCh' }, { k: 'ls', l: 'drv.ls' }
  ];
  var sort = (function () {
    try {
      var o = JSON.parse(localStorage.getItem(SORT_KEY) || 'null');
      if (o && COLS.some(function (c) { return c.k === o.k; }) && (o.d === 1 || o.d === -1)) return o;
    } catch (e) { /* ignorar */ }
    return { k: 'oi', d: -1 };
  })();
  var table = null, built = false, tReq = 0;

  function sortRows(rows) {
    var k = sort.k, d = sort.d;
    return rows.slice().sort(function (a, b) {
      if (k === 'sym') return d * (COINS.indexOf(a.sym) - COINS.indexOf(b.sym));
      var x = a[k], y = b[k];
      if (x == null && y == null) return COINS.indexOf(a.sym) - COINS.indexOf(b.sym);
      if (x == null) return 1; // sin dato siempre al final
      if (y == null) return -1;
      return d * (x - y);
    });
  }
  function buildTable() {
    if (built) return;
    built = true;
    HC.$('derivs-body').innerHTML =
      '<dl class="kv drv-sum" id="drv-sum"></dl>' +
      '<div class="drv-wrap"><table class="drv" id="drv-table"><caption class="sr-only">' + esc(t('drv.caption')) + '</caption>' +
      '<thead><tr id="drv-head"></tr></thead><tbody id="drv-rows"></tbody></table></div>' +
      '<div id="drv-status" class="status"></div>' +
      '<p class="note">' + esc(t('drv.note')) + '</p>';
    HC.$('drv-head').addEventListener('click', function (e) {
      var b = e.target.closest('[data-sort]');
      if (!b) return;
      var k = b.dataset.sort;
      sort = sort.k === k ? { k: k, d: -sort.d } : { k: k, d: k === 'sym' ? 1 : -1 };
      try { localStorage.setItem(SORT_KEY, JSON.stringify(sort)); } catch (er) { /* modo privado */ }
      HC.haptic('select');
      renderTable();
      var nb = HC.$('drv-head').querySelector('[data-sort="' + k + '"]');
      if (nb) nb.focus();
    });
    HC.$('drv-rows').addEventListener('click', function (e) {
      var tr = e.target.closest('tr[data-sym]');
      if (tr) openDeriv(tr.dataset.sym, true);
    });
  }
  function renderHead() {
    HC.$('drv-head').innerHTML = COLS.map(function (c) {
      var on = sort.k === c.k;
      var aria = on ? (sort.d > 0 ? 'ascending' : 'descending') : 'none';
      var arrow = on ? (sort.d > 0 ? '▲' : '▼') : '';
      return '<th scope="col" aria-sort="' + aria + '"' + (c.k === 'sym' ? '' : ' class="num"') + '><button type="button" data-sort="' + c.k + '" aria-label="' +
        esc(t('drv.sortBy', { c: t(c.l) })) + '">' + esc(t(c.l)) + '<span class="drv-arrow" aria-hidden="true">' + arrow + '</span></button></th>';
    }).join('');
  }
  function fundCell(rate, annual) {
    return '<td class="num ' + HC.cls(rate * 1e4) + '">' + HC.fmtPct(ok(rate) ? rate * 100 : null, 4, true) +
      '<small>' + HC.fmtPct(annual, 1, true) + ' ' + esc(t('drv.annual')) + '</small></td>';
  }
  function renderTable() {
    renderHead();
    if (!table) { HC.$('drv-rows').innerHTML = ''; HC.$('drv-sum').innerHTML = ''; return; }
    var rows = sortRows(table.v.rows);
    var body = HC.$('drv-rows');
    HC.keepFocus(HC.$('drv-table'), function () { body.innerHTML = rows.map(function (r) {
      return '<tr data-sym="' + esc(r.sym) + '"><th scope="row"><button type="button" class="drv-coin" aria-label="' + esc(t('drv.open', { s: r.sym })) + '">' +
        esc(r.sym) + '</button></th>' + fundCell(r.rate, r.annual) +
        '<td class="num">' + HC.fmtUsdShort(r.oi, 2) + '</td>' +
        '<td class="num ' + HC.cls(r.oiCh) + '">' + HC.fmtPct(r.oiCh, 1, true) + '</td>' +
        '<td class="num">' + HC.fmtNum(r.ls, 2) + (r.longPct != null ? '<small>' + HC.fmtPct(r.longPct, 0) + ' ' + esc(t('drv.long')) + '</small>' : '') + '</td></tr>';
    }).join(''); });
    // Resumen: OI total, funding medio ponderado por OI, cuántas con funding positivo
    var tot = 0, wsum = 0, wn = 0, pos = 0, nf = 0;
    table.v.rows.forEach(function (r) {
      if (r.oi != null) tot += r.oi;
      if (r.oi != null && r.annual != null) { wsum += r.annual * r.oi; wn += r.oi; }
      if (r.rate != null) { nf++; if (r.rate > 0) pos++; }
    });
    var w = wn ? wsum / wn : null;
    var btc = table.v.rows.filter(function (r) { return r.sym === 'BTC'; })[0];
    HC.$('drv-sum').innerHTML =
      '<dt>' + esc(t('drv.totOi')) + '</dt><dd>' + HC.fmtUsdShort(tot || null, 2) + '</dd>' +
      '<dt>' + esc(t('drv.wFunding')) + '</dt><dd class="' + HC.cls(w) + '">' + HC.fmtPct(w, 1, true) + '</dd>' +
      '<dt>' + esc(t('drv.posFunding')) + '</dt><dd>' + pos + ' / ' + nf + '</dd>' +
      (btc && btc.next ? '<dt>' + esc(t('drv.next')) + '</dt><dd>' + esc(HC.fmtDateTime(new Date(btc.next))) + '<small>' + HC.cdHtml(btc.next) + '</small></dd>' : '');
    var notes = [];
    var have = {};
    table.v.rows.forEach(function (r) { have[r.sym] = 1; });
    var miss = COINS.filter(function (s) { return !have[s]; });
    if (miss.length) notes.push(t('drv.partial', { s: miss.join(', ') }));
    if (table.v.src === 'b') notes.push(t('drv.alt'));
    if (table.stale) notes.push(t('stale', { a: HC.fmtAge(Date.now() - table.t) }));
    HC.$('drv-status').textContent = notes.join(' ');
  }
  function loadTable(force) {
    buildTable();
    var my = ++tReq, st = HC.$('drv-status');
    if (!table) { renderHead(); st.textContent = t('loading'); }
    return loadTableData(force).then(function (r) {
      if (my !== tReq) return;
      table = r;
      HC.stamp('derivs', r.t);
      renderTable();
    }, function () {
      if (my !== tReq) return;
      if (!table) HC.showStatus(st, t('drv.err'), function () { loadTable(true); });
    });
  }

  // ---------- detalle de una moneda: funding, OI y L/S de 30 días ----------
  var RES = window.HCData.DRV_RES;
  var dSym = 'BTC', dRes = '1d', dReq = 0, dBuilt = false;
  var dChart = null, sF = null, sO = null, sL = null, lsLine = null, dData = null, dShown = '';
  try { var savedRes = localStorage.getItem('hc-drv-res'); if (RES[savedRes]) dRes = savedRes; } catch (e) { /* ignorar */ }

  function fundingSeries(sym, force) { return HC.data.get('drvFunding', { sym: sym }, { force: force }); }
  function oiSeries(sym, res, force) { return HC.data.get('drvOi', { sym: sym, res: res }, { force: force }); }
  function lsSeries(sym, res, force) { return HC.data.get('drvLs', { sym: sym, res: res }, { force: force }); }

  function buildDetail() {
    if (dBuilt) return;
    dBuilt = true;
    var seg = ['1d', '4h'].map(function (r) {
      return '<button type="button" role="radio" data-dr="' + r + '" aria-checked="' + (r === dRes) + '">' + r + '</button>';
    }).join('');
    HC.$('deriv-body').innerHTML =
      '<div class="chips drv-chips" id="drv-chips"></div>' +
      '<div class="chart-bar"><div class="seg" id="drv-res" role="radiogroup" aria-label="' + esc(t('drv.res')) + '">' + seg + '</div></div>' +
      '<div class="drv-legend" id="drv-legend" aria-label="' + esc(t('drv.legend')) + '"></div>' +
      '<div class="chart-wrap"><div id="drv-chart" class="chart drv-chart"></div></div>' +
      '<div id="drv-dstatus" class="status"></div>' +
      '<p class="note">' + esc(t('drv.chartNote')) + '</p>' +
      '<button type="button" class="btn btn-2 card-link" id="drv-candles"></button>';
    HC.$('drv-res').addEventListener('click', function (e) {
      var b = e.target.closest('[data-dr]');
      if (!b) return;
      dRes = b.dataset.dr;
      try { localStorage.setItem('hc-drv-res', dRes); } catch (er) { /* modo privado */ }
      HC.$('drv-res').querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-checked', x === b ? 'true' : 'false'); });
      HC.haptic('select');
      loadDetail(false);
    });
    HC.$('drv-candles').addEventListener('click', function () { HC.openChart(dSym, true); });
  }
  function fmtRate(v) { return HC.fmtPct(ok(v) ? v * 100 : null, 4, true); }
  function ensureDChart() {
    if (dChart) return true;
    var L = window.LightweightCharts;
    if (!L) return false;
    dChart = L.createChart(HC.$('drv-chart'), {
      autoSize: true,
      localization: { locale: HC.LANG === 'en' ? 'en-GB' : 'es-ES' },
      crosshair: { mode: L.CrosshairMode.Normal },
      timeScale: { timeVisible: true, secondsVisible: false, rightOffset: 2 },
      handleScale: { axisPressedMouseMove: true, mouseWheel: true, pinch: true },
      handleScroll: { mouseWheel: true, pressedMouseMove: true, horzTouchDrag: true, vertTouchDrag: false }
    });
    sF = dChart.addSeries(L.HistogramSeries, { title: t('drv.funding'), priceLineVisible: false, lastValueVisible: true,
      priceFormat: { type: 'custom', minMove: 0.0000001, formatter: fmtRate } }, 0);
    sO = dChart.addSeries(L.AreaSeries, { title: t('drv.oi'), priceLineVisible: false, lineWidth: 2,
      priceFormat: { type: 'custom', minMove: 1, formatter: function (v) { return HC.fmtUsdShort(v, 2); } } }, 1);
    sL = dChart.addSeries(L.LineSeries, { title: t('drv.ls'), priceLineVisible: false, lineWidth: 2,
      priceFormat: { type: 'custom', minMove: 0.01, formatter: function (v) { return HC.fmtNum(v, 2); } } }, 2);
    sF.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.08 } });
    sO.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.05 } });
    sL.priceScale().applyOptions({ scaleMargins: { top: 0.12, bottom: 0.08 } });
    lsLine = sL.createPriceLine({ price: 1, lineWidth: 1, lineStyle: L.LineStyle.Dashed, axisLabelVisible: false, title: '' });
    dChart.panes().forEach(function (p) { try { p.setStretchFactor(1); } catch (e) { /* ignorar */ } });
    dChart.subscribeCrosshairMove(function (param) { renderDLegend(param && param.time != null ? param.time : null); });
    styleD();
    return true;
  }
  var OI_COLOR = '#3b82f6', LS_COLOR = '#f59e0b';
  function styleD() {
    if (!dChart) return;
    var text = HC.cssVar('--muted'), line = HC.cssVar('--line'), bg = HC.cssVar('--bg');
    dChart.applyOptions({
      layout: { background: { type: 'solid', color: bg }, textColor: text, attributionLogo: true, panes: { separatorColor: line } }, // obligatorio (Apache-2.0 + NOTICE de TradingView): no quitar
      grid: { vertLines: { color: line }, horzLines: { color: line } },
      rightPriceScale: { borderColor: line },
      timeScale: { borderColor: line }
    });
    sO.applyOptions({ lineColor: OI_COLOR, topColor: OI_COLOR + '55', bottomColor: OI_COLOR + '08' });
    sL.applyOptions({ color: LS_COLOR });
    lsLine.applyOptions({ color: text });
    if (dData && dData.f) sF.setData(fData(dData.f));
  }
  function fData(f) {
    var up = HC.cssVar('--up'), down = HC.cssVar('--down');
    return f.map(function (x) { return { time: x[0] + HC.TZ_SHIFT, value: x[1], color: x[1] >= 0 ? up : down }; });
  }
  // Último punto con tiempo <= time (las tres series tienen marcas distintas)
  function at(arr, time) {
    if (!arr || !arr.length) return null;
    if (time == null) return arr[arr.length - 1];
    var lo = 0, hi = arr.length - 1, best = null;
    while (lo <= hi) { var mid = (lo + hi) >> 1; if (arr[mid][0] + HC.TZ_SHIFT <= time) { best = arr[mid]; lo = mid + 1; } else hi = mid - 1; }
    return best;
  }
  function fmtWhen(sec) {
    return new Intl.DateTimeFormat(HC.LANG === 'en' ? 'en-GB' : 'es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })
      .format(new Date((sec - HC.TZ_SHIFT) * 1000));
  }
  function renderDLegend(time) {
    var el = HC.$('drv-legend');
    if (!el || !dData) { if (el) el.innerHTML = ''; return; }
    var f = at(dData.f, time), o = at(dData.o, time), l = at(dData.l, time);
    el.innerHTML = (time != null ? '<span class="drv-when">' + esc(fmtWhen(time)) + '</span>' : '') +
      '<span><i style="background:var(--up)"></i>' + esc(t('drv.funding')) + ' <b class="' + (f ? HC.cls(f[1] * 1e4) : '') + '">' + fmtRate(f && f[1]) + '</b></span>' +
      '<span><i style="background:' + OI_COLOR + '"></i>' + esc(t('drv.oi')) + ' <b>' + HC.fmtUsdShort(o && o[1], 2) + '</b></span>' +
      '<span><i style="background:' + LS_COLOR + '"></i>' + esc(t('drv.ls')) + ' <b>' + HC.fmtNum(l && l[1], 2) + '</b>' +
      (l && ok(l[2]) ? ' <small>(' + HC.fmtPct(l[2], 0) + ' ' + esc(t('drv.long')) + ')</small>' : '') + '</span>';
  }
  function renderChips() {
    var f = dData.f, o = dData.o, l = dData.l;
    var last = f && f.length ? f[f.length - 1][1] : null;
    var hours = f && f.length > 1 ? Math.round((f[f.length - 1][0] - f[f.length - 2][0]) / 3600) : 8;
    var avg = f && f.length ? f.reduce(function (a, x) { return a + x[1]; }, 0) / f.length : null;
    // OI 24 h: el punto de hace un día (1d: el anterior; 4h: seis atrás)
    var back = dRes === '1d' ? 1 : 6;
    var oiNow = o && o.length ? o[o.length - 1][1] : null, oiOld = o && o.length > back ? o[o.length - 1 - back][1] : null;
    var oiCh = oiOld > 0 && ok(oiNow) ? (oiNow / oiOld - 1) * 100 : null;
    var ls = l && l.length ? l[l.length - 1] : null;
    var chips = [
      [t('drv.last'), fmtRate(last), HC.cls(ok(last) ? last * 1e4 : null)],
      [t('drv.avg30'), HC.fmtPct(annualOf(avg, hours || 8), 1, true), HC.cls(annualOf(avg, hours || 8))],
      [t('drv.oi'), HC.fmtUsdShort(oiNow, 2), ''],
      [t('drv.oiCh'), HC.fmtPct(oiCh, 1, true), HC.cls(oiCh)],
      [t('drv.ls'), HC.fmtNum(ls && ls[1], 2), '']
    ];
    HC.$('drv-chips').innerHTML = chips.map(function (c) {
      return '<div class="chip"><small>' + esc(c[0]) + '</small><span class="' + c[2] + '">' + c[1] + '</span></div>';
    }).join('');
  }
  // silent: refresco automático (misma moneda y resolución: sin «Cargando…» ni mover el zoom)
  function loadDetail(force, silent) {
    buildDetail();
    var st = HC.$('drv-dstatus');
    HC.$('deriv-title').textContent = t('drv.dTitle', { s: dSym });
    HC.$('drv-candles').textContent = t('drv.candles', { s: dSym });
    HC.$('drv-candles').hidden = !!HC.NO_CHART[dSym];
    if (!ensureDChart()) { HC.showStatus(st, t('drv.dErr', { s: dSym }), function () { loadDetail(true); }); return Promise.resolve(); }
    styleD();
    var my = ++dReq, sym = dSym, res = dRes, key = sym + ':' + res, keep = silent && dShown === key;
    if (!keep) st.textContent = t('loading');
    function settle(p) { return p.then(function (r) { return r; }, function () { return null; }); }
    return Promise.all([settle(fundingSeries(sym, force)), settle(oiSeries(sym, res, force)), settle(lsSeries(sym, res, force))]).then(function (x) {
      if (my !== dReq) return;
      if (keep && !x[0] && !x[1] && !x[2]) return; // fallo de un refresco: se queda lo que se ve
      dData = { f: x[0] ? x[0].v : null, o: x[1] ? x[1].v : null, l: x[2] ? x[2].v : null };
      sF.setData(dData.f ? fData(dData.f) : []);
      sO.setData(dData.o ? dData.o.map(function (p) { return { time: p[0] + HC.TZ_SHIFT, value: p[1] }; }) : []);
      sL.setData(dData.l ? dData.l.map(function (p) { return { time: p[0] + HC.TZ_SHIFT, value: p[1] }; }) : []);
      if (!keep) dChart.timeScale().fitContent();
      dShown = key;
      var okT = x.filter(Boolean).map(function (r) { return r.t; });
      if (okT.length) HC.stamp('deriv', Math.min.apply(null, okT));
      renderChips();
      renderDLegend(null);
      if (!dData.f && !dData.o && !dData.l) { HC.showStatus(st, t('drv.dErr', { s: sym }), function () { loadDetail(true); }); return; }
      var miss = [];
      if (!dData.f) miss.push(t('drv.funding'));
      if (!dData.o) miss.push(t('drv.oi'));
      if (!dData.l) miss.push(t('drv.ls'));
      var notes = miss.length ? [t('drv.noSeries', { s: miss.join(', ') })] : [];
      if (x.some(function (r) { return r && r.stale; })) notes.push(t('stale', { a: HC.fmtAge(Date.now() - Math.min.apply(null, x.filter(Boolean).map(function (r) { return r.t; }))) }));
      st.textContent = notes.join(' ');
    });
  }
  function openDeriv(sym, push) {
    if (!SYM_RE.test(sym)) return;
    dSym = sym;
    HC.showView('deriv', { push: !!push });
  }

  HC.registerView('derivs', {
    home: 'summary',
    route: function (o) {
      HC.showView('derivs', { push: !!(o && o.push) });
      if (o && o.sym && SYM_RE.test(o.sym)) openDeriv(o.sym, true);
    },
    onShow: function () { loadTable(false); },
    refresh: function () { return loadTable(true); }
  });
  HC.schedule('derivs', function () { return built ? loadTable(false) : Promise.resolve(); }, 60000, { views: ['derivs'] });
  HC.schedule('deriv', function () { return dBuilt ? loadDetail(false, true) : Promise.resolve(); }, 60000, { views: ['deriv'] });
  HC.registerView('deriv', {
    home: 'summary',
    route: function (o) { openDeriv(o && o.sym && SYM_RE.test(o.sym) ? o.sym : 'BTC', !!(o && o.push)); },
    onShow: function () { loadDetail(false); },
    refresh: function () { return loadDetail(true); }
  });
  if (HC.onTheme) HC.onTheme(styleD);
})();
