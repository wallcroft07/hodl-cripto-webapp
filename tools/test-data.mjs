// Prueba de la capa de datos con fetch simulado: node tools/test-data.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const D = require('../js/data.js');

let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('ok', name); };

// Respuesta mínima compatible con lo que usa fetchJson
const res = (status, body) => ({ ok: status >= 200 && status < 300, status, json: async () => body, headers: { get: () => null } });
// fetch simulado: routes = [[regex, handler(url, init)]]; apunta cada URL pedida
function fakeFetch(routes) {
  const calls = [];
  const f = (url, init) => {
    calls.push(url);
    for (const [re, h] of routes) if (re.test(url)) return Promise.resolve().then(() => h(url, init));
    return Promise.reject(new TypeError('Failed to fetch'));
  };
  f.calls = calls;
  return f;
}
function memStorage() {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), m };
}
const GLOBAL_PUBLIC = { data: { total_market_cap: { usd: 3e12 }, total_volume: { usd: 1e11 }, market_cap_change_percentage_24h_usd: 1.5,
  market_cap_percentage: { btc: 55, eth: 12 } } };
const GLOBAL_BACKEND = { cap: 3.1e12, vol: 1.1e11, ch: 2, btc: 56, eth: 11 };

await test('API_BASE: solo https, sin credenciales ni query; sin barra final', () => {
  assert.equal(D.validApiBase(''), '');
  assert.equal(D.validApiBase('http://x.example'), '');
  assert.equal(D.validApiBase('javascript:alert(1)'), '');
  assert.equal(D.validApiBase('https://u:p@x.example'), '');
  assert.equal(D.validApiBase('https://x.example/?a=1'), '');
  assert.equal(D.validApiBase('https://x.example/#a'), '');
  assert.equal(D.validApiBase('https://x.example/'), 'https://x.example');
  assert.equal(D.validApiBase('https://x.example/base/'), 'https://x.example/base');
  assert.ok(D.create({ apiBase: 'http://x.example', fetch: fakeFetch([]) }).apiBase() === '');
});

