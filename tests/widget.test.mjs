// node --test tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nombres, DESTINO } from '../scripts/nombres-widget.mjs';

test('el widget de Android usa los mismos nombres que la app', () => {
  assert.equal(readFileSync(DESTINO, 'utf8'), nombres(), 'corré node scripts/nombres-widget.mjs y volvé a generar el APK');
});
