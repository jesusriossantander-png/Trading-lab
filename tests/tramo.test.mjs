// node --test tests/*.test.mjs
// Análisis de un tramo: qué pasó, tramos parecidos y cruces; y las métricas del símbolo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const entre = (a) => html.split(`/* ${a}:inicio */`)[1].split(`/* ${a}:fin */`)[0];
const A = new Function(entre('tramo') + '\nreturn Analisis;')();
const medir = new Function(entre('metricas') + '\nreturn medir;')();
// velas a partir de los cierres: cada una abre donde cerró la anterior
const serie = (C, v = () => 10) => ({ t: C.map((_, i) => i * 36e5), o: C.map((c, i) => i ? C[i - 1] : c), c: C, h: C.map((c, i) => Math.max(c, C[i - 1] ?? c)), l: C.map((c, i) => Math.min(c, C[i - 1] ?? c)), v: C.map((_, i) => v(i)), b: C.map(() => null) });
const cerca = (x, y, e = 1e-9) => assert.ok(Math.abs(x - y) < e, `${x} no es ${y}`);

test('qué pasó: cambio, extremos, caída y volumen', () => {
  const x = A.datos(serie([100, 100, 110, 99, 120, 130], (i) => i < 2 ? 10 : 20), 2, 5);
  assert.equal(x.n, 4); cerca(x.cambio, 30); assert.equal(x.hi, 5); assert.equal(x.lo, 3); assert.equal(x.max, 130); assert.equal(x.min, 99);
  assert.equal(x.verdes, 3); assert.equal(x.rojas, 1); cerca(x.caida, -10); assert.equal(x.fuerte, 4); assert.equal(x.vol, 80); assert.equal(x.volAntes, null); assert.equal(x.compra, null);
  cerca(A.datos(serie([100, 100, 110, 99, 120, 130], (i) => i < 4 ? 10 : 30), 4, 5).volAntes, 3);
});
test('el volumen comprador sólo aparece si se conoce en todas las velas', () => {
  const d = serie([1, 2, 3]); d.b = [5, 5, 5]; assert.equal(A.datos(d, 0, 2).compra, 50); d.b[1] = null; assert.equal(A.datos(d, 0, 2).compra, null);
});
// un dibujo de 10 velas de suba y 10 de resultado, repetido; entre medio, plano con ruido chico
const armar = (res) => { const C = [100]; const mas = (p) => C.push(C[C.length - 1] * (1 + p)); for (const r of res) { for (let i = 0; i < 20; i++) mas(i % 2 ? .0002 : -.0002); for (let i = 0; i < 10; i++) mas(.01); for (let i = 0; i < 10; i++) mas(r); } for (let i = 0; i < 5; i++) mas(0); return C; };
test('encuentra los tramos parecidos y cuenta bien lo que pasó después', () => {
  const C = armar([.005, -.02, -.02, -.02, .005, -.02]), ini = 3 * 40 + 21, x = A.parecidos(serie(C), ini, ini + 9), en = (k) => x.casos.find(c => Math.abs(c.s - (k * 40 + 21)) <= 1);
  for (const k of [0, 1, 2, 4, 5]) assert.ok(en(k), 'falta el caso ' + k);
  assert.ok(en(0).sal > 0 && en(1).sal < 0); cerca(x.despues, (.98 ** 10 - 1) * 100, 1e-6); assert.equal(x.sube, x.casos.filter(c => c.sal > 0).length);
});
test('no usa el propio tramo, no repite velas y no mira la última, que puede no haber cerrado', () => {
  const C = armar([.005, -.02, .005, -.02]), a = 61, b = 70, x = A.parecidos(serie(C), a, b);
  x.casos.forEach((c, i) => { assert.ok(c.s > b || c.s + 9 < a); assert.ok(c.s + 19 <= C.length - 2); x.casos.slice(i + 1).forEach(q => assert.ok(Math.abs(q.s - c.s) >= 10)); });
  const D2 = [...C.slice(0, -1), 1e6]; assert.deepEqual(A.parecidos(serie(D2), a, b), x);
});
test('sin historia suficiente o con un tramo muy corto no inventa', () => {
  assert.equal(A.parecidos(serie(armar([.01])), 3, 5).corto, true);
  const x = A.parecidos(serie(Array.from({ length: 12 }, (_, i) => 100 + i)), 0, 9); assert.equal(x.casos.length, 0); assert.equal(x.normal, null); assert.equal(x.despues, null);
  assert.equal(A.parecidos(serie(Array(80).fill(100)), 10, 20).casos.length, 0);   // precio quieto: no hay forma que comparar
});
test('cruces: de un lado al otro, sin contar los toques ni los huecos', () => {
  assert.deepEqual(A.cruces([1, 3, 2, 1, 3], 2, 0, 4), [{ i: 1, sube: true }, { i: 3, sube: false }, { i: 4, sube: true }]);
  assert.deepEqual(A.cruces([1, 3, 1], [2, 2, 2], 1, 1), [{ i: 1, sube: true }]);
  assert.deepEqual(A.cruces([1, null, 3], 2, 0, 2), []);
});
test('métricas: rendimientos por fecha, extremos del año y volumen', () => {
  const DIA = 864e5, hoy = Date.UTC(2026, 11, 28, 15), n = 400, B = Array.from({ length: n }, (_, i) => { const c = 100 + i; return { t: Date.UTC(2026, 11, 28) - (n - 1 - i) * DIA, o: c, h: c + 1, l: c - 1, c, v: i === n - 2 ? 20 : 10 }; }), m = medir(B, hoy), r = Object.fromEntries(m.rend);
  cerca(r['7 días'], (499 / 491 - 1) * 100); assert.equal(m.max, 500); assert.equal(m.anio, true); cerca(r['En lo que va del año'], (499 / 137 - 1) * 100); cerca(m.volAyer, 20 / (310 / 30));
  const c = Object.fromEntries(medir(B.slice(-20), hoy).rend); assert.equal(c['30 días'], null); assert.equal(c['1 año'], null); assert.equal(medir(B.slice(-1), hoy).desvio, null);
});