await test('sin API_BASE: solo la fuente pública', async () => {
  const f = fakeFetch([[/coingecko\.com\/api\/v3\/global/, () => res(200, GLOBAL_PUBLIC)]]);
  const d = D.create({ fetch: f, storage: memStorage() });
  const r = await d.get('global');
  assert.equal(r.v.cap, 3e12);
  assert.equal(r.stale, false);
  assert.equal(f.calls.length, 1);
  assert.ok(!f.calls.some(u => /\/api\/webapp\//.test(u)));
  assert.equal(d.origin('global'), 'public');
});

await test('backend ok: se usa y no se toca la fuente pública', async () => {
  const f = fakeFetch([
    [/^https:\/\/be\.example\/api\/webapp\/global$/, () => res(200, GLOBAL_BACKEND)],
    [/coingecko/, () => { throw new Error('no debería pedirse'); }]
  ]);
  const d = D.create({ fetch: f, storage: memStorage(), apiBase: 'https://be.example/' });
  const r = await d.get('global');
  assert.equal(r.v.cap, 3.1e12);
  assert.equal(d.origin('global'), 'backend');
  assert.deepEqual(f.calls, ['https://be.example/api/webapp/global']);
});

await test('backend caído (5xx, red, respuesta no válida) → fuente pública', async () => {
  for (const backend of [() => res(502, {}), () => Promise.reject(new TypeError('Failed to fetch')), () => res(200, { nada: 1 })]) {
    const f = fakeFetch([[/be\.example/, backend], [/coingecko\.com\/api\/v3\/global/, () => res(200, GLOBAL_PUBLIC)]]);
    const d = D.create({ fetch: f, storage: memStorage(), apiBase: 'https://be.example' });
    const r = await d.get('global');
    assert.equal(r.v.cap, 3e12);
    assert.equal(d.origin('global'), 'public');
    assert.equal(f.calls.length, 2);
  }
});

await test('backend que no responde: plazo corto y cae a la pública', async () => {
  const f = fakeFetch([
    [/be\.example/, (url, init) => new Promise((resolve, reject) => {
      init.signal.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
    })],
    [/coingecko\.com\/api\/v3\/global/, () => res(200, GLOBAL_PUBLIC)]
  ]);
  const d = D.create({ fetch: f, storage: memStorage(), apiBase: 'https://be.example', backendTimeout: 60 });
  const t0 = Date.now();
  const r = await d.get('global');
  assert.equal(r.v.cap, 3e12);
  assert.ok(Date.now() - t0 < 2000, 'el plazo del backend debe ser corto');
  assert.equal(d.origin('global'), 'public');
});

await test('ttl: dentro del plazo sin red; caducado, a la red; fallo → copia marcada', async () => {
  let clock = 1_000_000, fail = false;
  const f = fakeFetch([[/coingecko\.com\/api\/v3\/global/, () => (fail ? res(503, {}) : res(200, GLOBAL_PUBLIC))]]);
  const storage = memStorage();
  const d = D.create({ fetch: f, storage, now: () => clock });
  await d.get('global');
  clock += 60_000;
  const r2 = await d.get('global');
  assert.equal(f.calls.length, 1, 'dentro del ttl no hay red');
  assert.equal(r2.stale, false);
  clock += 120_000;
  await d.get('global');
  assert.equal(f.calls.length, 2, 'caducado: a la red');
  assert.ok(storage.m.has('hc:global'), 'la copia se guarda en localStorage');
  fail = true;
  clock += 200_000;
  const r4 = await d.get('global');
  assert.equal(r4.stale, true);
  assert.equal(r4.v.cap, 3e12);
  // Otra instancia (recarga de la página) parte de la copia guardada
  const d2 = D.create({ fetch: fakeFetch([]), storage, now: () => clock });
  const r5 = await d2.get('global');
  assert.equal(r5.stale, true);
  // force: salta la cache aunque esté fresca
  fail = false;
  const before = f.calls.length;
  await d.get('global', null, { force: true });
  await d.get('global', null, { force: true });
  assert.equal(f.calls.length, before + 2);
});

await test('sin solapes: peticiones simultáneas del mismo dato = una sola', async () => {
  let release;
  const gate = new Promise(r => { release = r; });
  const f = fakeFetch([[/coingecko\.com\/api\/v3\/global/, () => gate.then(() => res(200, GLOBAL_PUBLIC))]]);
  const d = D.create({ fetch: f, storage: memStorage() });
  const ps = [d.get('global'), d.get('global', null, { force: true }), d.get('global')];
  assert.equal(d.busy('global'), true);
  release();
  const out = await Promise.all(ps);
  assert.equal(f.calls.length, 1);
  out.forEach(r => assert.equal(r.v.cap, 3e12));
  assert.equal(d.busy('global'), false);
});

await test('429: pausa con backoff sin volver a pedir; se reanuda al pasar', async () => {
  let clock = 5_000_000, status = 429;
  const f = fakeFetch([[/coingecko\.com\/api\/v3\/global/, () => res(status, status === 200 ? GLOBAL_PUBLIC : {})]]);
  const d = D.create({ fetch: f, storage: memStorage(), now: () => clock });
  await assert.rejects(d.get('global'), e => e.status === 429);
  clock += 5_000;
  await assert.rejects(d.get('global', null, { force: true }), e => e.cooling === true);
  assert.equal(f.calls.length, 1, 'durante la pausa no hay red');
  clock += 20_000;
  await assert.rejects(d.get('global'), e => e.status === 429);
  assert.equal(f.calls.length, 2);
  clock += 20_000; // segunda pausa = 30 s: aún dentro
  await assert.rejects(d.get('global'));
  assert.equal(f.calls.length, 2);
  status = 200;
  clock += 20_000;
  const r = await d.get('global');
  assert.equal(r.v.cap, 3e12);
  assert.equal(f.calls.length, 3);
});

await test('datos con parámetros: claves y rutas propias', async () => {
  const f = fakeFetch([
    [/be\.example\/api\/webapp\/coin\?id=ethereum$/, () => res(502, {})],
    [/api\/v3\/coins\/ethereum\?/, () => res(200, { id: 'ethereum', symbol: 'eth', name: 'Ethereum', market_data: { current_price: { usd: 3000 }, market_cap: { usd: 3.6e11 } } })]
  ]);
  const storage = memStorage();
  const d = D.create({ fetch: f, storage, apiBase: 'https://be.example' });
  const r = await d.get('coin', { id: 'ethereum' });
  assert.equal(r.v.sym, 'ETH');
  assert.equal(r.v.price, 3000);
  assert.ok(storage.m.has('hc:coin:ethereum'));
  assert.equal(d.origin('coin:ethereum'), 'public');
});

await test('tickers: un símbolo inexistente se aísla partiendo la lista', async () => {
  const f = fakeFetch([[/api\.binance\.com\/api\/v3\/ticker\/24hr/, url => {
    const list = JSON.parse(decodeURIComponent(url.split('symbols=')[1]));
    if (list.includes('ZZZUSDT')) return res(400, { code: -1121 });
    return res(200, list.map(s => ({ symbol: s, lastPrice: '2', openPrice: '1', highPrice: '2', lowPrice: '1', quoteVolume: '9', closeTime: 1 })));
  }]]);
  const d = D.create({ fetch: f, storage: memStorage() });
  const bad = {};
  const r = await d.get('tickers', { syms: ['BTC', 'ETH', 'ZZZ', 'SOL'], bad });
  assert.deepEqual(r.v.map(x => x.s).sort(), ['BTCUSDT', 'ETHUSDT', 'SOLUSDT']);
  assert.deepEqual(bad, { ZZZ: 1 });
  const calls = f.calls.length;
  await d.get('tickers', { syms: ['BTC', 'ETH', 'ZZZ', 'SOL'], bad });
  assert.equal(f.calls.length, calls + 1, 'con el inexistente apuntado, una sola petición');
});

await test('tabla: todo dato con fuente pública y ttl; rutas del backend relativas', () => {
  const d = D.create({ fetch: fakeFetch([]) });
  const tab = d.table();
  assert.ok(tab.length >= 20);
  for (const e of tab) {
    assert.ok(typeof e.key === 'string');
    assert.ok(e.ttl >= 0);
  }
  for (const k of ['markets', 'global', 'fng', 'funding', 'coin', 'netFees', 'drvTable', 'klines']) assert.ok(tab.some(e => e.key === k), k);
});

await test('429 sin CORS (fallo de red sin status): pausa del host para todos sus datos', async () => {
  let clock = 9_000_000, down = false;
  const f = fakeFetch([[/coingecko\.com\/api\/v3\/global/, () => { if (down) throw new TypeError('Failed to fetch'); return res(200, GLOBAL_PUBLIC); }]]);
  const d = D.create({ fetch: f, storage: memStorage(), now: () => clock });
  await d.get('global');
  down = true; clock += 30_000;
  const r = await d.get('global', null, { force: true }); // respondió hace poco: el fallo cuenta como límite
  assert.equal(r.stale, true);
  assert.equal(r.err.status, 429);
  assert.equal(d.cooling(['global']), true);
  const n0 = f.calls.length;
  await assert.rejects(d.get('coin', { id: 'bitcoin' }), e => e.status === 429); // mismo host: sin red
  assert.equal(f.calls.length, n0);
  clock += 200_000; // pausa adivinada con tope de 2 min
  assert.equal(d.cooling(['global']), false);
  down = false;
  const r2 = await d.get('global', null, { force: true });
  assert.equal(r2.stale, false);
});

await test('fallo de red sin status en una réplica de contado: no es límite (puede ser el 400 de un par)', async () => {
  let clock = 1_000_000;
  const f = fakeFetch([[/api\.binance\.com\/api\/v3\/ping/, () => res(200, {})], [/api\.binance\.com\/api\/v3\/klines/, () => { throw new TypeError('Failed to fetch'); }]]);
  const d = D.create({ fetch: f, storage: memStorage(), now: () => clock });
  for (let i = 0; i < 3; i++) await assert.rejects(d.get('klines', { sym: 'NOPE', tf: '1h', limit: 2 }, { force: true }), e => e.status === 400);
});

await test('clean: enlaces e imágenes solo http(s), también desde el backend', async () => {
  const bad = { id: 'bitcoin', sym: 'BTC', name: 'Bitcoin', img: 'javascript:alert(1)', web: 'javascript:alert(document.domain)',
    explorer: 'data:text/html,x', x: 'a b', cats: ['ok', 3] };
  const f = fakeFetch([[/be\.example\/api\/webapp\/coin/, () => res(200, bad)],
    [/be\.example\/api\/webapp\/markets/, () => res(200, { coins: [{ id: 'x', sym: 'X', img: 'javascript:1' }] })]]);
  const d = D.create({ fetch: f, storage: memStorage(), apiBase: 'https://be.example' });
  const r = await d.get('coin', { id: 'bitcoin' });
  assert.equal(r.v.web, null); assert.equal(r.v.explorer, null); assert.equal(r.v.img, ''); assert.equal(r.v.x, null);
  assert.deepEqual(r.v.cats, ['ok']);
  const m = await d.get('markets');
  assert.equal(m.v.coins[0].img, '');
});

console.log(`${n} pruebas correctas`);
