/* Red de Bitcoin y halving: altura, bloques hasta el halving de 2028 con fecha estimada (ritmo real de los últimos
 * 2016 bloques), progreso de la época, comisiones recomendadas con coste de una transacción típica, mempool, últimos
 * bloques, hashrate y próximo ajuste de dificultad. Datos de js/data.js (réplica de respaldo y cache por dato); con la
 * vista abierta, comisiones, mempool y bloques cada 30 s, el halving al llegar un bloque nuevo y cuentas atrás a 1 s. */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok, NA = HC.NA;

  HC.addStr({
    es: {
      'net.title': 'Red de Bitcoin', 'net.desc': 'Halving, comisiones, mempool, bloques y dificultad',
      'net.halving': 'Halving de 2028', 'net.blocksLeft': 'bloques', 'net.height': 'Altura actual', 'net.target': 'Bloque del halving',
      'net.eta': 'Fecha estimada', 'net.etaIn': 'dentro de {d}', 'net.rate': 'Ritmo real', 'net.rateV': '{m} min por bloque',
      'net.rateNote': 'Estimación con el ritmo de los últimos 2016 bloques.', 'net.rateNote10': 'Estimación con 10 minutos por bloque.',
      'net.epoch': 'Progreso de la época', 'net.reward': 'Recompensa por bloque', 'net.rewardV': '{a} → {b} BTC',
      'net.fees': 'Comisiones', 'net.fast': 'Rápida', 'net.mid': 'Media', 'net.slow': 'Lenta',
      'net.fastD': 'próximo bloque', 'net.midD': '~30 min', 'net.slowD': '~1 h', 'net.cost': 'Coste aproximado de una transacción típica (140 vB).',
      'net.mempool': 'Mempool', 'net.pending': 'Transacciones pendientes', 'net.size': 'Tamaño', 'net.toClear': 'Bloques para vaciarla',
      'net.totalFee': 'Comisiones en espera', 'net.diff': 'Dificultad y hashrate', 'net.nextAdj': 'Próximo ajuste',
      'net.adjIn': 'Faltan', 'net.adjBlocks': '{n} bloques', 'net.adjDate': 'Fecha estimada', 'net.prevAdj': 'Ajuste anterior',
      'net.avgTime': 'Tiempo medio de bloque', 'net.hashrate': 'Hashrate (3 días)', 'net.blocks': 'Últimos bloques',
      'net.col.h': 'Bloque', 'net.col.time': 'Hora', 'net.col.tx': 'Transacciones', 'net.col.size': 'Tamaño',
      'net.err': 'No se pudieron cargar los datos de la red.', 'net.errPart': 'Dato no disponible ahora mismo.',
      'net.partial': 'Datos alternativos: sin hashrate ni ajuste de dificultad.', 'net.note': 'Se actualiza sola con la vista abierta: comisiones, mempool y bloques cada 30 s. Horas en tu zona.',
      'net.progress': 'Progreso: {p}', 'net.y': '{n} año', 'net.ys': '{n} años', 'net.mo': '{n} mes', 'net.mos': '{n} meses',
      'net.d': '{n} día', 'net.ds': '{n} días', 'net.h': '{n} h', 'net.and': ' y '
    },
    en: {
      'net.title': 'Bitcoin network', 'net.desc': 'Halving, fees, mempool, blocks and difficulty',
      'net.halving': '2028 halving', 'net.blocksLeft': 'blocks', 'net.height': 'Current height', 'net.target': 'Halving block',
      'net.eta': 'Estimated date', 'net.etaIn': 'in {d}', 'net.rate': 'Actual pace', 'net.rateV': '{m} min per block',
      'net.rateNote': 'Estimated with the pace of the last 2016 blocks.', 'net.rateNote10': 'Estimated with 10 minutes per block.',
      'net.epoch': 'Epoch progress', 'net.reward': 'Block reward', 'net.rewardV': '{a} → {b} BTC',
      'net.fees': 'Fees', 'net.fast': 'Fast', 'net.mid': 'Medium', 'net.slow': 'Slow',
      'net.fastD': 'next block', 'net.midD': '~30 min', 'net.slowD': '~1 h', 'net.cost': 'Approximate cost of a typical transaction (140 vB).',
      'net.mempool': 'Mempool', 'net.pending': 'Pending transactions', 'net.size': 'Size', 'net.toClear': 'Blocks to clear it',
      'net.totalFee': 'Fees waiting', 'net.diff': 'Difficulty and hashrate', 'net.nextAdj': 'Next adjustment',
      'net.adjIn': 'Remaining', 'net.adjBlocks': '{n} blocks', 'net.adjDate': 'Estimated date', 'net.prevAdj': 'Previous adjustment',
      'net.avgTime': 'Average block time', 'net.hashrate': 'Hashrate (3 days)', 'net.blocks': 'Latest blocks',
      'net.col.h': 'Block', 'net.col.time': 'Time', 'net.col.tx': 'Transactions', 'net.col.size': 'Size',
      'net.err': 'Could not load the network data.', 'net.errPart': 'Data unavailable right now.',
      'net.partial': 'Alternative data: no hashrate or difficulty adjustment.', 'net.note': 'Updates by itself while open: fees, mempool and blocks every 30 s. Times in your time zone.',
      'net.progress': 'Progress: {p}', 'net.y': '{n} year', 'net.ys': '{n} years', 'net.mo': '{n} month', 'net.mos': '{n} months',
      'net.d': '{n} day', 'net.ds': '{n} days', 'net.h': '{n}h', 'net.and': ' and '
    }
  });

  var HALVING = 1050000, EPOCH = 210000, TX_VB = 140;
  function get(key, force, params) { return HC.data.get(key, params || null, { force: force }); }
  function btcPrice() {
    var m = HC.markets(), c = m && m.v && Array.isArray(m.v.coins) ? m.v.coins : null;
    if (c) for (var i = 0; i < c.length; i++) if (c[i].sym === 'BTC' && ok(c[i].price)) return Promise.resolve(c[i].price);
    return get('netPrice', false).then(function (r) { return r.v; }, function () { return null; });
  }

  // ---------- formato ----------
  var LOC = HC.LANG === 'en' ? 'en-GB' : 'es-ES';
  function fee(v) { return ok(v) ? HC.nf(0, v >= 10 ? 0 : 2).format(v) : NA; }
  function usd(v) { return !ok(v) ? NA : v < 0.01 ? '< $' + HC.fmtNum(0.01, 2) : '$' + HC.fmtNum(v, 2); }
  function plural(n, one, many) { return t(n === 1 ? one : many, { n: n }); }
  function dur(sec) {
    var days = sec / 86400;
    if (days >= 365) {
      var y = Math.floor(days / 365.25), mo = Math.round((days - y * 365.25) / 30.44);
      if (mo >= 12) { y++; mo = 0; }
      return plural(y, 'net.y', 'net.ys') + (mo ? t('net.and') + plural(mo, 'net.mo', 'net.mos') : '');
    }
    if (days >= 60) return plural(Math.round(days / 30.44), 'net.mo', 'net.mos');
    if (days >= 2) return plural(Math.round(days), 'net.d', 'net.ds');
    return t('net.h', { n: Math.max(1, Math.round(sec / 3600)) });
  }
  function dateLong(ms) { return new Intl.DateTimeFormat(LOC, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(ms)); }
  function clock(ms) { return new Intl.DateTimeFormat(LOC, { hour: '2-digit', minute: '2-digit' }).format(new Date(ms)); }
  function pbar(p, label) {
    var v = Math.max(0, Math.min(100, p));
    return '<div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + v.toFixed(1) + '" aria-label="' +
      esc(label) + '"><i style="width:' + v.toFixed(2) + '%"></i></div>';
  }
  // Un fallo en un refresco no borra lo que ya se ve
  function partErr(id) { var el = HC.$(id); if (!el.querySelector('.big, .net-feegrid')) el.innerHTML = '<p class="status">' + esc(t('net.errPart')) + '</p>'; }

  // ---------- vista ----------
  var built = false, req = 0, halvTip = 0;
  function build() {
    if (built) return;
    built = true;
    function card(id, key, extra) { return '<article class="card' + (extra || '') + '" aria-labelledby="' + id + '-h"><h2 id="' + id + '-h">' + esc(t(key)) + '</h2><div id="' + id + '"><p class="status">' + esc(t('loading')) + '</p></div></article>'; }
    HC.$('network-body').innerHTML =
      '<div class="cards net-cards">' + card('net-halving', 'net.halving') + card('net-fees', 'net.fees') +
      card('net-mempool', 'net.mempool') + card('net-diff', 'net.diff') + '</div>' +
      '<h3 class="net-h3" id="net-blocks-h">' + esc(t('net.blocks')) + '</h3><div id="net-blocks" aria-labelledby="net-blocks-h"></div>' +
      '<div id="net-status" class="status"></div>' +
      '<p class="note">' + esc(t('net.note')) + '</p>';
  }
  function renderHalving(b, rate) {
    var tip = b.list[0], h = tip.h, left = HALVING - h;
    var spb = rate && ok(rate.ts) && h > rate.h ? (tip.ts - rate.ts) / (h - rate.h) : null;
    if (!ok(spb) || spb < 300 || spb > 1200) spb = null;
    var eta = tip.ts * 1000 + left * (spb || 600) * 1000;
    var p = (h - (HALVING - EPOCH)) / EPOCH * 100;
    HC.$('net-halving').innerHTML = left <= 0 ? '<p class="status">' + esc(t('net.height')) + ': ' + HC.fmtNum(h, 0) + '</p>' :
      '<div class="big">' + HC.fmtNum(left, 0) + ' <span class="net-unit">' + esc(t('net.blocksLeft')) + '</span></div>' +
      '<div class="net-eta">' + esc(dateLong(eta)) + ' · ' + esc(t('net.etaIn', { d: dur((eta - Date.now()) / 1000) })) + '</div>' +
      '<div class="cdt-line">' + HC.cdHtml(eta) + '</div>' +
      pbar(p, t('net.epoch')) +
      '<div class="range-lbl"><span>' + HC.fmtNum(HALVING - EPOCH, 0) + '</span><span>' + HC.fmtPct(p, 1) + '</span><span>' + HC.fmtNum(HALVING, 0) + '</span></div>' +
      '<dl class="kv net-kv"><dt>' + esc(t('net.height')) + '</dt><dd>' + HC.fmtNum(h, 0) + '</dd>' +
      '<dt>' + esc(t('net.target')) + '</dt><dd>' + HC.fmtNum(HALVING, 0) + '</dd>' +
      '<dt>' + esc(t('net.rate')) + '</dt><dd>' + (spb ? esc(t('net.rateV', { m: HC.fmtNum(spb / 60, 1) })) : NA) + '</dd>' +
      '<dt>' + esc(t('net.reward')) + '</dt><dd>' + esc(t('net.rewardV', { a: HC.fmtNum(3.125, 3), b: HC.fmtNum(1.5625, 4) })) + '</dd></dl>' +
      '<p class="note">' + esc(t(spb ? 'net.rateNote' : 'net.rateNote10')) + '</p>';
  }
  function renderFees(f, px) {
    function box(k, v) {
      var cost = ok(v) && ok(px) ? v * TX_VB / 1e8 * px : null;
      // Sin precio no hay coste; por debajo de un céntimo, «< $0,01» sin «≈»
      var c = !ok(cost) ? '' : '<span class="net-cost">' + (cost < 0.01 ? '' : '≈ ') + usd(cost) + '</span>';
      return '<div class="net-fee"><small><b class="net-fk">' + esc(t('net.' + k)) + '</b>' + esc(t('net.' + k + 'D')) + '</small>' +
        '<b>' + fee(v) + '</b><span class="net-unit">sat/vB</span>' + c + '</div>';
    }
    HC.$('net-fees').innerHTML = '<div class="net-feegrid">' + box('fast', f.fast) + box('mid', f.mid) + box('slow', f.slow) + '</div>' +
      '<p class="note">' + esc(t('net.cost')) + '</p>';
  }
  function renderMempool(m) {
    var vmb = ok(m.vsize) ? m.vsize / 1e6 : null;
    HC.$('net-mempool').innerHTML = '<div class="big">' + HC.fmtNum(m.count, 0) + '</div>' +
      '<div class="net-eta">' + esc(t('net.pending')) + '</div>' +
      '<dl class="kv net-kv"><dt>' + esc(t('net.size')) + '</dt><dd>' + (ok(vmb) ? HC.fmtNum(vmb, 1) + ' vMB' : NA) + '</dd>' +
      '<dt>' + esc(t('net.toClear')) + '</dt><dd>' + (ok(vmb) ? '≈ ' + HC.fmtNum(Math.max(1, Math.ceil(vmb)), 0) : NA) + '</dd>' +
      '<dt>' + esc(t('net.totalFee')) + '</dt><dd>' + (ok(m.fee) ? HC.fmtNum(m.fee / 1e8, 3) + ' BTC' : NA) + '</dd></dl>';
  }
  // basic = los bloques vinieron de la API básica (sin hashrate ni ajuste); si no, sin datos es un error
  function renderDiff(d, hr, basic) {
    var el = HC.$('net-diff');
    if (!d && !hr) { if (basic) el.innerHTML = '<p class="status">' + esc(t('net.partial')) + '</p>'; else partErr('net-diff'); return; }
    var s = '';
    if (d) {
      s += '<div class="big ' + HC.cls(d.ch) + '">' + HC.fmtPct(d.ch, 2, true) + '</div>' +
        '<div class="net-eta">' + esc(t('net.nextAdj')) + (ok(d.date) ? ' · ' + esc(HC.fmtDateTime(new Date(d.date))) : '') + '</div>' +
        (ok(d.date) ? '<div class="cdt-line">' + HC.cdHtml(d.date) + '</div>' : '') +
        pbar(d.pct, t('net.progress', { p: HC.fmtPct(d.pct, 1) }));
    }
    s += '<dl class="kv net-kv">';
    if (d) {
      s += '<dt>' + esc(t('net.adjIn')) + '</dt><dd>' + (ok(d.left) ? esc(t('net.adjBlocks', { n: HC.fmtNum(d.left, 0) })) : NA) + '</dd>' +
        '<dt>' + esc(t('net.prevAdj')) + '</dt><dd class="' + HC.cls(d.prev) + '">' + HC.fmtPct(d.prev, 2, true) + '</dd>' +
        '<dt>' + esc(t('net.avgTime')) + '</dt><dd>' + (ok(d.avg) ? HC.fmtNum(d.avg / 60000, 1) + ' min' : NA) + '</dd>';
    }
    if (hr) s += '<dt>' + esc(t('net.hashrate')) + '</dt><dd>' + HC.fmtNum(hr.hr / 1e18, 0) + ' EH/s</dd>';
    el.innerHTML = s + '</dl>';
  }
  function renderBlocks(b) {
    var now = Date.now();
    HC.$('net-blocks').innerHTML = '<ol class="net-blocks"><li class="net-bh" aria-hidden="true"><span>' + esc(t('net.col.h')) + '</span><span>' +
      esc(t('net.col.time')) + '</span><span>' + esc(t('net.col.tx')) + '</span><span>' + esc(t('net.col.size')) + '</span></li>' +
      b.list.slice(0, 8).map(function (x) {
        return '<li><b>' + HC.fmtNum(x.h, 0) + '</b><span>' + esc(clock(x.ts * 1000)) + ' <small>' + esc(t('ago', { a: HC.fmtAge(now - x.ts * 1000) })) +
          '</small></span><span class="num">' + HC.fmtNum(x.tx, 0) + '</span><span class="num">' + (ok(x.size) ? HC.fmtNum(x.size / 1e6, 2) + ' MB' : NA) + '</span></li>';
      }).join('') + '</ol>';
  }

  function load(force) {
    build();
    var my = ++req, st = HC.$('net-status');
    if (!HC.$('net-blocks').innerHTML) st.textContent = t('loading');
    var stale = [], times = [];
    function note(r) { if (r && r.stale) stale.push(r.t); if (r) times.push(r.t); return r; }
    var pB = get('netBlocks', force).then(note);
    var jobs = [
      pB.then(function (r) {
        if (my !== req) return;
        renderBlocks(r.v);
        var tip = r.v.list[0].h;
        // El halving y la época solo cambian con un bloque nuevo
        if (tip === halvTip && !force) return;
        return get('netRate', false, { tip: tip }).then(function (x) { return x.v; }, function () { return null; })
          .then(function (rate) { if (my === req) { renderHalving(r.v, rate); halvTip = tip; } });
      }, function () {
        if (my !== req) return;
        if (!HC.$('net-halving').querySelector('.big')) partErr('net-halving');
        throw new Error('bloques');
      }),
      Promise.all([get('netFees', force).then(note), btcPrice()]).then(function (a) { if (my === req) renderFees(a[0].v, a[1]); },
        function () { if (my === req) partErr('net-fees'); }),
      get('netMempool', force).then(note).then(function (r) { if (my === req) renderMempool(r.v); }, function () { if (my === req) partErr('net-mempool'); }),
      Promise.all([
        get('netDiff', force).then(note).then(function (r) { return r.v; }, function () { return null; }),
        get('netHashrate', force).then(note).then(function (r) { return r.v; }, function () { return null; }),
        pB.then(function (r) { return !!r.v.basic; }, function () { return false; })
      ]).then(function (a) { if (my === req) renderDiff(a[0], a[1], a[2]); })
    ];
    return Promise.all(jobs.map(function (p) { return p.then(function () { return true; }, function () { return false; }); })).then(function (res) {
      if (my !== req) return;
      if (times.length) HC.stamp('network', Math.max.apply(null, times));
      if (!res[0] && !HC.$('net-blocks').innerHTML) { HC.showStatus(st, t('net.err'), function () { load(true); }); return; }
      st.textContent = stale.length ? t('stale', { a: HC.fmtAge(Date.now() - Math.min.apply(null, stale)) }) : '';
    });
  }

  HC.registerView('network', {
    home: 'more',
    onShow: function () { load(false); HC.touch('network'); },
    refresh: function () { return load(true); }
  });
  // Comisiones, mempool y bloques cada 30 s (dificultad y hashrate según su propia cache: 5 y 10 min)
  HC.schedule('network', function () { return built ? load(false) : Promise.resolve(); }, 30000, { views: ['network'] });
})();
