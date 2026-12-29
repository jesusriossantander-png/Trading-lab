// node --test tests/*.test.mjs — usa una base en memoria con la misma forma que D1
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, webcrypto } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import * as sync from '../functions/api/sync.js';
import * as cuenta from '../functions/api/cuenta.js';
import * as push from '../functions/api/push.js';
import * as vigilar from '../functions/api/vigilar.js';
import * as widget from '../functions/api/widget.js';

const sq = new DatabaseSync(':memory:');
const stmt = (q, a = []) => ({
  bind: (...x) => stmt(q, x),
  run1() { const s = sq.prepare(q), p = Object.fromEntries(a.map((v, i) => ['?' + (i + 1), v])), r = s.columns().length ? { results: s.all(p).map(x => ({ ...x })), meta: { changes: 0 } } : { results: [], meta: { changes: Number(s.run(p).changes) } }; return r; },
  async all() { return this.run1(); }, async run() { return this.run1(); }, async first() { return this.run1().results[0] || null; },
});
const DB = { prepare: (q) => stmt(q), async batch(l) { sq.exec('BEGIN'); try { const r = l.map(s => s.run1()); sq.exec('COMMIT'); return r; } catch (e) { sq.exec('ROLLBACK'); throw e; } } };
// un dispositivo anotado antes de que hubiera usuarios
sq.exec("CREATE TABLE push_subs (endpoint TEXT PRIMARY KEY, p256dh TEXT NOT NULL, auth TEXT NOT NULL, tz TEXT, nombre TEXT, t INTEGER NOT NULL)");
const par = await webcrypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const keys = { p256dh: Buffer.from(await webcrypto.subtle.exportKey('raw', par.publicKey)).toString('base64url'), auth: randomBytes(16).toString('base64url') };
sq.prepare("INSERT INTO push_subs VALUES ('https://push/jesus', ?, ?, 'UTC', 'PC', 1)").run(keys.p256dh, keys.auth);

const M = 'clave-maestra-1234', env = { DB, LAB_CLAVE: M }, D = (c) => createHash('sha256').update(c).digest('base64url'), MODS = { sync, cuenta, push, vigilar, widget };
const f = async (ruta, { k, b } = {}) => {
  const r = await MODS[ruta.split('?')[0]].onRequest({ env, request: new Request('https://lab.test/api/' + ruta, { method: b ? 'POST' : 'GET', body: b && JSON.stringify(b), headers: k ? { authorization: 'Bearer ' + encodeURIComponent(k) } : {} }) });
  return { s: r.status, ...await r.json() };
};
const guardar = (k, clave, v, base = 0, x = {}) => f('sync', { k, b: { changes: [{ k: clave, v, base, ...x }] } });
const crear = async (nombre, usuario) => { const { codigo } = await f('cuenta', { k: M, b: { invitar: nombre } }); return { codigo, ...await f('cuenta', { b: { crear: { codigo, usuario, clave: D(usuario) } } }) }; };
const entrar = (usuario, clave) => f('cuenta', { b: { entrar: { usuario, clave: D(clave) } } });
const ana = await crear('Ana', 'Ana'), beto = await crear('Beto', 'beto'), A = ana.token, B = beto.token;

