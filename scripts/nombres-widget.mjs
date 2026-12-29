// Copia los nombres de los símbolos de index.html al widget de Android: node scripts/nombres-widget.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { pathToFileURL } from 'node:url';

export const DESTINO = new URL('../android/app/src/main/res/raw/nombres.json', import.meta.url);
export function nombres() {
  const t = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const a = /const NAMES = (\{\s*BTC: [\s\S]*?\n  \});/.exec(t), b = /Object\.assign\(NAMES, (\{[\s\S]*?\})\);/.exec(t);
  return JSON.stringify(runInNewContext(`Object.assign(${a[1]}, ${b[1]})`)) + '\n';
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync(DESTINO, nombres());
