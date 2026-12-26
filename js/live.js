/* Tiempo real: UN solo WebSocket combinado para todo (tickers de 24 h de las monedas visibles y la vela en curso del
 * gráfico abierto). Cada vista declara lo que necesita con HC.live.want(dueño, streams); el socket suscribe la unión
 * (SUBSCRIBE/UNSUBSCRIBE sobre la misma conexión) y se cierra si nadie necesita nada o la app pasa a segundo plano.
 *   - Reconexión con backoff exponencial y jitter, rotando entre réplicas si una no llega a dar datos.
 *   - Latido: mensaje de control cada 20 s; si no llega nada en 30 s, se reconecta.
 *   - Respaldo transparente: si el socket no conecta (bloqueo regional, red), sondeo REST cada 7 s del mismo dato
 *     (js/data.js: «tickers» y «klines»), con los mismos eventos; al volver el socket, el sondeo se para.
 * Eventos (HC.live.on): { type: 'ticker', sym, c, o, h, l, q, E } y { type: 'kline', sym, tf, k: { t, o, h, l, c, q, x } }. */
(function () {
  'use strict';
  var HC = window.HC;
  if (!HC || !HC.data) return;

  var HOSTS = ['wss://stream.binance.com:9443', 'wss://stream.binance.com:443', 'wss://data-stream.binance.vision'];
  var MAX_STREAMS = 80, HEARTBEAT_MS = 20000, SILENCE_MS = 30000, POLL_MS = 7000, IDLE_CLOSE_MS = 60000;
  // El backoff solo vuelve a cero tras STABLE_MS con el socket dando datos (uno que acepta y corta enseguida no
  // provoca un bucle de reconexión de 1 s). Mensajes de control (SUBSCRIBE, UNSUBSCRIBE, latido): como mucho
  // CTL_MAX por segundo (el servidor admite 5 y corta la conexión si se pasan).
  var STABLE_MS = 30000, CTL_MAX = 4, CTL_WINDOW = 1000;
  var SYM_RE = /^[A-Z0-9]{1,15}$/, TF_RE = /^(1m|3m|5m|15m|30m|1h|2h|4h|6h|8h|12h|1d|3d|1w|1M)$/;

  var owners = {};          // dueño → [streams]
  var listeners = [];
  var ws = null, wsSubs = {}, hostIdx = 0, gotData = false;
  var active = true, mode = 'off'; // off | connecting | live | poll
  var fails = 0, lastMsg = 0, ctlId = 0, dataSince = 0, ctlSent = [];
  var tReconnect = null, tBeat = null, tPoll = null, tSync = null, tIdle = null;
  var pollBusy = false, BAD_KEY = 'hc-live-bad';
  var badSyms = (function () {
    try { var o = JSON.parse(localStorage.getItem(BAD_KEY) || 'null'); if (o && o.t > Date.now() - 86400000 && o.s) return o.s; } catch (e) { /* ignorar */ }
    return {};
  })();
  function saveBad() { try { localStorage.setItem(BAD_KEY, JSON.stringify({ t: Date.now(), s: badSyms })); } catch (e) { /* modo privado */ } } // símbolos sin par (aprendidos en el sondeo REST)
  var stats = { opened: 0, msgs: 0, polls: 0 };

  function tickerStream(sym) { return SYM_RE.test(sym) ? sym.toLowerCase() + 'usdt@miniTicker' : null; }
  function klineStream(sym, tf) { return SYM_RE.test(sym) && TF_RE.test(tf) ? sym.toLowerCase() + 'usdt@kline_' + tf : null; }
  function desired() {
    var set = {}, out = [];
    Object.keys(owners).forEach(function (o) { owners[o].forEach(function (s) { if (!set[s] && out.length < MAX_STREAMS) { set[s] = 1; out.push(s); } }); });
    return out;
  }
  function emit(ev) { listeners.forEach(function (fn) { try { fn(ev); } catch (e) { /* un oyente no tumba a los demás */ } }); }

  // ---------- mensajes ----------
  function onTicker(d) {
    var s = String(d.s || '');
    if (!/USDT$/.test(s)) return;
    var c = +d.c, o = +d.o;
    if (!(c > 0)) return;
    emit({ type: 'ticker', sym: s.slice(0, -4), c: c, o: o > 0 ? o : null, h: +d.h || null, l: +d.l || null, q: +d.q || null, E: +d.E || Date.now() });
  }
  function onKline(k) {
    var s = String(k.s || '');
    if (!/USDT$/.test(s) || !k.i) return;
    emit({ type: 'kline', sym: s.slice(0, -4), tf: k.i, k: { t: +k.t, o: +k.o, h: +k.h, l: +k.l, c: +k.c, q: +k.q, x: !!k.x } });
  }
  function onMessage(e) {
    lastMsg = Date.now();
    stats.msgs++;
    var m;
    try { m = JSON.parse(e.data); } catch (er) { return; }
    if (!m) return;
    if (m.stream && m.data) {
      if (!gotData) { gotData = true; dataSince = Date.now(); }
      if (mode !== 'live') { mode = 'live'; stopPoll(); }
      if (m.data.e === '24hrMiniTicker') onTicker(m.data);
      else if (m.data.e === 'kline' && m.data.k) onKline(m.data.k);
    } else if (m.id != null && Array.isArray(m.result)) {
      // Respuesta al latido: el socket está vivo aunque no haya datos (p. ej. un par sin operaciones)
      if (!gotData) { gotData = true; dataSince = Date.now(); if (mode !== 'live') { mode = 'live'; stopPoll(); } }
    }
  }

  // ---------- socket ----------
  function clearT(name) {
    if (name === 'reconnect' && tReconnect) { clearTimeout(tReconnect); tReconnect = null; }
    if (name === 'beat' && tBeat) { clearInterval(tBeat); tBeat = null; }
    if (name === 'sync' && tSync) { clearTimeout(tSync); tSync = null; }
    if (name === 'idle' && tIdle) { clearTimeout(tIdle); tIdle = null; }
  }
  // graceful: primero se cancelan las suscripciones y se cierra al confirmarlo (o a los 800 ms): así no llegan datos
  // con el cierre ya pedido. Un socket que se está cerrando se corta del todo antes de abrir otro.
  var closing = null;
  function hardClose(w) {
    w.onopen = w.onmessage = w.onclose = w.onerror = null;
    try { w.close(1000); } catch (e) { /* ya cerrado */ }
  }
  function finishClosing() { if (closing) { clearTimeout(closing.t); hardClose(closing.w); closing = null; } }
  function closeSocket(graceful) {
    clearT('beat'); clearT('sync');
    finishClosing();
    if (ws) {
      var w = ws, subs = Object.keys(wsSubs); ws = null;
      if (graceful && w.readyState === 1 && subs.length) {
        var id = ++ctlId;
        w.onopen = w.onclose = w.onerror = null;
        w.onmessage = function (e) { if (String(e.data).indexOf('"id":' + id) >= 0) finishClosing(); };
        try { w.send(JSON.stringify({ method: 'UNSUBSCRIBE', params: subs, id: id })); } catch (e) { /* se corta abajo */ }
        closing = { w: w, t: setTimeout(finishClosing, 800) };
      } else hardClose(w);
    }
    wsSubs = {};
  }
  function send(o) {
    if (ws && ws.readyState === 1) {
      try { ws.send(JSON.stringify(o)); ctlSent.push(Date.now()); return true; } catch (e) { /* se reconectará */ }
    }
    return false;
  }
  // Huecos libres en la ventana de control (y ms hasta que se libere el siguiente)
  function ctlFree() {
    var t = Date.now();
    ctlSent = ctlSent.filter(function (x) { return t - x < CTL_WINDOW; });
    return { n: CTL_MAX - ctlSent.length, wait: ctlSent.length ? CTL_WINDOW - (t - ctlSent[0]) + 20 : 0 };
  }
  function connect() {
    clearT('reconnect');
    var want = desired();
    if (!active || !want.length || typeof WebSocket === 'undefined') { if (typeof WebSocket === 'undefined') startPoll(); return; }
    closeSocket(); // nunca más de un socket
    gotData = false; ctlSent = [];
    if (mode !== 'poll') mode = 'connecting';
    var url = HOSTS[hostIdx] + '/stream?streams=' + want.join('/');
    var w;
    try { w = new WebSocket(url); } catch (e) { scheduleReconnect(); return; }
    ws = w;
    stats.opened++;
    want.forEach(function (s) { wsSubs[s] = 1; });
    w.onopen = function () {
      lastMsg = Date.now();
      send({ method: 'LIST_SUBSCRIPTIONS', id: ++ctlId });
      clearT('beat');
      tBeat = setInterval(function () {
        if (!ws) return;
        if (Date.now() - lastMsg > SILENCE_MS) { closeSocket(); scheduleReconnect(); return; }
        if (ctlFree().n > 0) send({ method: 'LIST_SUBSCRIPTIONS', id: ++ctlId }); // sin hueco: el siguiente latido
      }, HEARTBEAT_MS);
      syncSubs();
    };
    w.onmessage = onMessage;
    w.onerror = function () { /* llega también onclose */ };
    w.onclose = function () {
      if (ws !== w) return;
      ws = null; wsSubs = {};
      clearT('beat');
      scheduleReconnect();
    };
  }
  function scheduleReconnect() {
    if (!active || !desired().length) { mode = 'off'; return; }
    // Una réplica que no llegó a dar datos: probar la siguiente
    if (!gotData) hostIdx = (hostIdx + 1) % HOSTS.length;
    else if (Date.now() - dataSince >= STABLE_MS) fails = 0; // estuvo estable: empezar de nuevo
    gotData = false;
    fails++;
    if (fails >= 2) startPoll();
    else if (mode !== 'poll') mode = 'connecting';
    var base = Math.min(fails >= 2 ? 60000 : 30000, 1000 * Math.pow(2, fails - 1));
    var delay = Math.round(base * (0.7 + Math.random() * 0.6));
    clearT('reconnect');
    tReconnect = setTimeout(connect, delay);
  }
  // Ajusta las suscripciones del socket abierto a la unión deseada (un mensaje por cambio, agrupado)
  function syncSubs() {
    clearT('sync');
    if (!ws || ws.readyState !== 1) return;
    var want = desired(), set = {}, add = [], del = [];
    want.forEach(function (s) { set[s] = 1; if (!wsSubs[s]) add.push(s); });
    Object.keys(wsSubs).forEach(function (s) { if (!set[s]) del.push(s); });
    var need = (del.length ? 1 : 0) + (add.length ? 1 : 0), free = ctlFree();
    if (need && free.n < need) { tSync = setTimeout(syncSubs, Math.max(50, free.wait)); return; } // sin hueco: luego, con el estado de entonces
    if (del.length && send({ method: 'UNSUBSCRIBE', params: del, id: ++ctlId })) del.forEach(function (s) { delete wsSubs[s]; });
    if (add.length && send({ method: 'SUBSCRIBE', params: add, id: ++ctlId })) add.forEach(function (s) { wsSubs[s] = 1; });
  }

  // ---------- respaldo: sondeo REST ----------
  function stopPoll() { if (tPoll) { clearTimeout(tPoll); tPoll = null; } if (mode === 'poll') mode = ws ? 'connecting' : 'off'; }
  function startPoll() {
    mode = 'poll';
    if (tPoll || pollBusy) return;
    pollOnce();
  }
  function pollOnce() {
    tPoll = null;
    if (!active || mode !== 'poll' || pollBusy) return;
    var want = desired();
    if (!want.length) { mode = 'off'; return; }
    stats.polls++;
    var syms = [], kl = [];
    want.forEach(function (s) {
      var m = /^([a-z0-9]+)usdt@miniTicker$/.exec(s);
      if (m) { syms.push(m[1].toUpperCase()); return; }
      var k = /^([a-z0-9]+)usdt@kline_(\w+)$/.exec(s);
      if (k) kl.push({ sym: k[1].toUpperCase(), tf: k[2] });
    });
    var jobs = [];
    pollBusy = true;
    if (syms.length) {
      var nBad = Object.keys(badSyms).length;
      jobs.push(HC.data.get('tickers', { syms: syms, bad: badSyms }).then(function (r) {
        if (Object.keys(badSyms).length !== nBad) saveBad();
        r.v.forEach(function (x) { onTicker({ s: x.s, c: x.c, o: x.o, h: x.h, l: x.l, q: x.q, E: x.E || Date.now() }); });
      }, function () { /* el siguiente sondeo reintenta */ }));
    }
    kl.forEach(function (x) {
      jobs.push(HC.data.get('klines', { sym: x.sym, tf: x.tf, limit: 2 }, { force: true }).then(function (r) {
        var now = Date.now();
        (Array.isArray(r.v) ? r.v : []).forEach(function (row) {
          emit({ type: 'kline', sym: x.sym, tf: x.tf, k: { t: +row[0], o: +row[1], h: +row[2], l: +row[3], c: +row[4], q: +row[7], x: +row[6] < now } });
        });
      }, function () { /* ídem */ }));
    });
    Promise.all(jobs).then(function () {
      pollBusy = false;
      if (active && mode === 'poll' && !tPoll) tPoll = setTimeout(pollOnce, POLL_MS);
    });
  }

  // ---------- API ----------
  function update() {
    var want = desired();
    clearT('idle');
    if (!active) return;
    if (!want.length) {
      // Sin nadie que lo necesite: cerrar tras 1 min (ir y volver entre vistas no reabre el socket; en segundo plano se
      // cierra al momento). Mientras tanto, sin suscripciones: no llegan datos que nadie mira.
      if (ws && ws.readyState === 1 && !tSync) tSync = setTimeout(syncSubs, 150);
      tIdle = setTimeout(function () { tIdle = null; if (!desired().length) { closeSocket(true); clearT('reconnect'); stopPoll(); mode = 'off'; } }, IDLE_CLOSE_MS);
      return;
    }
    if (ws && ws.readyState === 1) { if (!tSync) tSync = setTimeout(syncSubs, 150); }
    else if (!ws && !tReconnect) connect();
    if (mode === 'poll' && !tPoll && !pollBusy) pollOnce();
  }
  function want(owner, streams) {
    var list = (streams || []).filter(Boolean);
    var prev = owners[owner] ? owners[owner].join('|') : '';
    if (list.length) owners[owner] = list; else delete owners[owner];
    if ((owners[owner] ? owners[owner].join('|') : '') !== prev) update();
  }
  function setActive(on) {
    on = !!on;
    if (on === active) return;
    active = on;
    if (!on) {
      closeSocket(false); clearT('reconnect'); clearT('idle'); // en segundo plano, cierre directo: el cierre «con cortesía» dejaba en consola «Ping received after close»
      if (tPoll) { clearTimeout(tPoll); tPoll = null; }
      mode = 'off';
    } else {
      fails = 0;
      if (desired().length) connect();
    }
  }

  HC.live = {
    want: want, on: function (fn) { listeners.push(fn); }, setActive: setActive,
    tickerStream: tickerStream, klineStream: klineStream,
    state: function () { return mode; },
    lastMsg: function () { return lastMsg; },
    stats: function () {
      return { mode: mode, socket: ws ? 1 : 0, readyState: ws ? ws.readyState : null, streams: Object.keys(wsSubs).length,
        wanted: desired().length, opened: stats.opened, msgs: stats.msgs, polls: stats.polls, host: hostIdx,
        timers: [tReconnect, tBeat, tPoll, tSync, tIdle, closing && closing.t].filter(Boolean).length };
    },
    // Solo para pruebas: forzar el respaldo REST (como si el socket estuviera bloqueado)
    _forcePoll: function () { HOSTS = ['wss://invalid.invalid']; hostIdx = 0; closeSocket(); fails = 1; scheduleReconnect(); }
  };
})();
