// Prueba rápida de los indicadores con valores conocidos: node tools/test-indicators.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const I = require('../js/indicators.js');

const near = (a, b, tol, msg) => assert.ok(a != null && Math.abs(a - b) <= tol, `${msg}: ${a} ≠ ${b}`);
let n = 0;
const test = (name, fn) => { fn(); n++; console.log('ok', name); };

const lin = Array.from({ length: 300 }, (_, i) => i + 1); // 1, 2, 3…

test('SMA', () => {
  const s = I.sma([1, 2, 3, 4, 5, 6], 3);
  assert.deepEqual(s, [null, null, 2, 3, 4, 5]);
  const s200 = I.sma(lin, 200);
  assert.equal(s200[198], null);
  near(s200[199], 100.5, 1e-9, 'SMA200 de 1..200');
});

test('EMA', () => {
  // Sembrada con la SMA: en una serie lineal va siempre (n − 1)/2 por detrás
  const e = I.ema(lin, 21);
  assert.equal(e[19], null);
  for (const i of [20, 50, 299]) near(e[i], lin[i] - 10, 1e-9, `EMA21[${i}]`);
  // Valor a mano: [2, 4, 6] n = 2 → semilla 3, luego 6·2/3 + 3/3 = 5
  assert.deepEqual(I.ema([2, 4, 6], 2), [null, 3, 5]);
});

test('Bollinger (20, 2)', () => {
  const b = I.bollinger(lin.slice(0, 20), 20, 2);
  const sd = Math.sqrt((20 * 20 - 1) / 12); // desviación poblacional de 1..20
  near(b.mid[19], 10.5, 1e-9, 'media');
  near(b.up[19], 10.5 + 2 * sd, 1e-9, 'banda superior');
  near(b.lo[19], 10.5 - 2 * sd, 1e-9, 'banda inferior');
  const flat = I.bollinger(Array(25).fill(7), 20, 2);
  assert.equal(flat.up[24], 7);
});

test('RSI 14 (ejemplo clásico de Wilder)', () => {
  const c = [44.34, 44.09, 44.15, 43.61, 44.33, 44.83, 45.10, 45.42, 45.84, 46.08, 45.89, 46.03, 45.61, 46.28, 46.28,
    46.00, 46.03, 46.41, 46.22, 45.64, 46.21, 46.25, 45.71, 46.45, 45.78, 45.35, 44.03, 44.18, 44.22, 44.57, 43.42,
    42.66, 43.13];
  const want = [70.53, 66.32, 66.55, 69.41, 66.36, 57.97, 62.93, 63.26, 56.06, 62.38, 54.71, 50.42, 39.99, 41.46,
    41.87, 45.46, 37.30, 33.08, 37.77];
  const r = I.rsi(c, 14);
  assert.equal(r[13], null);
  // Los valores publicados salen de cierres con 4 decimales: con estos de 2 hay ±0,1 de diferencia
  want.forEach((w, k) => near(r[14 + k], w, 0.1, `RSI[${14 + k}]`));
  // A mano, n = 2: diferencias +1, −1 → 50; luego +1 → subida 0,75, bajada 0,25 → RS 3 → 75
  assert.deepEqual(I.rsi([1, 2, 1, 2], 2), [null, null, 50, 75]);
  assert.equal(I.rsi(lin.slice(0, 30), 14)[29], 100);
  assert.equal(I.rsi(Array(30).fill(5), 14)[29], 50);
});

test('MACD (12, 26, 9)', () => {
  // Serie lineal: EMA12 = t − 5,5 y EMA26 = t − 12,5 → MACD = 7 exacto, señal 7, histograma 0
  const m = I.macd(lin, 12, 26, 9);
  assert.equal(m.macd[24], null);
  near(m.macd[25], 7, 1e-9, 'línea');
  assert.equal(m.signal[32], null);
  near(m.signal[33], 7, 1e-9, 'señal');
  near(m.hist[299], 0, 1e-9, 'histograma');
  // Con datos reales: coincide con la definición (EMA12 − EMA26, señal = EMA9 de la línea)
  const px = Array.from({ length: 120 }, (_, i) => 100 + 10 * Math.sin(i / 7) + i / 5);
  const mm = I.macd(px, 12, 26, 9), e12 = I.ema(px, 12), e26 = I.ema(px, 26);
  near(mm.macd[80], e12[80] - e26[80], 1e-9, 'línea real');
  near(mm.hist[80], mm.macd[80] - mm.signal[80], 1e-12, 'histograma real');
});

test('Mayor caída', () => {
  near(I.maxDrawdown([100, 120, 90, 130, 117]), -25, 1e-9, 'drawdown');
  assert.equal(I.maxDrawdown([1, 2, 3]), 0);
});

test('Juego completo y recálculo de la última vela (en vivo)', () => {
  const px = Array.from({ length: 400 }, (_, i) => 100 + 10 * Math.sin(i / 9) + i / 7 + ((i * 7919) % 13) / 5);
  const s = I.suite(px);
  const keys = ['sma50', 'sma200', 'ema21', 'bbUp', 'bbMid', 'bbLo', 'rsi', 'macd', 'signal', 'hist'];
  // Igual que las funciones sueltas
  near(s.sma200[399], I.sma(px, 200)[399], 1e-9, 'sma200');
  near(s.rsi[399], I.rsi(px, 14)[399], 1e-9, 'rsi');
  near(s.hist[399], I.macd(px, 12, 26, 9).hist[399], 1e-9, 'hist');
  // Varios ticks de la vela en curso: el recálculo incremental coincide con el completo
  for (const last of [131.5, 99.2, 140.01, px[399]]) {
    const c = px.slice(); c[399] = last;
    I.suiteLast(s, c);
    const f = I.suite(c);
    for (const k of keys) near(s[k][399], f[k][399], 1e-9, `${k} con cierre ${last}`);
    for (const k of keys) assert.equal(s[k][398], f[k][398], `${k}[398] intacto`);
  }
  // Pocas velas (calentamiento): mismo resultado que el completo
  const few = px.slice(0, 30), sf = I.suite(few); few[29] = 1;
  I.suiteLast(sf, few);
  const ff = I.suite(few);
  for (const k of keys) { if (ff[k][29] == null) assert.equal(sf[k][29], null, k); else near(sf[k][29], ff[k][29], 1e-9, `${k} con 30 velas`); }
});

console.log(`${n} pruebas correctas`);
