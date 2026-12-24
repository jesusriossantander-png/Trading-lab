# Trading Lab

Gráficos, indicadores, estrategias, backtest y operación simulada en una sola página (`index.html`). No necesita compilar nada.

## Dónde se guardan los datos

Siempre en el navegador. Si además se conecta la nube, indicadores, estrategias, plantillas, dibujos, alertas y operaciones se copian a una base de datos en tu propia cuenta de Cloudflare, y aparecen iguales en la PC y el celular.

Cada dispositivo usa la misma clave. Si dos dispositivos cambian lo mismo, las bibliotecas se juntan y la nube conserva las versiones reemplazadas.

## Publicar en Cloudflare Pages con guardado en la nube

1. **Crear el proyecto.** En el panel de Cloudflare, Workers & Pages → Create → Pages → conectar este repositorio. Sin comando de compilación y con la carpeta de salida en `/`. El nombre del proyecto define la dirección: `nombre.pages.dev`.
2. **Crear la base.** Storage & Databases → D1 → Create, con cualquier nombre, por ejemplo `trading-lab`. Las tablas se crean solas.
3. **Vincularla.** En el proyecto: Settings → Bindings → Add → D1 database. Nombre de la variable: `DB`.
4. **Poner la clave.** En el proyecto: Settings → Variables and Secrets → Add. Nombre: `LAB_CLAVE`, con una clave larga y difícil de adivinar (mínimo 12 caracteres), marcada como secreto (Encrypt).
5. **Volver a publicar.** Deployments → Retry deployment, para que tome la base y la clave.
6. **Conectar.** Abrir la app, botón de datos → Guardado en la nube → Conectar, y escribir la clave. Se hace una vez en cada dispositivo.

**Si ya usabas la app en otra dirección:** los datos del navegador no pasan solos de una dirección a otra. En la dirección vieja, Datos → Descargar copia. En la nueva, Datos → Restaurar copia, y recién después Conectar.

La clave da acceso a todo lo guardado, incluidos los webhooks de las alertas. No la pongas en el repositorio.

## Probar en la computadora

```
echo "LAB_CLAVE=una-clave-de-prueba" > .dev.vars
npx wrangler pages dev . --d1 DB
```
