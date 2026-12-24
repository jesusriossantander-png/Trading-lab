// Reloj de las alertas: una vez por minuto le pide a Trading Lab que revise los precios.
// Cloudflare Pages no tiene tareas programadas, por eso esto va en un Worker aparte.
//
// Los cron salen de cualquier país, y Binance rechaza (error 451) los pedidos de algunos, como Estados Unidos.
// La región del Worker sólo vale para fetch, así que el cron se llama a sí mismo (SELF) y el trabajo se hace en San Pablo.
const APP = 'https://trading-lab-jesus.pages.dev/api/vigilar';
async function tic() {
  const { n = 0 } = await (await fetch(APP)).json();
  await Promise.all(Array.from({ length: Math.min(n, 45) }, (_, i) => fetch(APP + '?g=' + i).then(r => r.text())));
}
export default {
  async fetch(pedido) {
    if (new URL(pedido.url).hostname !== 'reloj') return new Response(null, { status: 404 });   // sólo lo llama el cron
    await tic();
    return new Response('ok');
  },
  async scheduled(evento, env) {
    const r = await env.SELF.fetch('https://reloj/');
    if (!r.ok) throw new Error('El reloj respondió ' + r.status);
  },
};
