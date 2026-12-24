// Reloj de las alertas: una vez por minuto le pide a Trading Lab que revise los precios.
// Cloudflare Pages no tiene tareas programadas, por eso esto va en un Worker aparte.
const APP = 'https://trading-lab-jesus.pages.dev/api/vigilar';
async function tic() {
  const { n = 0 } = await (await fetch(APP)).json();
  await Promise.all(Array.from({ length: Math.min(n, 45) }, (_, i) => fetch(APP + '?g=' + i).then(r => r.text())));
}
export default { scheduled(evento, env, ctx) { ctx.waitUntil(tic()); } };
