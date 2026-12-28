// node --test tests/*.test.mjs
// Las temporalidades que Binance no da: se arman con velas más chicas o con las operaciones, y en vivo siguen igual que al volver a bajarlas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { velas as velasServidor } from '../functions/api/vigilar.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const tramo = (a, b) => html.slice(html.indexOf(a), html.indexOf(b, html.indexOf(a)));
const CASA = { extOf: (s) => (/^(HL|BY|KR|TD|TV):/.exec(s) || [])[1] || null, isFut: (s) => /\.P$/.test(s), baseSym: (s) => s.replace(/\.P$/, ''), srcName: () => 'Hyperliquid', FWSS: 'wss://f', WSS: ['wss://s/ws/'] };
const crear = (fetchJSON, WebSocket) => new Function(...Object.keys(CASA), 'fetchJSON', 'WebSocket', `${tramo('/* ---------- Temporalidades', '\nconst SYMBOLS')}\n${tramo('// velas que la fuente da ya hechas', 'function normSymbol')}\nreturn { TFMS, TFS, tfLbl, abreVela, cierraVela, agrupar, baseDe, Velas };`)(...Object.values(CASA), fetchJSON, WebSocket);

// una Binance inventada: operaciones cada 100 ms (de 1 a 3 cada una), y las velas que salen de ellas
const AHORA = Date.now(), azar = (i) => { const x = Math.sin(i * 12.9898) * 43758.5453; return x - Math.floor(x); };
const OPS = []; { let id = 1000, p = 5000; for (let i = 0; i < 40000; i++) { const n = 1 + Math.floor(azar(i) * 3); p += Math.round((azar(i + 7) - 0.5) * 8); OPS.push({ a: 500 + i, p: (p / 100).toFixed(8), q: String(n), f: id, l: id + n - 1, T: Math.floor(AHORA / 1000) * 1000 - (40000 - i) * 100, m: azar(i + 3) > 0.5 }); id += n; } }
let hasta = 39000;   // lo demás llega "en vivo"
const MS = { '1s': 1e3, '1m': 6e4, '5m': 3e5, '15m': 9e5, '1h': 36e5, '1d': 864e5 };
function klines(tf, L) { const G = []; for (const o of L) { const t = Math.floor(o.T / MS[tf]) * MS[tf], p = +o.p; let g = G[G.length - 1]; if (!g || g[0] !== t) G.push(g = [t, p, p, p, p, 0, 0, 0, 0, 0]); g[2] = Math.max(g[2], p); g[3] = Math.min(g[3], p); g[4] = p; g[5] += +o.q; if (!o.m) g[9] += +o.q; } return G; }
const pedidos = [];
async function binance(url) {
  pedidos.push(url); const u = new URL('https://x' + url), q = (k) => u.searchParams.get(k), n = +q('limit'), L = OPS.slice(0, hasta);
  if (u.pathname.endsWith('aggTrades')) return q('fromId') ? L.filter(o => o.a >= +q('fromId')).slice(0, n) : L.slice(-n);
  const K = klines(q('interval'), L).filter(k => (!q('startTime') || k[0] >= +q('startTime')) && (!q('endTime') || k[0] <= +q('endTime')));
  return q('startTime') ? K.slice(0, n) : K.slice(-n);
}
const A = crear(binance);

