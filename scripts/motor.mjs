// Copia a functions/_lib/motor.js las partes de index.html marcadas con "motor:inicio" y "motor:fin".
// Así el servidor revisa las alertas con exactamente las mismas fórmulas que la app.
//   node scripts/motor.mjs            genera el archivo
//   node scripts/motor.mjs --check    avisa si quedó desactualizado
import { readFileSync, writeFileSync } from 'node:fs';
const raiz = new URL('../', import.meta.url), destino = new URL('functions/_lib/motor.js', raiz);
const html = readFileSync(new URL('index.html', raiz), 'utf8').replace(/\r\n/g, '\n');
const partes = [...html.matchAll(/\/\* motor:inicio\b[\s\S]*?\*\/\n([\s\S]*?)\n[ \t]*\/\* motor:fin \*\//g)].map(m => m[1]);
if (partes.length !== 6) { console.error(`Esperaba 6 partes marcadas en index.html y hay ${partes.length}.`); process.exit(1); }
const js = `// Generado por scripts/motor.mjs a partir de index.html. No lo edites a mano.
/* eslint-disable */
// Armarlo cuesta, así que se crea uno solo y se ajusta con configurar() justo antes de cada cálculo:
// dibujos: (par) => líneas dibujadas en ese par; tz: zona horaria para las fechas; decimales: los del precio
export function crearMotor() {
let dibujos = () => [], tz = 'America/Argentina/Buenos_Aires', PDP = 2;
const configurar = (o) => { dibujos = o.dibujos || (() => []); tz = o.tz || 'America/Argentina/Buenos_Aires'; PDP = o.decimales; };
const store = { get: (k, d) => k.startsWith('draw:') ? dibujos(k.slice(5)) || d : d };
const TFMS = { '1m': 6e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '4h': 144e5, '1d': 864e5, '1w': 6048e5 };
const TFS = [['1m', '1m'], ['5m', '5m'], ['15m', '15m'], ['30m', '30m'], ['1h', '1H'], ['4h', '4H'], ['1d', '1D'], ['1w', '1S']];
const tfLbl = (tf) => (TFS.find(x => x[0] === tf) || [])[1] || tf;
const num = (v, a, b) => v === null || v === undefined || !isFinite(v) ? '—' : v.toLocaleString('es-AR', { minimumFractionDigits: a, maximumFractionDigits: b });
const fp = (v, dp = PDP) => num(v, dp, dp), n2 = (v, d = 2) => num(v, d, d);
const fdate = (t) => new Date(t).toLocaleString('es-AR', { timeZone: tz, day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' });
const priceFormat = (p) => ({ precision: p >= 1000 ? 2 : p >= 10 ? 3 : p >= 1 ? 4 : p >= 0.01 ? 5 : 8 });
const columns = (bars) => ({ t: bars.map(b => b.t), o: bars.map(b => b.o), h: bars.map(b => b.h), l: bars.map(b => b.l), c: bars.map(b => b.c), v: bars.map(b => b.v), b: bars.map(b => b.b ?? null) });
// lo que el catálogo de indicadores nombra de la página: acá sólo se usa el cálculo de las líneas
const IND = {}, S = {}, D = null, GROUPS = [], esc = String, debounce = () => () => {}, INDINFO = new Proxy({}, { get: (_, k) => NEWINFO[k] || [''] });
const runUser = () => { throw new Error('no disponible en el servidor'); }, compileCode = runUser;
${partes.join('\n')}
return { configurar, TFMS, tfLbl, priceFormat, ctxFor, evalAt, summary, fill, defMsg, enServidor, armada, etiqueta, isCh, isMov };
}
`;
if (process.argv.includes('--check')) {
  let hay = ''; try { hay = readFileSync(destino, 'utf8'); } catch {}
  if (hay !== js) { console.error('functions/_lib/motor.js está desactualizado. Corré: node scripts/motor.mjs'); process.exit(1); }
  console.log('motor.js está al día');
} else { writeFileSync(destino, js); console.log('motor.js generado'); }
