// Prueba del planificador con reloj simulado: node tools/test-sched.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const S = require('../js/sched.js');

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('ok', name); };
const flush = () => new Promise(r => setImmediate(r));

// Reloj y temporizador simulados: tick() avanza 1 s y ejecuta el bucle si hay temporizador
function harness(view = 'a') {
  let clock = 0, cb = null, created = 0, cleared = 0;
  const env = { view };
  const s = S.create({
    now: () => clock,
    setInterval: f => { cb = f; created++; return created; },
    clearInterval: () => { cb = null; cleared++; },
    currentView: () => env.view
  });
  return {
    s, env,
    tick: async (sec = 1) => { for (let i = 0; i < sec; i++) { clock += 1000; if (cb) cb(); await flush(); } },
    timers: () => ({ created, cleared, live: cb != null })
  };
}

await test('solo la vista visible; intervalo respetado', async () => {
  const h = harness('a');
  let runsA = 0, runsB = 0;
  h.s.schedule('a', async () => { runsA++; }, 10000, { views: ['a'] });
  h.s.schedule('b', async () => { runsB++; }, 10000, { views: ['b'] });
  await h.tick(25);
  assert.equal(runsA, 2);
  assert.equal(runsB, 0);
});

await test('al volver a la vista, lo caducado se refresca al momento (poke)', async () => {
  const h = harness('a');
  let runs = 0;
  h.s.schedule('x', async () => { runs++; }, 30000, { views: ['x'] });
  await h.tick(45);
  assert.equal(runs, 0);
  h.env.view = 'x';
  h.s.poke();
  await flush();
  assert.equal(runs, 1, 'caducado: inmediato');
  await h.tick(10);
  assert.equal(runs, 1, 'no repite antes del intervalo');
});

await test('pausa en segundo plano: sin temporizador; al volver, inmediato', async () => {
  const h = harness('a');
  let runs = 0;
  h.s.schedule('x', async () => { runs++; }, 5000, { views: ['a'] });
  await h.tick(6);
  assert.equal(runs, 1);
  h.s.setActive(false);
  assert.equal(h.timers().live, false, 'en segundo plano no queda ningún temporizador');
  await h.tick(60);
  assert.equal(runs, 1);
  h.s.setActive(true);
  await flush();
  assert.equal(runs, 2, 'al volver, refresco inmediato del dato caducado');
});

await test('nunca solapa dos ejecuciones de la misma tarea', async () => {
  const h = harness('a');
  let running = 0, max = 0, release;
  h.s.schedule('slow', () => {
    running++; max = Math.max(max, running);
    return new Promise(r => { release = () => { running--; r(); }; });
  }, 2000, { views: ['a'] });
  await h.tick(10);
  assert.equal(max, 1);
  assert.equal(h.s.busy('slow'), true);
  release();
  await flush();
  assert.equal(h.s.busy('slow'), false);
  // Reprogramar la misma clave mientras corre no la deja bloqueada
  h.s.schedule('slow', () => { running++; max = Math.max(max, running); return new Promise(r => { release = () => { running--; r(); }; }); }, 2000, { views: ['a'] });
  await h.tick(3);
  assert.equal(max, 1);
  release(); await flush();
});

await test('429: backoff exponencial; un éxito lo reinicia', async () => {
  const h = harness('a');
  let runs = 0, fail = true;
  h.s.schedule('r', async () => { runs++; if (fail) throw Object.assign(new Error('429'), { status: 429 }); }, 5000, { views: ['a'] });
  await h.tick(5); // 1.ª (falla) → espera 10 s
  assert.equal(runs, 1);
  await h.tick(9);
  assert.equal(runs, 1);
  await h.tick(2); // 2.ª (falla) → espera 20 s
  assert.equal(runs, 2);
  await h.tick(15);
  assert.equal(runs, 2);
  fail = false;
  await h.tick(4); // fin de la espera de 20 s
  assert.equal(runs, 3);
  await h.tick(5);
  assert.equal(runs, 4, 'tras el éxito vuelve al intervalo normal');
});

await test('contadores de 1 s solo con su vista; quitar tareas libera el temporizador', async () => {
  const h = harness('a');
  let ticks = 0;
  h.s.every('cd', () => { ticks++; }, ['a']);
  await h.tick(3);
  assert.equal(ticks, 3);
  h.env.view = 'b';
  await h.tick(3);
  assert.equal(ticks, 3);
  h.s.stopEvery('cd');
  assert.equal(h.timers().live, false);
  assert.equal(h.timers().created, h.timers().cleared, 'sin temporizadores colgando');
});

await test('touch: una carga manual cuenta como ejecución', async () => {
  const h = harness('a');
  let runs = 0;
  h.s.schedule('t', async () => { runs++; }, 10000, { views: ['a'] });
  await h.tick(8);
  h.s.touch('t');
  await h.tick(8);
  assert.equal(runs, 0);
  await h.tick(3);
  assert.equal(runs, 1);
});

await test('limited(): una tarea que captura su error también hace backoff', async () => {
  const h = harness('a');
  let runs = 0, lim = true;
  h.s.schedule('q', async () => { runs++; }, 5000, { views: ['a'], limited: () => lim });
  await h.tick(5); // 1.ª: datos en pausa → espera 10 s
  assert.equal(runs, 1);
  await h.tick(9);
  assert.equal(runs, 1);
  lim = false;
  await h.tick(2);
  assert.equal(runs, 2);
  await h.tick(5);
  assert.equal(runs, 3, 'sin pausa vuelve al intervalo normal');
});

console.log(`${n} pruebas correctas`);
