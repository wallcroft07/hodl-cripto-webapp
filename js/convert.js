/* Conversor: cripto ↔ USD/EUR y cripto ↔ cripto con los precios de la lista de mercados (ya en cache), puestos al día
 * en tiempo real (js/live.js) mientras la vista está abierta. */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC) return;
  var t = HC.t, esc = HC.esc, ok = HC.ok;

  HC.addStr({
    es: {
      'cv.amount': 'Cantidad', 'cv.from': 'De', 'cv.to': 'A', 'cv.swap': 'Invertir', 'cv.fiat': 'Dinero', 'cv.crypto': 'Cripto',
      'cv.usd': 'USD · dólar', 'cv.eur': 'EUR · euro', 'cv.bad': 'Escribe una cantidad válida (p. ej. 0,5 o 1.000).',
      'cv.wait': 'Cargando precios…', 'cv.noEur': 'Cambio del euro no disponible ahora mismo.', 'cv.noPrice': 'Sin precio para {s} ahora mismo.',
      'cv.note': 'Cálculo con los precios de la lista, actualizados en tiempo real. El euro, con el cambio oficial del día.',
      'cv.result': 'Resultado'
    },
    en: {
      'cv.amount': 'Amount', 'cv.from': 'From', 'cv.to': 'To', 'cv.swap': 'Swap', 'cv.fiat': 'Fiat', 'cv.crypto': 'Crypto',
      'cv.usd': 'USD · US dollar', 'cv.eur': 'EUR · euro', 'cv.bad': 'Enter a valid amount (e.g. 0.5 or 1,000).',
      'cv.wait': 'Loading prices…', 'cv.noEur': 'Euro rate unavailable right now.', 'cv.noPrice': 'No price for {s} right now.',
      'cv.note': 'Uses the prices from the list, updated in real time. Euro at the official daily rate.',
      'cv.result': 'Result'
    }
  });

  var PAIR_KEY = 'hc-conv';
  var built = false, eurPerUsd = null, eurTried = false;
  var pair = (function () {
    try { var p = JSON.parse(localStorage.getItem(PAIR_KEY) || 'null'); if (p && typeof p.from === 'string' && typeof p.to === 'string') return p; } catch (e) { /* ignorar */ }
    return { from: 'BTC', to: 'USD' };
  })();

  // Misma regla que el conversor del bot. es: «1.000» = mil, «0,5» y «1000.5» = decimal; en: un punto = decimal, «1,000» = mil.
  function parseAmount(raw, lang) {
    var s = String(raw || '').replace(/[\s_'’]/g, '');
    if (!s) return null;
    if (!/^\d*[.,]?\d*([.,]\d+)*$/.test(s) || !/\d/.test(s)) return NaN;
    var dot = s.indexOf('.') >= 0, comma = s.indexOf(',') >= 0;
    if (dot && comma) {
      var dec = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
      var thou = dec === '.' ? ',' : '.';
      var intPart = s.slice(0, s.lastIndexOf(dec));
      if (intPart.indexOf(dec) >= 0) return NaN;
      s = intPart.split(thou).join('') + '.' + s.slice(s.lastIndexOf(dec) + 1);
    } else if (dot || comma) {
      var ch = dot ? '.' : ',';
      var grouped = new RegExp('^[1-9]\\d{0,2}(\\' + ch + '\\d{3})+$').test(s);
      var groupSep = lang === 'en' ? ',' : '.';
      var n = s.split(ch).length - 1;
      if (grouped && (ch === groupSep || n > 1)) s = s.split(ch).join('');
      else if (n === 1) s = s.replace(ch, '.');
      else return NaN;
    }
    var v = Number(s);
    return isFinite(v) && v >= 0 ? v : NaN;
  }
  HC.parseAmount = parseAmount;

  function coins() { var mk = HC.markets(); return mk ? mk.v.coins.filter(function (c) { return ok(c.price) && c.price > 0; }) : []; }
  function coinBy(sym) { return coins().filter(function (c) { return c.sym === sym; })[0] || null; }
  function usdPer(unit) {
    if (unit === 'USD') return 1;
    if (unit === 'EUR') return ok(eurPerUsd) && eurPerUsd > 0 ? 1 / eurPerUsd : null;
    var c = coinBy(unit);
    return c ? c.price : null;
  }
  function fmtCrypto(n) {
    var a = Math.abs(n), s;
    if (a >= 1000) s = HC.nf(0, 2).format(a);
    else if (a >= 1) s = HC.nf(0, 6).format(a);
    else s = HC.fmtPrice(a);
    return (n < 0 ? '−' : '') + s;
  }
  function fmtUnit(n, unit) {
    if (!ok(n)) return HC.NA;
    if (unit === 'USD') return HC.fmtUsdPrice(n);
    if (unit === 'EUR') return HC.fmtPrice(n) + ' €';
    return fmtCrypto(n) + ' ' + unit;
  }

  function loadEur() {
    return HC.data.get('eurusd').then(function (r) { eurPerUsd = r.v; }, function () { eurPerUsd = null; }).finally(function () { eurTried = true; compute(); });
  }

  function options(sel) {
    var list = coins();
    var html = '<optgroup label="' + esc(t('cv.fiat')) + '"><option value="USD">' + esc(t('cv.usd')) + '</option><option value="EUR">' + esc(t('cv.eur')) + '</option></optgroup>';
    var seen = {};
    html += '<optgroup label="' + esc(t('cv.crypto')) + '">' + list.filter(function (c) {
      if (seen[c.sym]) return false; seen[c.sym] = 1; return true;
    }).map(function (c) {
      return '<option value="' + esc(c.sym) + '">' + esc(c.sym + (c.name && c.name !== c.sym ? ' · ' + c.name : '')) + '</option>';
    }).join('') + '</optgroup>';
    // La moneda guardada sigue elegible aunque hoy no esté en la lista
    if (sel !== 'USD' && sel !== 'EUR' && !seen[sel]) html += '<option value="' + esc(sel) + '">' + esc(sel) + '</option>';
    return html;
  }
  var selSig = '';
  function fillSelects() {
    var f = HC.$('cv-from'), to = HC.$('cv-to');
    if (!f) return;
    // Solo si cambia la lista (un refresco no cierra un desplegable abierto)
    var sig = coins().map(function (c) { return c.sym; }).join(',') + '|' + pair.from + '|' + pair.to;
    if (sig === selSig) return;
    selSig = sig;
    f.innerHTML = options(pair.from); f.value = pair.from;
    to.innerHTML = options(pair.to); to.value = pair.to;
  }

  function build() {
    if (built) return;
    built = true;
    HC.$('convert-body').innerHTML =
      '<form class="conv" id="cv-form" novalidate>' +
      '<label for="cv-amt">' + esc(t('cv.amount')) + '<input id="cv-amt" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" value="1" enterkeyhint="done"></label>' +
      '<label for="cv-from">' + esc(t('cv.from')) + '<select id="cv-from"></select></label>' +
      '<button type="button" class="conv-swap" id="cv-swap" aria-label="' + esc(t('cv.swap')) + '" title="' + esc(t('cv.swap')) + '">⇅</button>' +
      '<label for="cv-to">' + esc(t('cv.to')) + '<select id="cv-to"></select></label>' +
      '<div aria-live="polite"><span class="sr-only">' + esc(t('cv.result')) + '</span><div class="conv-out" id="cv-out"></div><div class="conv-rate" id="cv-rate"></div></div>' +
      '<div class="conv-err" id="cv-err" role="alert"></div>' +
      '</form><p class="note">' + esc(t('cv.note')) + '</p>';
    fillSelects();
    HC.$('cv-form').addEventListener('submit', function (e) { e.preventDefault(); HC.$('cv-amt').blur(); });
    HC.$('cv-amt').addEventListener('input', compute);
    HC.$('cv-from').addEventListener('change', function (e) { pair.from = e.target.value; savePair(); liveSyms(); compute(); });
    HC.$('cv-to').addEventListener('change', function (e) { pair.to = e.target.value; savePair(); liveSyms(); compute(); });
    HC.$('cv-swap').addEventListener('click', function () {
      var a = pair.from; pair.from = pair.to; pair.to = a;
      HC.$('cv-from').value = pair.from; HC.$('cv-to').value = pair.to;
      savePair(); HC.haptic('light'); compute();
    });
  }
  function liveSyms() { HC.setLiveSyms('convert', [pair.from, pair.to]); }
  function savePair() { try { localStorage.setItem(PAIR_KEY, JSON.stringify(pair)); } catch (e) { /* ignorar */ } }

  // fromLive: recálculo por un precio en vivo (no se anuncia al lector de pantalla; solo lo que pide el usuario)
  function compute(fromLive) {
    if (!built) return;
    var out = HC.$('cv-out'), rate = HC.$('cv-rate'), err = HC.$('cv-err'), inp = HC.$('cv-amt');
    var region = out.parentNode;
    region.setAttribute('aria-live', fromLive === true ? 'off' : 'polite');
    var amt = parseAmount(inp.value, HC.LANG);
    err.textContent = ''; inp.removeAttribute('aria-invalid');
    if (amt !== null && !ok(amt)) { inp.setAttribute('aria-invalid', 'true'); err.textContent = t('cv.bad'); out.textContent = ''; rate.textContent = ''; return; }
    if (!HC.markets()) { out.textContent = ''; rate.textContent = t('cv.wait'); return; }
    var needEur = pair.from === 'EUR' || pair.to === 'EUR';
    if (needEur && !ok(eurPerUsd)) { out.textContent = ''; rate.textContent = eurTried ? '' : t('cv.wait'); if (eurTried) err.textContent = t('cv.noEur'); return; }
    var pf = usdPer(pair.from), pt = usdPer(pair.to);
    if (!ok(pf) || !ok(pt) || pt <= 0) {
      out.textContent = ''; rate.textContent = '';
      err.textContent = t('cv.noPrice', { s: !ok(pf) ? pair.from : pair.to });
      return;
    }
    var a = amt === null ? 1 : amt;
    out.textContent = fmtUnit(a, pair.from) + ' = ' + fmtUnit(a * pf / pt, pair.to);
    var mk = HC.markets();
    var lines = ['1 ' + pair.from + ' = ' + fmtUnit(pf / pt, pair.to), '1 ' + pair.to + ' = ' + fmtUnit(pt / pf, pair.from)];
    if (mk.stale) lines.push(t('stale', { a: HC.fmtAge(Date.now() - mk.t) }));
    rate.textContent = lines.join(' · ');
  }

  HC.registerView('convert', {
    tab: 'more',
    onShow: function () {
      build();
      liveSyms();
      if (!eurTried && !ok(eurPerUsd)) loadEur();
      compute();
    },
    refresh: function () { eurTried = false; return loadEur(); }
  });
  HC.onMarkets(function () { if (built) { fillSelects(); compute(true); } });
  HC.onTicks(function (d) {
    if (built && HC.currentView() === 'convert' && (d[pair.from] != null || d[pair.to] != null)) compute(true);
  });
})();
