// node --test tests/*.test.mjs — el asistente con una IA simulada: quién puede preguntar, topes y qué pasa si falla
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequest, armar, leer, MODELOS, TOPE_PERSONA, TOPE_NEURONAS } from '../functions/api/ai.js';

const sq = new DatabaseSync(':memory:');
const stmt = (q, a = []) => ({
  bind: (...x) => stmt(q, x),
  run1() { const s = sq.prepare(q), p = Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v])); return s.columns().length ? { results: s.all(p).map(x => ({ ...x })), meta: { changes: 0 } } : { results: [], meta: { changes: Number(s.run(p).changes) } }; },
  async all() { return this.run1(); }, async run() { return this.run1(); }, async first() { return this.run1().results[0] || null; },
});
const DB = { prepare: (q) => stmt(q), async batch(l) { return l.map(s => s.run1()); } }, M = 'clave-maestra-1234';
let pedidos = [], AI = null;
const chat = (t, u = { prompt_tokens: 1000, completion_tokens: 200 }) => ({ choices: [{ message: { content: t } }], usage: u });
const f = async ({ k = M, b, sinIA } = {}) => { const r = await onRequest({ env: { DB, LAB_CLAVE: M, ...(sinIA ? {} : { AI }) }, request: new Request('https://lab.test/api/ai', { method: b ? 'POST' : 'GET', body: b && JSON.stringify(b), headers: k ? { authorization: 'Bearer ' + k } : {} }) }); return { s: r.status, ...await r.json() }; };
const P = { contexto: 'BTCUSDT 1h', mensajes: [{ de: 'yo', t: '¿Conviene?' }] }, fila = () => ({ ...sq.prepare('SELECT n, neuronas FROM ia_uso').get() });
const vieja = () => sq.exec('UPDATE ia_uso SET t = 0');   // como si hubieran pasado unos segundos
beforeEach(async () => { pedidos = []; AI = { run: async (id, o) => { pedidos.push([id, o]); return chat('Hola'); } }; await f(); sq.exec('DELETE FROM ia_uso'); });

test('sin sesión no responde, y sin el binding avisa', async () => {
  assert.equal((await f({ k: null, b: P })).s, 401); assert.equal((await f({ k: 's_falsa', b: P })).s, 401);
  assert.equal((await f({ sinIA: true })).lista, false); assert.equal((await f({ sinIA: true, b: P })).s, 503); assert.equal(pedidos.length, 0);
});
test('responde, manda los datos y descuenta la pregunta y las neuronas', async () => {
  const r = await f({ b: P }); assert.equal(r.texto, 'Hola'); assert.equal(r.quedan, TOPE_PERSONA - 1);
  assert.match(pedidos[0][1].messages[0].content, /BTCUSDT 1h/); assert.equal(pedidos[0][1].messages.at(-1).content, '¿Conviene?');
  assert.ok(Math.abs(fila().neuronas - (1000 * 9091 + 200 * 27273) / 1e6) < 1e-6);
});
test('rechaza pedidos mal armados o demasiado largos', async () => {
  for (const b of [{}, { contexto: 'x', mensajes: [] }, { contexto: 'x'.repeat(9001), mensajes: P.mensajes }, { contexto: 'x', mensajes: [{ de: 'yo', t: 'a'.repeat(801) }] }, { contexto: 'x', mensajes: [{ de: 'ia', t: 'a' }] }, { contexto: 'x', mensajes: [{ de: 'system', t: 'a' }] }]) assert.equal((await f({ b })).s, 400);
  assert.equal(pedidos.length, 0);
  const L = Array.from({ length: 20 }, (_, i) => ({ de: i % 2 ? 'ia' : 'yo', t: 'm' + i })); L.push({ de: 'yo', t: 'última' });
  const a = armar({ contexto: 'x', mensajes: L }); assert.ok(a.length <= 8); assert.equal(a[1].role, 'user'); assert.equal(a.at(-1).content, 'última');
});
test('frena los pedidos seguidos, el tope de cada uno y el de todos', async () => {
  await f({ b: P }); assert.equal((await f({ b: P })).s, 429); assert.equal(pedidos.length, 1);
  vieja(); sq.exec(`UPDATE ia_uso SET n = ${TOPE_PERSONA}`); const r = await f({ b: P }); assert.equal(r.s, 429); assert.equal(r.quedan, 0);
  sq.exec(`UPDATE ia_uso SET n = 1, u = 'otro', neuronas = ${TOPE_NEURONAS}`); assert.equal((await f({ b: P })).s, 429); assert.equal(pedidos.length, 1);
});
test('si retiraron el primer modelo usa el segundo; si no hay respuesta no descuenta', async () => {
  AI.run = async (id) => { pedidos.push(id); if (id === MODELOS[0].id) throw new Error('5028: This model has been deprecated'); return { response: 'Desde el segundo' }; };
  assert.equal((await f({ b: P })).texto, 'Desde el segundo');
  vieja(); AI.run = async () => { throw new Error('3040: Capacity temporarily exceeded'); };
  const r = await f({ b: P }); assert.equal(r.s, 502); assert.equal(r.quedan, TOPE_PERSONA - 1);
  vieja(); pedidos = []; AI.run = async (id) => { pedidos.push(id); throw new Error('3036: you have used up your daily free allocation of 10,000 neurons'); };
  const q = await f({ b: P }); assert.equal(q.s, 429); assert.match(q.error, /gratis de hoy/); assert.equal(pedidos.length, 1);
});
test('lee las dos formas de respuesta', () => { assert.equal(leer(chat('<think>mmm</think>Sí')), 'Sí'); assert.equal(leer({ response: ' a ' }), 'a'); assert.equal(leer(null), ''); assert.equal(leer(chat(null)), ''); });