test('están todas las temporalidades de TradingView, con su duración y su nombre', () => {
  assert.deepEqual(A.TFS.map(t => t[1]), ['1T', '10T', '100T', '1000T', '1s', '5s', '10s', '15s', '30s', '45s', '1m', '2m', '3m', '5m', '10m', '15m', '30m', '45m', '1H', '2H', '3H', '4H', '1D', '1S', '1M', '3M', '6M', '12M', '1R', '10R', '100R', '1000R']);
  assert.equal(A.TFMS['1m'], 6e4); assert.equal(A.TFMS['1M'], 2592e6); assert.equal(A.TFMS['10T'], undefined); assert.equal(A.TFMS['x'], undefined);
});
test('apertura y cierre: semanas desde el lunes, meses de calendario y horas que arrancan cada día', () => {
  const D = (...x) => Date.UTC(...x), t = D(2026, 11, 28, 17, 40);   // lunes
  assert.equal(A.abreVela(t, '1w'), D(2026, 11, 28)); assert.equal(A.abreVela(t, '3M'), D(2026, 9, 1)); assert.equal(A.cierraVela(D(2026, 9, 1), '3M'), D(2027, 0, 1)); assert.equal(A.cierraVela(D(2027, 1, 1), '1M'), D(2027, 2, 1));
  assert.equal(A.abreVela(t, '45m'), D(2026, 11, 28, 17, 15)); assert.equal(A.abreVela(t, '3h'), D(2026, 11, 28, 15)); assert.equal(A.abreVela(D(2026, 11, 28, 23), '5h'), D(2026, 11, 28, 20)); assert.equal(A.cierraVela(D(2026, 11, 28, 20), '5h'), D(2026, 11, 29));
});
test('cada una se arma con la vela más grande que entra justa', () => {
  const S = ['1s', '1m', '3m', '5m', '15m', '30m', '1h', '4h', '1d', '1w', '1M'];
  for (const [tf, b] of [['2m', '1m'], ['10m', '5m'], ['45m', '15m'], ['3h', '1h'], ['90m', '30m'], ['7m', '1m'], ['45s', '15s'], ['6M', '1M'], ['2w', '1d'], ['5m', '5m'], ['10T', null], ['1R', null]]) assert.equal(A.baseDe(tf, tf === '45s' ? [...S, '15s'] : S), b, tf);
  assert.equal(A.Velas.modo('HL:SP500', '5s'), null); assert.equal(A.Velas.modo('HL:SP500', '10m'), 'juntar'); assert.equal(A.Velas.modo('BTCUSDT.P', '5s'), 'operaciones'); assert.equal(A.Velas.modo('BTCUSDT', '5s'), 'juntar');
});
const iguales = (X, Y, que) => { assert.equal(X.length, Y.length, que); X.forEach((x, i) => { for (const k of ['t', 'o', 'h', 'l', 'c', 'v', 'b']) assert.ok(Math.abs(x[k] - Y[i][k]) < 1e-6, `${que} vela ${i} ${k}: ${x[k]} y ${Y[i][k]}`); }); };
test('2m y 5s dan lo mismo que juntar las operaciones a mano', async () => {
  for (const [tf, ms, n] of [['2m', 12e4, 20], ['5s', 5e3, 600]]) {
    const V = await A.Velas.traer('BTCUSDT', tf, n), T = V[0].t, G = new Map();
    OPS.slice(0, hasta).filter(o => o.T >= T).forEach(o => { const t = Math.floor(o.T / ms) * ms, p = +o.p, g = G.get(t) || { t, o: p, h: p, l: p, c: p, v: 0, b: 0 }; g.h = Math.max(g.h, p); g.l = Math.min(g.l, p); g.c = p; g.v += +o.q; if (!o.m) g.b += +o.q; G.set(t, g); });
    iguales(V, [...G.values()], tf);
  }
});
test('los segundos de futuros, desde las operaciones, coinciden con las velas de 1 segundo', async () => {
  const V = await A.Velas.traer('BTCUSDT.P', '1s', 500), K = klines('1s', OPS.slice(0, hasta)).slice(-V.length).map(r => ({ t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5], b: r[9] }));
  assert.equal(V.length, 500); iguales(V, K, '1s');
});
test('segundos sin operaciones: la vela abre en la primera operación y no en el precio quieto de antes', () => {
  const k = (s, o, h, l, c, v) => ({ t: s * 1000, o, h, l, c, v, b: 0 });
  const [x] = A.agrupar([k(0, 10, 10, 10, 10, 0), k(1, 12, 13, 12, 13, 2), k(2, 13, 13, 13, 13, 0), k(3, 13, 14, 13, 14, 1), k(4, 14, 14, 14, 14, 0)], '5s');
  assert.deepEqual([x.t, x.o, x.h, x.l, x.c, x.v], [0, 12, 14, 12, 14, 3]);
  const [q] = A.agrupar([k(5, 14, 14, 14, 14, 0), k(6, 14, 14, 14, 14, 0)], '5s'); assert.deepEqual([q.t, q.o, q.c, q.v], [5000, 14, 14, 0]);
});
test('futuros: cambiar de una temporalidad en segundos a otra usa lo ya bajado, y nunca pasa el límite de Binance', async () => {
  const B = crear(binance), cuantos = async (tf, n) => { const a = pedidos.length, V = await B.Velas.traer('BTCUSDT.P', tf, n); return [pedidos.length - a, V]; };
  const [n1] = await cuantos('5s', 600); assert.ok(n1 > 10);
  const [n2, V] = await cuantos('15s', 150); assert.ok(n2 <= 3, `${n2} pedidos`); iguales(V, (await crear(binance).Velas.traer('BTCUSDT.P', '15s', 150)), '15s');
  const C = crear(binance), a = pedidos.length; for (const s of ['AUSDT.P', 'BUSDT.P', 'CUSDT.P', 'DUSDT.P']) assert.ok((await C.Velas.traer(s, '45s', 3000)).length);
  assert.ok((pedidos.length - a) * 20 <= 1300, `${(pedidos.length - a) * 20} de peso`);
});
test('segundos: sin operaciones nuevas, la vela cierra igual y una sola vez', () => {
  const a = A.Velas.armador('5s', 2), o = (t, p) => ({ t, q: 1, b: 0, pts: [p], f: 1, l: 1 });
  a.dato(o(1000, 5)); a.vencer(4000); assert.equal(a.sacar()[0].x, false);
  a.vencer(6600); const [c] = a.sacar(); assert.equal(c.x, true); assert.equal(c.b.c, 5); a.vencer(9000); assert.equal(a.sacar().length, 0);
  a.dato(o(11000, 6)); const L = a.sacar(); assert.equal(L.length, 1); assert.deepEqual([L[0].b.t, L[0].x], [10000, false]);
});
test('tics: cada vela tiene exactamente N operaciones y no hay dos con la misma hora', async () => {
  for (const n of [1, 10, 100]) {
    const V = await A.Velas.traer('BTCUSDT', n + 'T', 300); assert.equal(V.length, 300);
    V.forEach((b, i) => { if (i) assert.ok(b.t > V[i - 1].t); });
    // cada operación inventada mueve una unidad: el volumen es la cantidad de operaciones
    V.slice(0, -1).forEach(b => assert.ok(Math.abs(b.v - n) < 1e-6, `${n}T: ${b.v}`)); assert.ok(V[V.length - 1].v <= n + 1e-6);
  }
});
test('rangos: todas miden lo mismo y cada una abre donde cerró la anterior', async () => {
  for (const [s, n] of [['BTCUSDT', 10], ['BTCUSDT.P', 10], ['BTCUSDT.P', 100]]) {
    const V = await A.Velas.traer(s, n + 'R', 200); assert.ok(V.length > 20, `${s} ${n}R: ${V.length}`);
    V.forEach((b, i) => { const m = Math.round((b.h - b.l) * 100); if (i < V.length - 1) assert.equal(m, n, `${s} vela ${i}`); else assert.ok(m <= n); if (i) { assert.ok(b.t > V[i - 1].t); assert.ok(Math.abs(b.o - V[i - 1].c) < 1e-9); } });
  }
});
test('una fuente sin tics lo dice', async () => { await assert.rejects(A.Velas.traer('HL:SP500', '10T', 100), (e) => e.sinTf && /10T/.test(e.message)); });

