// Prueba temporal: ¿Cloudflare llega a los precios?
export async function onRequest({ request }) {
  const k = '/klines?symbol=BTCUSDT&interval=1m&limit=1';
  const us = ['https://data-api.binance.vision/api/v3' + k, 'https://api.binance.com/api/v3' + k, 'https://api-gcp.binance.com/api/v3' + k, 'https://api1.binance.com/api/v3' + k, 'https://api4.binance.com/api/v3' + k, 'https://fapi.binance.com/fapi/v1' + k,
    'https://www.okx.com/api/v5/market/candles?instId=BTC-USDT&bar=1m&limit=1', 'https://api.bybit.com/v5/market/kline?category=spot&symbol=BTCUSDT&interval=1&limit=1', 'https://api.gateio.ws/api/v4/spot/candlesticks?currency_pair=BTC_USDT&interval=1m&limit=1', 'https://api.kucoin.com/api/v1/market/candles?type=1min&symbol=BTC-USDT'];
  const r = await Promise.all(us.map(async (u) => { try { const x = await fetch(u, { headers: { 'user-agent': 'price-alerts/1.0', accept: 'application/json' } }); return [u.slice(8, 40), x.status, x.headers.get('server'), (await x.text()).slice(0, 300)]; } catch (e) { return [u, 'error', String(e)]; } }));
  return Response.json({ colo: request.cf && request.cf.colo, r });
}
