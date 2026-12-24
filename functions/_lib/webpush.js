// Notificaciones push estándar (RFC 8291 cifrado aes128gcm, RFC 8292 VAPID) con WebCrypto, sin dependencias.
const te = new TextEncoder();
export const b64u = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const deB64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const junta = (...xs) => { const o = new Uint8Array(xs.reduce((a, x) => a + x.length, 0)); let i = 0; for (const x of xs) { o.set(x, i); i += x.length; } return o; };
const EC = { name: 'ECDSA', namedCurve: 'P-256' }, DH = { name: 'ECDH', namedCurve: 'P-256' };

export async function crearClaves() {
  const k = await crypto.subtle.generateKey(EC, true, ['sign', 'verify']);
  return { pub: b64u(await crypto.subtle.exportKey('raw', k.publicKey)), jwk: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
async function vapid(endpoint, claves, contacto) {
  const key = await crypto.subtle.importKey('jwk', claves.jwk, EC, false, ['sign']);
  const cuerpo = b64u(te.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' }))) + '.' + b64u(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: contacto })));
  const firma = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, te.encode(cuerpo));
  return `vapid t=${cuerpo}.${b64u(firma)}, k=${claves.pub}`;
}
async function hkdf(salt, ikm, info, n) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, k, n * 8));
}
export async function cifrar(sub, texto) {
  const suya = deB64u(sub.p256dh), par = await crypto.subtle.generateKey(DH, true, ['deriveBits']);
  const mia = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey));
  const pub = await crypto.subtle.importKey('raw', suya, DH, false, []);
  const secreto = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: pub }, par.privateKey, 256));
  const ikm = await hkdf(deB64u(sub.auth), secreto, junta(te.encode('WebPush: info\0'), suya, mia), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 16), nonce = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 12);
  const key = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const datos = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, key, junta(te.encode(texto), new Uint8Array([2]))));
  return junta(salt, new Uint8Array([0, 0, 16, 0, mia.length]), mia, datos);
}
// devuelve el código de respuesta del servicio de notificaciones (0 = sin conexión)
export async function enviar(sub, aviso, claves, contacto) {
  const pedido = async () => {
    try {
      const r = await fetch(sub.endpoint, { method: 'POST', body: await cifrar(sub, JSON.stringify(aviso)),
        headers: { authorization: await vapid(sub.endpoint, claves, contacto), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: '14400', urgency: 'high' } });
      return r.status;
    } catch (e) { console.error(e); return 0; }
  };
  const s = await pedido();
  return s === 0 || s === 429 || s >= 500 ? pedido() : s;
}