test('en vivo termina igual que si se bajara todo de nuevo', async () => {
  const conexiones = []; class WS { constructor(url) { this.url = url; conexiones.push(this); setTimeout(() => this.onopen && this.onopen(), 5); } close() {} }
  const B = crear(binance, WS), espera = (ms) => new Promise(r => setTimeout(r, ms));
  for (const [sym, tf] of [['BTCUSDT', '10T'], ['BTCUSDT.P', '5s'], ['BTCUSDT.P', '10R'], ['BTCUSDT', '2m'], ['BTCUSDT', '10s']]) {
    hasta = 39000; conexiones.length = 0;
    const V = await B.Velas.traer(sym, tf, 200), L = V.slice(), t0 = V[0].t; B.Velas.semillas.set(L, B.Velas.semillas.get(V));
    const semilla = L; hasta = 39300;   // operaciones entre la descarga y la conexión
    const cortar = B.Velas.stream(sym, tf, () => semilla, (X) => X.forEach(({ b }) => { const u = L[L.length - 1]; if (b.t === u.t) L[L.length - 1] = b; else if (b.t > u.t) L.push(b); }), () => {});
    await espera(60); const [w] = conexiones, fin = 39900;
    for (let i = hasta; i < fin; i++) { const o = OPS[i]; if (w.url.includes('aggTrade')) w.onmessage({ data: JSON.stringify(o) }); else { const tf1 = /kline_(\w+)/.exec(w.url)[1], k = klines(tf1, OPS.slice(39300 - 2000, i + 1)).pop(), x = !OPS[i + 1] || Math.floor(OPS[i + 1].T / MS[tf1]) !== Math.floor(o.T / MS[tf1]); w.onmessage({ data: JSON.stringify({ k: { t: k[0], o: k[1], h: k[2], l: k[3], c: k[4], v: k[5], V: k[9], x } }) }); } }
    await espera(700); cortar(); hasta = fin;
    if (/R$/.test(tf)) { L.forEach((b, i) => { if (i < L.length - 1) assert.equal(Math.round((b.h - b.l) * 100), 10); if (i) assert.ok(Math.abs(b.o - L[i - 1].c) < 1e-9, 'sin saltos'); }); assert.equal(L[L.length - 1].c, +OPS[fin - 1].p); continue; }
    const N = (await B.Velas.traer(sym, tf, 2000)).filter(b => b.t >= t0); iguales(L.slice(1), N.slice(-L.length + 1), `${sym} ${tf}`);
  }
  hasta = 39000;
});
test('el servidor de alertas arma las mismas velas que la app', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url) => ({ ok: true, json: () => binance(String(url).replace('https://b', '')) }));
  hasta = 39000; const S = await velasServidor('BTCUSDT', '2m', 20, 'https://b'), L = await A.Velas.traer('BTCUSDT', '2m', 20); iguales(S, L, '2m');
});