test('la invitación sirve una sola vez y el usuario no se repite', async () => {
  assert.equal(ana.usuario, 'ana');
  assert.equal((await f('cuenta', { b: { crear: { codigo: ana.codigo, usuario: 'otro', clave: D('x') } } })).s, 404);
  const { codigo } = await f('cuenta', { k: M, b: { invitar: 'Caro' } });
  assert.equal((await f('cuenta', { b: { crear: { codigo, usuario: 'ANA', clave: D('x') } } })).s, 409);
  assert.equal((await f('cuenta', { b: { ver: codigo } })).nombre, 'Caro');   // el rechazo no la gastó
});
test('cada uno ve sólo lo suyo, también en las versiones anteriores', async () => {
  for (const [k, v] of [[M, '"jesus"'], [A, '"ana"'], [B, '"beto"']]) await guardar(k, 'lab:inds', v);
  for (const [k, v] of [[M, '"jesus"'], [A, '"ana"'], [B, '"beto"']]) assert.deepEqual((await f('sync?since=0', { k })).docs.map(d => [d.k, d.v]), [['lab:inds', v]]);
  const { rev } = (await f('sync?since=0', { k: A })).docs[0]; assert.ok((await guardar(A, 'lab:inds', '"ana2"', rev, { keep: 1 })).results[0].ok);
  const { items } = await f('sync?history=1', { k: A }); assert.deepEqual(items.map(x => x.k), ['lab:inds']);
  assert.equal((await f('sync?version=' + items[0].id, { k: A })).v, '"ana"');
  for (const k of [M, B]) { assert.equal((await f('sync?version=' + items[0].id, { k })).s, 404); assert.equal((await f('sync?history=1', { k })).items.length, 0); }
  assert.equal((await f('sync')).s, 401); assert.equal((await f('sync', { k: 's_inventada' })).s, 401);
});
test('sólo el dueño administra', async () => {
  for (const b of [{ invitar: 'x' }, { quitar: 'x' }, { borrar: 'x' }, { renovar: 'x' }, { anular: 'x' }, { propio: { usuario: 'zzz', clave: D('z') } }]) assert.equal((await f('cuenta', { k: A, b })).s, 403);
  assert.equal((await f('cuenta', { k: A })).personas, undefined);
  assert.deepEqual((await f('cuenta', { k: M })).personas.map(p => p.usuario), ['ana', 'beto']);
});
test('el dueño entra con su usuario y ve lo mismo que con la clave', async () => {
  assert.equal((await f('cuenta', { k: M, b: { propio: { usuario: 'Jesus', clave: D('j') } } })).s, 200);
  const { token } = await f('cuenta', { k: M, b: { propio: { usuario: 'Jesus', clave: D('j') } } });
  const j = await entrar('jesus', 'j'); assert.equal(j.admin, true); assert.equal((await f('sync?since=0', { k: j.token })).docs[0].v, '"jesus"');
  // al cambiar la LAB_CLAVE siguen las sesiones y deja de servir la anterior
  env.LAB_CLAVE = 'otra-clave-maestra'; for (const [k, s] of [[token, 200], [j.token, 200], [A, 200], ['otra-clave-maestra', 200], [M, 401]]) assert.equal((await f('sync', { k })).s, s); env.LAB_CLAVE = M;
});
test('cambiar la contraseña cierra las otras sesiones', async () => {
  const otra = (await entrar('ana', 'Ana')).token; assert.equal((await entrar('ana', 'mal')).s, 401);
  assert.equal((await f('cuenta', { k: A, b: { cambiar: { actual: D('mal'), nueva: D('n') } } })).s, 403);
  assert.equal((await f('cuenta', { k: A, b: { cambiar: { actual: D('Ana'), nueva: D('n') } } })).s, 200);
  assert.equal((await f('sync', { k: otra })).s, 401); assert.equal((await f('sync', { k: A })).s, 200);
});
test('las alertas de cada uno llegan sólo a sus dispositivos', async (t) => {
  const alta = (k, e) => f('push', { k, b: { alta: { endpoint: 'https://push/' + e, keys }, tz: 'UTC' } });
  await alta(A, 'ana'); assert.equal((await f('push', { k: B, b: { probar: 'https://push/ana' } })).s, 404);
  // las tres con el mismo id y el mismo par
  const alerta = (name) => JSON.stringify([{ id: 'a1', sym: 'BTCUSDT', tf: '1h', src: 'price', sp: {}, op: 'gt', rtype: 'value', rv: 50, trig: 'once', active: true, status: 'activa', exp: null, name, msg: '', n: { push: true }, created: Date.now() - 1000 }]);
  for (const [k, n] of [[M, 'de jesus'], [A, 'de ana'], [B, 'de beto']]) await guardar(k, 'lab:alertList', alerta(n));
  const enviados = [], h = 36e5, real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (u) => {
    const url = new URL(u); if (url.host === 'push') { enviados.push(url.pathname); return new Response(null, { status: 201 }); }
    const paso = url.searchParams.get('interval') === '1m' ? 6e4 : h, n = Number(url.searchParams.get('limit')), fin = Math.floor(Date.now() / paso) * paso;
    return Response.json(Array.from({ length: n }, (_, i) => [fin - (n - 1 - i) * paso, '100', '100', '100', '100', '1', 0, 0, 0, '0']));
  };
  assert.equal((await f('vigilar')).n, 2);   // Beto no tiene dispositivos anotados
  for (const g of [0, 1]) assert.equal((await f('vigilar?g=' + g)).ok, true);
  assert.deepEqual(enviados.sort(), ['/ana', '/jesus']);
  for (const [k, n] of [[M, 'de jesus'], [A, 'de ana']]) { const r = await f('push?desde=0', { k }); assert.equal(r.avisos.length, 1); assert.match(r.avisos[0].title, new RegExp(n)); assert.match(r.avisos[0].tag, /^a:a1:/); assert.deepEqual(r.estados.map(s => [s.id, s.done]), [['a1', 1]]); }
  const r = await f('push?desde=0', { k: B }); assert.deepEqual([r.avisos, r.estados], [[], []]);
});
test('con la app instalada en Android, el otro navegador del celular no repite el aviso', async (t) => {
  const { repartirAvisos } = await import('../functions/_lib/avisos.js');
  const alta = (e, nombre, app) => f('push', { k: B, b: { alta: { endpoint: 'https://push/' + e, keys }, tz: 'UTC', nombre, app } });
  const enviados = [], muertos = new Set(), real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = async (u) => { const p = new URL(u).pathname; if (muertos.has(p)) return new Response(null, { status: 410 }); enviados.push(p); return new Response(null, { status: 201 }); };
  const u = (await f('cuenta', { k: M })).personas.find(p => p.usuario === 'beto').id;
  const llegan = async () => { enviados.length = 0; await repartirAvisos(DB, sq.prepare('SELECT * FROM push_subs WHERE u = ?').all(u), [{ title: 'T', body: 'B', tag: 'x', t: 1 }], 'https://lab.test'); return enviados.sort(); };
  assert.equal((await alta('brave', 'Android', 0)).callado, false); await alta('pc', 'Windows', 0);
  assert.deepEqual(await llegan(), ['/brave', '/pc']);   // sin la app, avisa el navegador
  assert.equal((await alta('app', 'Android', 1)).callado, false); assert.equal((await alta('brave', 'Android', 0)).callado, true);
  assert.deepEqual(await llegan(), ['/app', '/pc']);
  await alta('app', 'Android', 0); assert.deepEqual(await llegan(), ['/app', '/pc']);   // abrirla en una pestaña no cambia nada
  await alta('app2', 'Android', 1); assert.deepEqual(await llegan(), ['/app', '/app2', '/pc']);   // dos celulares con la app
  assert.equal((await alta('brave', 'Android', 2)).callado, false); assert.deepEqual(await llegan(), ['/app', '/app2', '/brave', '/pc']);
  await f('push', { k: B, b: { baja: 'https://push/brave' } }); await f('push', { k: B, b: { baja: 'https://push/app2' } }); await alta('brave', 'Android', 0);
  muertos.add('/app'); assert.deepEqual(await llegan(), ['/brave', '/pc']);   // se desinstaló: vuelve a avisar el navegador en el momento
  assert.equal((await alta('brave', 'Android', 0)).callado, false);
  for (const e of ['brave', 'pc']) await f('push', { k: B, b: { baja: 'https://push/' + e } });
});
test('si hay más alertas que lugar, se reparte parejo', () => {
  const muchas = (n) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, sym: 'S' + i, tf: '1h', src: 'price', op: 'gt', rtype: 'value', rv: 1, trig: 'once', active: true, n: { push: true } }));
  const gs = vigilar.repartir(new Map([['', muchas(3)], ['u1', muchas(100)]]), Date.now());
  assert.equal(gs.length, 45); assert.equal(gs.filter(g => g.u === '').length, 3);
});
test('el widget lee sólo la lista de su usuario, y su llave no sirve para nada más', async () => {
  assert.equal((await f('widget', { b: { crear: true } })).s, 401); assert.equal((await f('widget', { k: B })).s, 401);
  const id = 'u-prueba'; sq.prepare("INSERT INTO usuarios (id, usuario, nombre, clave, t) VALUES (?, 'wanda', 'Wanda', ?, 1)").run(id, 'x');
  const S = 's_wanda'; sq.prepare('INSERT INTO sesiones VALUES (?, ?, 1)').run(createHash('sha256').update(S).digest('hex'), id);
  const { token } = await f('widget', { k: S, b: { crear: true } }), dueno = (await f('widget', { k: M, b: { crear: true } })).token;
  assert.match(token, /^w_[\w-]{43}$/); assert.equal((await f('widget', { k: token })).simbolos, null);
  await guardar(S, 'lab:favs', '["SOLUSDT","HL:SP500"]');
  assert.deepEqual((await f('widget', { k: token })).simbolos, ['SOLUSDT', 'HL:SP500']); assert.equal((await f('widget', { k: dueno })).simbolos, null);
  await guardar(S, 'lab:listas', '[{"id":"favs","n":"Mía"},{"id":"ls1","n":"Lista roja","s":["DOGEUSDT",3]},{"id":"rota"}]');
  assert.deepEqual((await f('widget', { k: token })).listas, [{ id: 'favs', nombre: 'Mía', simbolos: ['SOLUSDT', 'HL:SP500'] }, { id: 'ls1', nombre: 'Lista roja', simbolos: ['DOGEUSDT'] }]);
  assert.equal((await f('sync?since=0', { k: token })).s, 401); assert.equal((await f('widget', { k: token, b: { crear: true } })).s, 401);
  sq.prepare('UPDATE usuarios SET clave = NULL WHERE id = ?').run(id); assert.equal((await f('widget', { k: token })).s, 401);
  for (const t of ['docs WHERE k LIKE', 'hist WHERE k LIKE']) sq.prepare(`DELETE FROM ${t} ?`).run(id + '%'); sq.prepare('DELETE FROM usuarios WHERE id = ?').run(id);
  for (let i = 0; i < 12; i++) await f('widget', { k: M, b: { crear: true } });
  assert.equal(sq.prepare("SELECT COUNT(*) AS n FROM widgets WHERE u = ''").get().n, 10);
});
test('quitar el acceso guarda los datos; borrar los elimina sin tocar los demás', async () => {
  const id = (await f('cuenta', { k: M })).personas.find(p => p.usuario === 'beto').id;
  assert.equal((await f('cuenta', { k: M, b: { borrar: id } })).s, 409);
  await f('cuenta', { k: M, b: { quitar: id } }); assert.equal((await f('sync', { k: B })).s, 401); assert.equal((await entrar('beto', 'beto')).s, 401);
  const { codigo } = await f('cuenta', { k: M, b: { renovar: id } }), otra = await f('cuenta', { b: { crear: { codigo, clave: D('b2') } } });
  assert.equal(otra.usuario, 'beto'); assert.equal((await f('sync?since=0', { k: otra.token })).docs.length, 2);
  await f('cuenta', { k: M, b: { quitar: id } }); assert.equal((await f('cuenta', { k: M, b: { borrar: id } })).s, 200);
  assert.equal(sq.prepare('SELECT COUNT(*) AS n FROM docs WHERE k LIKE ?').get(id + '%').n, 0);
  assert.equal((await f('sync?since=0', { k: M })).docs.length, 2); assert.equal((await f('sync?since=0', { k: A })).docs.length, 2);
});
test('frena a quien prueba contraseñas', async () => {
  let s; for (let i = 0; i < 21; i++) s = (await entrar('ana', 'mal' + i)).s;
  assert.equal(s, 429); assert.equal((await f('sync', { k: A })).s, 200);   // las sesiones abiertas siguen
});
