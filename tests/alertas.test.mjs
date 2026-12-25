// node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { revisar, grupos } from '../functions/api/vigilar.js';
import { cifrar, deB64u, b64u } from '../functions/_lib/webpush.js';

const H = 36e5, T0 = Date.UTC(2026, 0, 5), hora = (i) => T0 + i * H;
const vela = (t, c, h = c, l = c) => ({ t, o: c, h, l, c, v: 1 });
const base = { id: 'a1', sym: 'BTCUSDT', tf: '1h', src: 'price', sp: {}, op: 'crossUp', rtype: 'value', rv: 110, trig: 'once', active: true, status: 'activa', exp: null, name: '', msg: '', n: { push: true }, created: hora(0) };
// 20 velas planas en 100; ahora = minuto 30 de la vela 19
const planas = (n = 20) => Array.from({ length: n }, (_, i) => vela(hora(i), 100));
const now = hora(19) + 30 * 6e4;
const correr = (a, { h1 = planas(), m1 = [], ok = now - 6e4, estados = new Map(), t = now, dibujos } = {}) =>
  revisar({ alertas: [].concat(a), estados, dibujos, g: 'BTCUSDT|1h', now: t, ok, traer: async (s, tf) => tf === '1m' ? m1 : h1.map(b => ({ ...b })) });

