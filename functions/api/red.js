// Prueba temporal: ¿Cloudflare llega a los precios de Binance?
export async function onRequest({ request }) {
  const us = ['https://data-api.binance.vision/api/v3', 'https://api.binance.com/api/v3', 'https://fapi.binance.com/fapi/v1'];
  const r = await Promise.all(us.map(async (u) => { try { const x = await fetch(u + '/klines?symbol=BTCUSDT&interval=1m&limit=1'); return [u, x.status, (await x.text()).slice(0, 80)]; } catch (e) { return [u, 'error', String(e)]; } }));
  return Response.json({ colo: request.cf && request.cf.colo, r });
}
