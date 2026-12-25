/* Calendario macro de EE. UU.: FOMC, IPC, empleo, PCE y PIB con fecha y hora en la zona del dispositivo y cuenta
 * atrás. Datos estáticos (js/data/macro2027.js), sin red. Tarjeta «Próximo evento» en Resumen. */
(function () {
  'use strict';
  var HC = window.HC, DATA = window.HC_MACRO;
  if (!HC) return;
  var t = HC.t, esc = HC.esc;

  HC.addStr({
    es: {
      'mac.title': 'Calendario macro', 'mac.desc': 'FOMC, IPC, empleo, PCE y PIB con cuenta atrás', 'mac.next': 'Próximo evento',
      'mac.card': 'Próximo evento macro', 'mac.open': 'Ver calendario', 'mac.filter': 'Tipos de evento',
      'mac.k.fomc': 'Decisión de tipos del FOMC', 'mac.k.fomcs': 'Reunión de estrategia del FOMC', 'mac.k.cpi': 'IPC (inflación)',
      'mac.k.nfp': 'Empleo (nóminas no agrícolas)', 'mac.k.pce': 'Inflación PCE', 'mac.k.gdp': 'PIB',
      'mac.f.fomc': 'FOMC', 'mac.f.cpi': 'IPC', 'mac.f.nfp': 'Empleo', 'mac.f.pce': 'PCE', 'mac.f.gdp': 'PIB',
      'mac.sep': 'Con proyecciones económicas', 'mac.strategy': 'Sin hora fija', 'mac.ref': 'Datos de {m}',
      'mac.gdp': '{q}.º trim. {y} · {e}', 'mac.e1': 'avance', 'mac.e2': 'segunda estimación', 'mac.e3': 'tercera estimación',
      'mac.today': 'Hoy', 'mac.tomorrow': 'Mañana', 'mac.yesterday': 'Ayer', 'mac.thisWeek': 'Esta semana', 'mac.nextWeek': 'Próxima semana',
      'mac.weekOf': 'Semana del {d}', 'mac.in': 'en {d}', 'mac.past': 'Pasado', 'mac.now': 'Ahora',
      'mac.showPast': 'Mostrar eventos pasados ({n})', 'mac.hidePast': 'Ocultar eventos pasados',
      'mac.none': 'Elige al menos un tipo de evento.', 'mac.empty': 'No quedan eventos en el calendario cargado.',
      'mac.note': 'Horas en tu zona ({tz}). Fechas oficiales publicadas para {y}; las del FOMC son provisionales hasta la reunión anterior. IPC, empleo, PCE y PIB se publican a las 8:30 de Nueva York; las decisiones del FOMC, a las 14:00.',
      'mac.allDay': 'todo el día', 'mac.also': 'A la vez: {l}'
    },
    en: {
      'mac.title': 'Macro calendar', 'mac.desc': 'FOMC, CPI, jobs, PCE and GDP with countdown', 'mac.next': 'Next event',
      'mac.card': 'Next macro event', 'mac.open': 'View calendar', 'mac.filter': 'Event types',
      'mac.k.fomc': 'FOMC rate decision', 'mac.k.fomcs': 'FOMC strategy meeting', 'mac.k.cpi': 'CPI (inflation)',
      'mac.k.nfp': 'Jobs report (nonfarm payrolls)', 'mac.k.pce': 'PCE inflation', 'mac.k.gdp': 'GDP',
      'mac.f.fomc': 'FOMC', 'mac.f.cpi': 'CPI', 'mac.f.nfp': 'Jobs', 'mac.f.pce': 'PCE', 'mac.f.gdp': 'GDP',
      'mac.sep': 'With economic projections', 'mac.strategy': 'No set time', 'mac.ref': '{m} data',
      'mac.gdp': 'Q{q} {y} · {e}', 'mac.e1': 'advance estimate', 'mac.e2': 'second estimate', 'mac.e3': 'third estimate',
      'mac.today': 'Today', 'mac.tomorrow': 'Tomorrow', 'mac.yesterday': 'Yesterday', 'mac.thisWeek': 'This week', 'mac.nextWeek': 'Next week',
      'mac.weekOf': 'Week of {d}', 'mac.in': 'in {d}', 'mac.past': 'Past', 'mac.now': 'Now',
      'mac.showPast': 'Show past events ({n})', 'mac.hidePast': 'Hide past events',
      'mac.none': 'Pick at least one event type.', 'mac.empty': 'No events left in the loaded calendar.',
      'mac.note': 'Times in your time zone ({tz}). Official dates published for {y}; FOMC dates are tentative until the previous meeting. CPI, jobs, PCE and GDP are released at 8:30 New York time; FOMC decisions at 14:00.',
      'mac.allDay': 'all day', 'mac.also': 'At the same time: {l}'
    }
  });

  var LOC = HC.LANG === 'en' ? 'en-GB' : 'es-ES';
  var FILTERS = ['fomc', 'cpi', 'nfp', 'pce', 'gdp'];
  var COLORS = { fomc: '#3b82f6', fomcs: '#3b82f6', cpi: '#f59e0b', nfp: '#22a55a', pce: '#a855f7', gdp: '#14b8a6' };

  // Hora de Nueva York → UTC. Horario de verano de EE. UU.: del 2.º domingo de marzo al 1.er domingo de noviembre
  // (los eventos son a las 8:30 o 14:00: nunca caen en la hora del cambio).
  function nthSunday(y, m, n) { var d = new Date(Date.UTC(y, m, 1)); var first = (7 - d.getUTCDay()) % 7 + 1; return first + (n - 1) * 7; }
  function etToUtc(ymd, h, mi) {
    var p = ymd.split('-').map(Number), y = p[0], m = p[1] - 1, d = p[2];
    var dstStart = nthSunday(y, 2, 2), dstEnd = nthSunday(y, 10, 1);
    var dst = (m > 2 && m < 10) || (m === 2 && d >= dstStart) || (m === 10 && d < dstEnd);
    return Date.UTC(y, m, d, h + (dst ? 4 : 5), mi);
  }

  var EVENTS = [];
  (function parse() {
    if (!DATA || !Array.isArray(DATA.events)) return;
    DATA.events.forEach(function (e) {
      var k = e[0], ymd = e[1];
      if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd) || !COLORS[k]) return;
      var allDay = k === 'fomcs';
      // Todo el día: mediodía LOCAL de esa fecha (conserva el día del calendario en cualquier zona horaria)
      var p = ymd.split('-').map(Number);
      var at = k === 'fomc' ? etToUtc(ymd, 14, 0) : allDay ? new Date(p[0], p[1] - 1, p[2], 12).getTime() : etToUtc(ymd, 8, 30);
      EVENTS.push({ k: k, f: k === 'fomcs' ? 'fomc' : k, ymd: ymd, at: at, allDay: allDay, ref: e[2] || '', x: e[3] || 0 });
    });
    // Mismo momento: FOMC, luego IPC/empleo, PIB antes que PCE
    var ord = { fomc: 0, fomcs: 0, cpi: 1, nfp: 2, gdp: 3, pce: 4 };
    EVENTS.sort(function (a, b) { return a.at - b.at || ord[a.k] - ord[b.k]; });
  })();

  var filt = FILTERS.slice(), showPast = false, built = false;
  try {
    var sf = JSON.parse(localStorage.getItem('hc-macf') || 'null');
    if (Array.isArray(sf)) filt = sf.filter(function (x) { return FILTERS.indexOf(x) >= 0; });
  } catch (e) { /* ignorar */ }

  // ---------- formato ----------
  function dayKey(d) { return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); }
  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
  function monday(d) { var s = startOfDay(d), wd = (s.getDay() + 6) % 7; s.setDate(s.getDate() - wd); return s; }
  function dayDiff(a, b) { return Math.round((startOfDay(a) - startOfDay(b)) / 86400000); }
  function fmt(d, o) { return new Intl.DateTimeFormat(LOC, o).format(d).replace(/\./g, ''); }
  function dayLabel(d, now) {
    var dd = dayDiff(d, now);
    if (dd === 0) return t('mac.today');
    if (dd === 1) return t('mac.tomorrow');
    if (dd === -1) return t('mac.yesterday');
    var s = fmt(d, { weekday: 'short', day: 'numeric', month: 'short' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  // Hoy/mañana + fecha; si no, día de la semana completo + fecha
  function whenLabel(d, now) {
    var dd = dayDiff(d, now), full = fmt(d, { day: 'numeric', month: 'long' });
    if (dd === 0 || dd === 1) return dayLabel(d, now) + ' · ' + full;
    var s = fmt(d, { weekday: 'long', day: 'numeric', month: 'long' });
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  function timeLabel(e) { return e.allDay ? t('mac.allDay') : fmt(new Date(e.at), { hour: '2-digit', minute: '2-digit' }); }
  function countdown(e, now) {
    var ms = e.at - now.getTime();
    if (e.allDay) {
      var dd = dayDiff(new Date(e.at), now);
      if (dd < 0) return t('mac.past');
      if (dd === 0) return t('mac.today');
      return t('mac.in', { d: dd + (HC.LANG === 'en' ? 'd' : ' d') });
    }
    if (ms <= 0) return ms > -3600000 ? t('mac.now') : t('mac.past');
    var s = Math.floor(ms / 1000), d = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), m = Math.floor(s % 3600 / 60), sec = s % 60;
    var sp = HC.LANG === 'en' ? '' : ' ', out;
    if (d > 0) out = d + sp + 'd ' + h + sp + 'h';
    else if (h > 0) out = h + sp + 'h ' + m + sp + 'min';
    else out = m + sp + 'min ' + sec + sp + 's';
    return t('mac.in', { d: out });
  }
  function isPast(e, now) { return e.allDay ? dayDiff(new Date(e.at), now) < 0 : e.at <= now.getTime() - 3600000; }
  function detail(e) {
    if (e.k === 'fomc') return e.x ? t('mac.sep') : '';
    if (e.k === 'fomcs') return t('mac.strategy');
    if (e.k === 'gdp') {
      var m = /^(\d{4})Q([1-4])$/.exec(e.ref);
      return m ? t('mac.gdp', { q: m[2], y: m[1], e: t('mac.e' + (e.x || 1)) }) : '';
    }
    var r = /^(\d{4})-(\d{2})$/.exec(e.ref);
    if (!r) return '';
    var mm = new Intl.DateTimeFormat(LOC, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(+r[1], +r[2] - 1, 15)));
    return t('mac.ref', { m: mm });
  }
  function upcoming(list, now) {
    for (var i = 0; i < list.length; i++) if (!isPast(list[i], now) && (list[i].allDay || list[i].at > now.getTime())) return i;
    return -1;
  }
  function tzName() { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { return ''; } }
  function dot(k) { return '<i class="mac-dot" style="background:' + COLORS[k] + '" aria-hidden="true"></i>'; }

  // Bloque «próximo evento» (vista y tarjeta de Resumen). Los que coinciden a la misma hora se citan debajo.
  function nextHtml(list, now) {
    var i = upcoming(list, now);
    if (i < 0) return '<p class="status">' + esc(t('mac.empty')) + '</p>';
    var e = list[i], same = [];
    for (var j = i + 1; j < list.length && list[j].at === e.at; j++) same.push(t('mac.k.' + list[j].k));
    var d = new Date(e.at), det = detail(e);
    return '<div class="mac-next-name">' + dot(e.k) + esc(t('mac.k.' + e.k)) + '</div>' +
      (det ? '<div class="mac-sub">' + esc(det) + '</div>' : '') +
      '<div class="mac-when">' + esc(whenLabel(d, now)) + ' · ' + esc(timeLabel(e)) + '</div>' +
      '<div class="big mac-cd" data-cd="' + i + '">' + esc(countdown(e, now)) + '</div>' +
      (same.length ? '<div class="mac-sub">' + esc(t('mac.also', { l: same.join(', ') })) + '</div>' : '');
  }

  // ---------- vista ----------
  function filtered() { return EVENTS.filter(function (e) { return filt.indexOf(e.f) >= 0; }); }
  function build() {
    if (built) return;
    built = true;
    HC.$('macro-body').innerHTML =
      '<article class="card mac-next" id="mac-next" aria-labelledby="mac-next-h"><h2 id="mac-next-h">' + esc(t('mac.next')) + '</h2><div id="mac-next-body"></div></article>' +
      '<div class="ind-chips mac-filters" id="mac-filters" role="group" aria-label="' + esc(t('mac.filter')) + '">' +
      FILTERS.map(function (f) {
        return '<button type="button" class="ind-chip" data-mf="' + f + '" aria-pressed="' + (filt.indexOf(f) >= 0) + '">' + dot(f) + esc(t('mac.f.' + f)) + '</button>';
      }).join('') + '</div>' +
      '<div id="mac-list"></div>' +
      '<p class="note">' + esc(t('mac.note', { tz: tzName() || '—', y: DATA ? DATA.year : '' })) + '</p>';
    HC.$('mac-filters').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mf]');
      if (!b) return;
      var f = b.dataset.mf, i = filt.indexOf(f);
      if (i >= 0) filt.splice(i, 1); else filt.push(f);
      b.setAttribute('aria-pressed', i < 0 ? 'true' : 'false');
      try { localStorage.setItem('hc-macf', JSON.stringify(filt)); } catch (er) { /* modo privado */ }
      HC.haptic('select');
      render();
    });
    HC.$('mac-list').addEventListener('click', function (e) {
      if (!e.target.closest('[data-past]')) return;
      showPast = !showPast;
      render();
    });
  }
  var lastDay = 0, lastNext = -2;
  function render() {
    if (!built) return;
    var now = new Date(), list = filtered();
    lastDay = dayKey(now);
    lastNext = upcoming(list, now);
    HC.$('mac-next-body').innerHTML = filt.length ? nextHtml(list, now) : '<p class="status">' + esc(t('mac.none')) + '</p>';
    var el = HC.$('mac-list');
    if (!filt.length) { el.innerHTML = ''; return; }
    var past = list.filter(function (e) { return isPast(e, now); }).length;
    var html = past ? '<button type="button" class="btn btn-2 mac-past-btn" data-past aria-expanded="' + showPast + '">' +
      esc(showPast ? t('mac.hidePast') : t('mac.showPast', { n: past })) + '</button>' : '';
    var thisMon = monday(now).getTime(), weekKey = null, open = false;
    list.forEach(function (e, idx) {
      var p = isPast(e, now);
      if (p && !showPast) return;
      var d = new Date(e.at), mon = monday(d).getTime();
      if (mon !== weekKey) {
        if (open) html += '</ul></section>';
        weekKey = mon;
        var wd = Math.round((mon - thisMon) / (7 * 86400000));
        var wl = wd === 0 ? t('mac.thisWeek') : wd === 1 ? t('mac.nextWeek') : t('mac.weekOf', { d: fmt(new Date(mon), { day: 'numeric', month: 'short', year: 'numeric' }) });
        html += '<section class="mac-week"><h3>' + esc(wl) + '</h3><ul class="mac-list">';
        open = true;
      }
      var det = detail(e), today = dayDiff(d, now) === 0;
      html += '<li class="mac-ev' + (p ? ' past' : '') + (today ? ' today' : '') + (idx === lastNext ? ' next' : '') + '">' +
        '<div class="mac-date"><b>' + esc(dayLabel(d, now)) + '</b><span>' + esc(timeLabel(e)) + '</span></div>' +
        '<div class="mac-what"><div class="mac-name">' + dot(e.k) + esc(t('mac.k.' + e.k)) + '</div>' +
        (det ? '<div class="mac-sub">' + esc(det) + '</div>' : '') + '</div>' +
        '<div class="mac-cd-s" data-cd="' + idx + '">' + esc(countdown(e, now)) + '</div></li>';
    });
    if (open) html += '</ul></section>';
    if (lastNext < 0 && !showPast) html += '<p class="status">' + esc(t('mac.empty')) + '</p>';
    el.innerHTML = html;
  }
  // Cuenta atrás: solo los textos, cada segundo con la vista (o Resumen) visible; cambio de día o de evento = repintar
  function tick() {
    var v = HC.currentView(), now = new Date();
    if (v === 'macro' && built) {
      var list = filtered();
      if (dayKey(now) !== lastDay || upcoming(list, now) !== lastNext) { HC.keepFocus(HC.$('macro-body'), render); return; }
      document.querySelectorAll('#view-macro [data-cd]').forEach(function (el) {
        var e = list[+el.dataset.cd];
        if (e) el.textContent = countdown(e, now);
      });
    } else if (v === 'summary') renderCard();
  }
  // Planificador central (un solo temporizador, parado en segundo plano)
  function startTimer() { HC.every('macro', tick, ['macro', 'summary']); }

  // ---------- tarjeta en Resumen ----------
  var cardNext = -2, cardDay = 0;
  function renderCard() {
    var body = document.querySelector('#card-macro .card-body');
    if (!body) return;
    var now = new Date(), i = upcoming(EVENTS, now);
    if (i === cardNext && dayKey(now) === cardDay) {
      var el = body.querySelector('[data-cd]');
      if (el && EVENTS[i]) el.textContent = countdown(EVENTS[i], now);
      return;
    }
    cardNext = i; cardDay = dayKey(now);
    body.innerHTML = nextHtml(EVENTS, now) +
      '<button type="button" class="btn btn-2 card-link" data-go="macro">' + esc(t('mac.open')) + ' <span aria-hidden="true">›</span></button>';
  }
  (function addCard() {
    var cards = document.querySelector('#view-summary .cards');
    if (!cards || !EVENTS.length) return;
    var a = document.createElement('article');
    a.className = 'card'; a.id = 'card-macro';
    a.innerHTML = '<h2>' + esc(t('mac.card')) + '</h2><div class="card-body"></div>';
    cards.appendChild(a);
    renderCard();
    startTimer();
  })();

  HC.registerView('macro', {
    home: 'more',
    onShow: function () { build(); render(); startTimer(); },
    refresh: function () { render(); return Promise.resolve(); }
  });
})();
