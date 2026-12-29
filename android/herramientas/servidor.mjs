// Servidor de prueba para la versión debug del widget: contesta como la app y como las fuentes de precios, con números inventados.
//   node android/herramientas/servidor.mjs   (el emulador lo ve en http://10.0.2.2:8099)
import { createServer } from 'node:http';

let lista = ['BTCUSDT', 'ETHUSDT', 'XAUUSDT.P', 'SOLUSDT', 'HL:SP500', 'KR:EURUSD', 'BY:TSLAUSDT', 'PEPEUSDT', 'NOEXISTE', 'TV:BCBA:GGAL'];
const PX = { BTCUSDT: [98420.5, 0.87], ETHUSDT: [3410.12, -1.2], SOLUSDT: [189.4, 2.31], XAUUSDT: [4512.3, 0.44], DOGEUSDT: [0.04584, -3.54], ADAUSDT: [0.1217, -1.54], PEPEUSDT: [0.00001234, -3.05] };
const tk = (s) => ({ symbol: s, lastPrice: (PX[s][0] * (1 + Math.random() / 1e4)).toFixed(PX[s][0] < 0.001 ? 8 : PX[s][0] < 1 ? 5 : 2), priceChangePercent: String(PX[s][1]) });
createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), [, host, ...p] = u.pathname.split('/'), ruta = p.join('/'), a = u.searchParams;
  const ok = (o, s = 200) => { console.log(new Date().toISOString().slice(11, 19), s, q.method, host, ruta, u.search); r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(o)); };
  if (host === 'poner') { lista = a.get('l').split(','); return ok(lista); }
  if (ruta === 'api/widget') return q.headers.authorization === 'Bearer w_' + 'a'.repeat(43) ? ok({ simbolos: lista, listas: [{ id: 'favs', nombre: 'Lista de seguimiento', simbolos: lista }, { id: 'l1', nombre: 'Lista roja', simbolos: ['DOGEUSDT', 'ETHUSDT', 'ADAUSDT', 'SOLUSDT'] }] }) : ok({ error: 'no' }, 401);
  if (ruta === 'api/v3/ticker/24hr') {
    if (a.has('symbols')) { const l = JSON.parse(a.get('symbols')); return l.every(s => PX[s]) ? ok(l.map(tk)) : ok({ code: -1121, msg: 'Invalid symbol.' }, 400); }
    return PX[a.get('symbol')] ? ok(tk(a.get('symbol'))) : ok({ code: -1121 }, 400);
  }
  if (ruta === 'fapi/v1/ticker/24hr') return ok(tk(a.get('symbol')));
  if (ruta === 'v5/market/tickers') return ok({ retCode: 0, result: { list: [{ lastPrice: '402.15', price24hPcnt: '-0.0132' }] } });
  if (ruta === '0/public/Ticker') return ok({ error: [], result: { ZEURZUSD: { c: ['1.17820', '1'], o: '1.17510' } } });
  if (host === 'api.hyperliquid.xyz') return ok([{ universe: [{ name: 'xyz:XYZ100' }, { name: 'xyz:SP500' }] }, [{ markPx: '25100', prevDayPx: '25000' }, { markPx: '6871.4', prevDayPx: '6840.2' }]]);
  ok({ error: 'ruta' }, 404);
}).listen(8099, () => console.log('listo'));
