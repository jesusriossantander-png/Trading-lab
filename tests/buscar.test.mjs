// node --test tests/*.test.mjs — buscar en las velas cuándo se cumplieron las condiciones, y leer lo que pide la IA
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { busqueda } from '../functions/api/ai.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const TA = new Function(/^const TA = [\s\S]*?^\}\)\(\);/m.exec(html)[0] + '\nreturn TA;')();
const B = new Function('TA', html.split('/* buscar:inicio */')[1].split('/* buscar:fin */')[0] + '\nreturn Buscar;')(TA);
const serie = (C, ms = 36e5, t0 = 0) => ({ t: C.map((_, i) => t0 + i * ms), o: C, c: C, h: C.map(c => c + 1), l: C.map(c => c - 1), v: C.map(() => 10) });
const en = (d, condiciones, x = {}) => B.hacer(d, { condiciones, ...x }, true), c = (a, op, b) => ({ a, op, b }), ini = (r) => r.casos.map(k => k.a);

test('la pregunta de Jesus: cruza la EMA 21 con el RSI arriba de 50, igual que contando a mano', () => {
  const C = Array.from({ length: 600 }, (_, i) => 100 + 10 * Math.sin(i / 9) + 4 * Math.sin(i / 2.3)), d = serie(C), e = TA.ema(C, 21), r = TA.rsi(C, 14), mano = [];
  for (let i = 1; i < 600; i++) if (e[i - 1] !== null && C[i - 1] <= e[i - 1] && C[i] > e[i] && r[i] > 50) mano.push(i);
  const x = en(d, [c('precio', 'cruza_arriba', 'ema:21'), c('rsi:14', 'mayor', 50)]);
  assert.ok(mano.length > 5); assert.deepEqual(ini(x), mano); assert.ok(x.cruce);
  assert.equal(x.frase, 'El precio cruza hacia arriba la EMA 21 y el RSI 14 está por encima de 50'); assert.deepEqual(x.ver.map(s => s.nombre), ['la EMA 21', 'el RSI 14']);
});
test('cruces hacia cada lado, y sin cruces junta períodos', () => {
  const d = serie([1, 5, 6, 2, 1, 7, 7]);
  assert.deepEqual(ini(en(d, [c('precio', 'cruza_arriba', 4)])), [1, 5]); assert.deepEqual(ini(en(d, [c('precio', 'cruza_abajo', '4')])), [3]); assert.deepEqual(ini(en(d, [c('precio', 'cruza', 4)])), [1, 3, 5]);
  const p = en(d, [c('precio', 'mayor', 4)]); assert.deepEqual(p.casos, [{ a: 1, b: 2 }, { a: 5, b: 6 }]); assert.equal(p.velas, 4);
});
test('máximo previo no cuenta la vela actual, y respeta las fechas con el último día incluido', () => {
  assert.deepEqual(ini(en(serie([5, 5, 5, 5, 9, 9]), [c('precio', 'mayor', 'max_previo:3')])), [4]);
  const d = serie([1, 5, 1, 5, 1, 5], 864e5, Date.UTC(2026, 10, 1)), x = en(d, [c('precio', 'cruza_arriba', 3)], { desde: '2026-11-03', hasta: '2026-11-04' });
  assert.deepEqual(ini(x), [3]); assert.equal(x.miradas, 2); assert.equal(en(d, [c('precio', 'mayor', 3)], { desde: '2027-01-01' }).miradas, 0);
});
test('se puede limitar al tramo marcado, con la última vela incluida', () => {
  const d = serie([1, 5, 1, 5, 1, 5]), q = { condiciones: [c('precio', 'cruza_arriba', 3)] };
  assert.deepEqual(ini(B.hacer(d, q, false, [d.t[2], d.t[3]])), [3]); assert.equal(busqueda('BUSCAR: {"condiciones":[],"tramo":true}').tramo, true);
});
test('todas las series que se le ofrecen a la IA existen', () => {
  const src = readFileSync(new URL('../functions/api/ai.js', import.meta.url), 'utf8'), L = /los dos puntos: ([\s\S]*?)\.\n/.exec(src)[1].replace(/\(.*?\)/g, '').split(',').map(x => x.trim()); assert.ok(L.length >= 17);
  const d = serie(Array.from({ length: 120 }, (_, i) => 50 + 5 * Math.sin(i / 4))); for (const s of L) assert.ok(en(d, [c(s, 'mayor', -1e9)]).velas > 0, s);
});
test('rechaza lo que no conoce sin romperse', () => { for (const q of [[], [c('constructor', 'mayor', 1)], [c('precio', 'toString', 1)], [c('ema:0', 'mayor', 1)], [c('ema:5000', 'mayor', 1)], [c(null, 'mayor', 1)], [null]]) assert.throws(() => en(serie([1, 2, 3]), q), /No pude armar/); assert.throws(() => en(serie([1, 2]), [c('precio', 'mayor', 1)], { desde: 'ayer' }), /fechas/); });
test('lee el pedido de la IA aunque venga con adornos', () => {
  const j = '{"condiciones":[{"a":"precio","op":"mayor","b":1}],"desde":"2026-01-01"}';
  for (const t of ['BUSCAR: ' + j, '```json\nBUSCAR: ' + j + '\n```', '**BUSCAR:** ' + j + '\n[La app mostró: {x}]', '```json\n' + j + '\n```', j]) assert.equal(busqueda(t).condiciones[0].a, 'precio', t);
  assert.equal(busqueda('La estrategia gana poco.'), null); assert.equal(busqueda('BUSCAR: {"condiciones":[').mal, true); assert.equal(busqueda('BUSCAR: nada').mal, true);
});
