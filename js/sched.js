/* Planificador central (lo expone app.js como HC.schedule / HC.every). UN solo temporizador a 1 Hz que:
 *   - solo ejecuta las tareas de las vistas VISIBLES (opción views: lista de vistas o función);
 *   - se para con la app en segundo plano y, al volver o al cambiar de vista, ejecuta enseguida lo caducado (poke);
 *   - nunca solapa dos ejecuciones de la misma tarea (si la anterior sigue en marcha, espera);
 *   - ante un 429 (error con status 429, o la opción limited() cierta al acabar: las tareas que capturan sus errores
 *     y pintan la copia guardada) alarga el intervalo con backoff exponencial (tope 10 min).
 * Navegador: window.HCSched; Node: module.exports (lo usa tools/test-sched.mjs con reloj simulado). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HCSched = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function create(o) {
    o = o || {};
    var now = o.now || function () { return Date.now(); };
    var setI = o.setInterval || function (f, ms) { return setInterval(f, ms); };
    var clearI = o.clearInterval || function (id) { clearInterval(id); };
    var view = o.currentView || function () { return null; };
    var BACKOFF_MAX = 600000;
    var tasks = {}, ticks = {}, busy = {}, timer = null, active = o.active !== false;

    function visible(views) {
      if (!views) return true;
      if (typeof views === 'function') return !!views(view());
      return views.indexOf(view()) >= 0;
    }
    function ensureTimer() {
      var need = active && (Object.keys(tasks).length > 0 || Object.keys(ticks).length > 0);
      if (need && timer == null) timer = setI(loop, 1000);
      else if (!need && timer != null) { clearI(timer); timer = null; }
    }
    function run(k, tk) {
      busy[k] = true;
      tk.last = now();
      var p;
      try { p = Promise.resolve(tk.fn()); } catch (e) { p = Promise.reject(e); }
      function backoff() {
        tk.fails++;
        tk.until = now() + Math.min(BACKOFF_MAX, tk.ms * Math.pow(2, tk.fails));
      }
      function limited() { try { return !!(tk.limited && tk.limited()); } catch (e) { return false; } }
      return p.then(function () {
        if (limited()) backoff(); else { tk.fails = 0; tk.until = 0; }
      }, function (e) {
        if ((e && e.status === 429) || limited()) backoff();
      }).then(function () { delete busy[k]; });
    }
    function loop() {
      if (!active) return;
      var t = now();
      Object.keys(tasks).forEach(function (k) {
        var tk = tasks[k];
        if (busy[k] || !visible(tk.views) || t < tk.until) return;
        if (t - tk.last >= tk.ms) run(k, tk);
      });
      Object.keys(ticks).forEach(function (k) {
        var x = ticks[k];
        if (!visible(x.views)) return;
        try { x.fn(t); } catch (e) { /* un contador no tumba los demás */ }
      });
    }
    // fn devuelve una promesa. opts: { views, immediate, limited } (immediate: la primera vez corre ya; si no, tras ms;
    // limited(): ¿sus datos quedaron en pausa por límite?)
    function schedule(key, fn, ms, opts) {
      opts = opts || {};
      var prev = tasks[key];
      tasks[key] = { fn: fn, ms: Math.max(1000, ms), views: opts.views || null, limited: opts.limited || null, last: prev ? prev.last : (opts.immediate ? 0 : now()),
        fails: 0, until: 0 };
      ensureTimer();
      if (opts.immediate) loop();
    }
    function unschedule(key) { delete tasks[key]; ensureTimer(); }
    // Contador de 1 s (cuentas atrás): solo con su vista visible
    function every(key, fn, views) { ticks[key] = { fn: fn, views: views || null }; ensureTimer(); }
    function stopEvery(key) { delete ticks[key]; ensureTimer(); }
    // La tarea acaba de ejecutarse por otro camino (carga al abrir la vista): no repetir hasta dentro de ms
    function touch(key) { if (tasks[key]) tasks[key].last = now(); }
    function setActive(on) {
      on = !!on;
      if (on === active) return;
      active = on;
      ensureTimer();
      if (active) loop();
    }
    return {
      schedule: schedule, unschedule: unschedule, every: every, stopEvery: stopEvery, touch: touch,
      poke: loop, setActive: setActive,
      stats: function () { return { tasks: Object.keys(tasks).length, ticks: Object.keys(ticks).length, timer: timer != null, active: active }; },
      task: function (k) { return tasks[k] || null; },
      busy: function (k) { return !!busy[k]; }
    };
  }
  return { create: create };
});
