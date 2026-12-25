// node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const raiz = new URL('..', import.meta.url);
const html = readFileSync(new URL('index.html', raiz), 'utf8');
const leer = (t) => { const m = /<script type="application\/json" id="novedades">([\s\S]*?)<\/script>/.exec(t); return m && { lista: JSON.parse(m[1]), fin: m.index + m[0].length }; };

test('la lista de novedades es válida y está al principio de la página', () => {
  const { lista, fin } = leer(html);
  assert.ok(fin < 65536, 'la app sólo lee los primeros 64 KB: borrá las versiones más viejas');
  lista.forEach((x, i) => {
    assert.ok(Number.isInteger(x.v) && (!i || x.v < lista[i - 1].v), `versión ${x.v}: van de la más nueva a la más vieja, sin repetir`);
    assert.match(x.dia, /^\d{4}-\d\d-\d\d$/);
    assert.ok(x.cambios.length && x.cambios.every(c => c && c.length <= 90), `versión ${x.v}: textos cortos, de hasta 90 letras`);
  });
});
test('si cambió index.html hay una versión nueva en la lista', (t) => {
  let antes; try { antes = execFileSync('git', ['show', 'origin/main:index.html'], { cwd: raiz, encoding: 'utf8', maxBuffer: 1e8, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return t.skip('no está origin/main para comparar'); }
  if (antes === html || !leer(antes)) return;
  assert.ok(leer(html).lista[0].v > leer(antes).lista[0].v, 'agregá en "novedades" una versión con lo que cambió, o los usuarios conectados no se enteran');
});