test('sin cruce no avisa', async () => { assert.equal((await correr(base)).avisos.length, 0); });
test('cruce con el precio actual: avisa una vez y queda hecha', async () => {
  const h1 = planas(); h1[19] = vela(hora(19), 111);
  const r = await correr(base, { h1 });
  assert.equal(r.avisos.length, 1); assert.match(r.avisos[0].body, /BTCUSDT 1H · Precio cruza hacia arriba 110/); assert.equal(r.cambios.get('a1').done, 1);
  const otra = await correr(base, { h1, estados: r.cambios }); assert.equal(otra.avisos.length, 0);
});
test('una mecha entre dos revisiones también avisa', async () => {
  const r = await correr(base, { m1: [vela(now - 6e4, 100, 112, 99)] });
  assert.equal(r.avisos.length, 1); assert.match(r.avisos[0].body, /Precio 112/);
});
test('una mecha anterior a la alerta, o ya revisada, no avisa', async () => {
  const m1 = [vela(now - 12e4, 100, 112, 99)];
  assert.equal((await correr({ ...base, created: now - 9e4 }, { m1, ok: 0 })).avisos.length, 0);
  assert.equal((await correr(base, { m1, ok: now - 6e4 })).avisos.length, 0);
});
test('mover la alerta mide el cruce desde el precio de ese momento, no desde la vela anterior', async () => {
  const h1 = planas(); h1[19] = vela(hora(19), 120);   // la vela anterior cerró en 100, ahora vale 120
  const movida = { ...base, op: 'cross', rv: 115, armed: now - 3e4, p0: 120 };
  const r = await correr(movida, { h1 }); assert.equal(r.avisos.length, 0);
  h1[19] = vela(hora(19), 114); assert.equal((await correr(movida, { h1, t: now + 6e4, estados: r.cambios })).avisos.length, 1);
});
test('al cierre: espera a que cierre la vela y avisa una vez por vela', async () => {
  const a = { ...base, trig: 'close', op: 'gt' }, h1 = planas(); h1[19] = vela(hora(19), 111);
  const r1 = await correr(a, { h1 }); assert.equal(r1.avisos.length, 0);
  h1.push(vela(hora(20), 100));
  const r2 = await correr(a, { h1, t: hora(20) + 3e4, estados: r1.cambios }); assert.equal(r2.avisos.length, 1);
  const r3 = await correr(a, { h1, t: hora(20) + 9e4, estados: new Map([...r1.cambios, ...r2.cambios]) }); assert.equal(r3.avisos.length, 0);
});
test('una vez por barra no repite en la misma vela', async () => {
  const a = { ...base, trig: 'bar', op: 'gt' }, h1 = planas(); h1[19] = vela(hora(19), 111);
  const r1 = await correr(a, { h1 }); assert.equal(r1.avisos.length, 1);
  assert.equal((await correr(a, { h1, estados: r1.cambios, t: now + 6e4 })).avisos.length, 0);
});
test('reactivar la alerta la vuelve a habilitar', async () => {
  const h1 = planas(); h1[19] = vela(hora(19), 111);
  const r = await correr(base, { h1 });
  assert.equal((await correr({ ...base, armed: now - 1000 }, { h1, estados: r.cambios })).avisos.length, 1);
});
test('si la disparó otro dispositivo, avisa a los que están cerrados una sola vez', async () => {
  const a = { ...base, active: false, status: 'disparada', last: { t: now - 3e4, title: 'T', body: 'B' } };
  assert.deepEqual(grupos([a], now), ['BTCUSDT|1h']);
  const r = await correr(a); assert.equal(r.avisos[0].body, 'B');
  assert.equal((await correr(a, { estados: r.cambios })).avisos.length, 0);
});
test('indicadores, señales, estrategia y líneas dibujadas', async () => {
  const h1 = Array.from({ length: 300 }, (_, i) => vela(hora(i - 280), 100 + Math.sin(i / 7) * 10 + i / 20, 101 + Math.sin(i / 7) * 10 + i / 20, 99 + Math.sin(i / 7) * 10 + i / 20));
  const strat = { mode: 'builder', strat: { entry: 'emaCross', fastLen: 5, slowLen: 20, rsiLen: 14, atrLen: 14, adxLen: 14, stFactor: 3, stLen: 10 } };
  const as = [{ ...base, id: 'b1', src: 'rsi', sp: { len: 14 }, op: 'gt', rv: 1 }, { ...base, id: 'b2', src: 'ema', sp: { len: 21 }, op: 'gt', rtype: 'series', rser: 'sma', rsp: { len: 500 } },
    { ...base, id: 'b3', src: 'sig:btfBuy', trig: 'close' }, { ...base, id: 'b4', src: 'sig:stratLong', strat, trig: 'close' }, { ...base, id: 'b5', op: 'gt', rtype: 'draw', draw: 'd1' }, { ...base, id: 'b6', src: 'macdhist', sp: { f: 12, s: 26, sig: 9 }, op: 'lt', rv: 1e9 }];
  const r = await correr(as, { h1, dibujos: () => [{ id: 'd1', type: 'hline', pts: [{ p: 50 }] }] });
  assert.deepEqual(r.avisos.map(x => x.tag.split(':')[1]).filter(x => !/b[34]/.test(x)), ['b1', 'b5', 'b6']);
});
test('el catálogo de indicadores también se revisa en el servidor', async () => {
  const h1 = Array.from({ length: 300 }, (_, i) => ({ ...vela(hora(i - 280), 100 + Math.sin(i / 7) * 10), h: 112, l: 88, b: 0.4 })), sr = { k: 3, d: 3, rl: 14, sl: 14, src: 'close' };
  const as = [{ ...base, id: 'c1', src: 'i:stochrsi:0', sp: sr, op: 'gt', rv: -1 }, { ...base, id: 'c2', op: 'gt', rtype: 'series', rser: 'i:hma:0', rsp: { len: 9, src: 'low' } }, { ...base, id: 'c3', src: 'i:vdelta:0', op: 'lt', rv: 0 }];
  assert.deepEqual((await correr(as, { h1 })).avisos.map(x => x.tag.split(':')[1]), ['c1', 'c2', 'c3']);
});
test('no toma código propio, futuros, vencidas ni pausadas', () => {
  const no = [{ ...base, src: 'usig:x:y' }, { ...base, src: 'i:noexiste:0' }, { ...base, src: 'i:fund:0' }, { ...base, rtype: 'series', rser: 'i:noexiste:0' }, { ...base, src: 'sig:stratLong', strat: { mode: 'code' } }, { ...base, sym: 'TSLAUSDT.P' }, { ...base, exp: now - 1 }, { ...base, active: false, status: 'pausada' }, { ...base, n: { push: false } }];
  assert.deepEqual(grupos(no, now), []);
});
test('el cifrado push se puede leer del otro lado (RFC 8291)', async () => {
  const par = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']), pub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)), auth = crypto.getRandomValues(new Uint8Array(16));
  const m = await cifrar({ p256dh: b64u(pub), auth: b64u(auth) }, 'hola ñ 🔔');
  const salt = m.slice(0, 16), el = m[20], suya = m.slice(21, 21 + el), datos = m.slice(21 + el), te = new TextEncoder();
  const hk = async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), n * 8));
  const sec = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', suya, { name: 'ECDH', namedCurve: 'P-256' }, false, []) }, par.privateKey, 256));
  const ikm = await hk(auth, sec, new Uint8Array([...te.encode('WebPush: info\0'), ...pub, ...suya]), 32);
  const k = await crypto.subtle.importKey('raw', await hk(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), 'AES-GCM', false, ['decrypt']);
  const pl = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: await hk(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12) }, k, datos));
  assert.equal(pl.at(-1), 2); assert.equal(new TextDecoder().decode(pl.slice(0, -1)), 'hola ñ 🔔'); assert.equal(deB64u(b64u(salt)).length, 16);
});
test('motor.js coincide con index.html', () => { execFileSync('node', [new URL('../scripts/motor.mjs', import.meta.url).pathname, '--check']); });
test('el servidor sólo revisa pares de Binance al contado', () => {
  const g = grupos(['BTCUSDT', 'TSLAUSDT.P', 'HL:SP500', 'KR:EURUSD', 'TD:AAPL'].map((sym, i) => ({ ...base, id: 'x' + i, sym })), now);
  assert.deepEqual(g, ['BTCUSDT|1h']);
});
