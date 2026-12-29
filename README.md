# Trading Lab

Gráficos, indicadores, estrategias, backtest y operación simulada en una sola página (`index.html`). No necesita compilar nada.

## Dónde se guardan los datos

Siempre en el navegador. Si además se entra con un usuario, indicadores, estrategias, plantillas, dibujos, alertas y operaciones se copian a una base de datos en tu propia cuenta de Cloudflare, y aparecen iguales en la PC y el celular.

El símbolo, la temporalidad, los indicadores del gráfico, los dibujos, la lista de seguimiento y las alertas pasan de un dispositivo abierto a otro en unos segundos, sin recargar; lo demás se ve al abrir la app o al tocar Actualizar. La cantidad de gráficos y los tamaños de los paneles son de cada pantalla. Si dos dispositivos cambian lo mismo, las bibliotecas se juntan y la nube conserva las versiones reemplazadas.

## Activos y de dónde salen los precios

| Se escribe | Fuente | Qué hay | Demora |
|---|---|---|---|
| `BTCUSDT`, `TSLAUSDT.P` | Binance | cripto al contado y futuros; acciones, ETF y materias primas como contratos | en vivo |
| `HL:SP500` | Hyperliquid | acciones, índices, materias primas, tasas y divisas, como contratos 24/7. Hasta 5.000 velas | en vivo |
| `BY:EURUSDUSDT` | Bybit | divisas, acciones, ETF y materias primas, como contratos | en vivo |
| `KR:EURUSD` | Kraken | divisas al contado. Últimas 720 velas | en vivo |
| `TD:AAPL`, `TD:EUR/USD` | Twelve Data | acciones y ETF de EE.UU. y divisas. Cada persona pone su clave gratuita: 8 pedidos por minuto y 800 por día | se actualiza cada minuto |
| `NASDAQ:AAPL`, `BCBA:GGAL` | gráfico de TradingView | casi todo lo demás, sólo para mirar | según la bolsa: en vivo, 15-20 minutos o cierre del día |

En el gráfico de TradingView no se aplican los indicadores propios, los dibujos, las alertas ni el backtest, porque TradingView no entrega sus velas. Las alertas de todo lo que no es Binance al contado avisan sólo con la app abierta o en segundo plano. Las fuentes están en el bloque `Fuentes` de `index.html`.

## Temporalidades

Las mismas de TradingView: tics (1 a 1000), segundos (1 a 45), minutos, horas, días, semanas, meses (1 a 12) y rangos (1 a 1000). **Añadir intervalo personalizado** suma cualquier otra, como 7m o 2 semanas. En la PC las favoritas están en la barra y la flecha abre la lista; en el celular, todas están en la hoja de la temporalidad.

Las que la fuente no da hechas se arman en la app (bloque `Velas` de `index.html`):

- 2m, 10m, 45m, 3h, 3M y las personalizadas, con velas más chicas. Se bajan hasta 20.000, así que una muy irregular, como 59m, muestra menos historia.
- Segundos, con velas de 1 segundo en Binance al contado y con las operaciones una por una en futuros.
- Tics y rangos, sólo en Binance: cubren desde unos minutos hasta unas horas, según cuánto se opere el par. Un rango es el movimiento mínimo del precio.

Hyperliquid, Bybit, Kraken y Twelve Data no tienen tics, segundos ni rangos en la app. Las alertas del servidor revisan de 1 minuto para arriba; las de segundos avisan con la app abierta. La operación automática usa velas de 1 minuto o más.

## En el celular

El gráfico ocupa toda la pantalla, organizado como la app de TradingView. Abajo hay dos cápsulas:

- **Símbolo y temporalidad.** Un toque abre la lista completa. Manteniendo apretado aparece una tira con la lista de seguimiento (o las temporalidades): se desliza y se suelta en la que se quiere, o se suelta y se toca una. La hoja de la temporalidad trae también rangos de fechas y favoritos.
- **Dibujos, Operar y •••.** El lápiz abre el panel Dibujos, con buscador, categorías y estrellas para la barra flotante. Con una herramienta puesta, el mismo botón la suelta. ••• abre el Centro de análisis, con todo lo demás.

La ✕ de arriba lleva a la lista, donde están las pestañas: Lista, Gráfico, Estrategia, Operar y Perfil. Tocar el nombre de un indicador muestra ocultar, configurar, quitar y ••• en su misma línea. Las hojas se cierran deslizándolas hacia abajo o con el botón Atrás. Con el celular acostado las pestañas pasan al costado.

••• → Botones del gráfico → Anteriores vuelve a la barra de antes, con las pestañas siempre a la vista, Indicadores y Alertas en la barra y la tira de dibujo. En el mismo lugar se vuelve a los nuevos. Se elige en cada teléfono.

## Varios gráficos en pantalla

En la PC, el botón con forma de grilla al lado de las temporalidades ofrece 12 disposiciones, de 1 a 8 gráficos. En el celular, ••• → Gráficos en pantalla pone dos, uno arriba del otro, o lado a lado con el teléfono acostado.

- **Tocar un gráfico** lo activa sin moverlo de lugar: los dibujos, las alertas, la estrategia y operar trabajan sobre el que tiene el borde azul. Cada gráfico tiene sus propios indicadores, muestra u oculta la estrategia por su cuenta y muestra los dibujos de su símbolo. Un gráfico nuevo empieza con una copia de los indicadores del activo.
- **El botón de agrandar**, arriba a la derecha de cada gráfico, lo deja solo; arriba quedan los demás para cambiar rápido. En la PC también sirven Alt+Enter y Alt+clic, y Tab pasa al siguiente con el puntero sobre los gráficos.
- **Sincronizar** símbolo, temporalidad, cruz o desplazamiento es opcional, cada uno por separado, y se guarda en cada pantalla.

En el código, todo lo de esta vista cuelga de la clase `cel` del `body` y del bloque `Cel` de `index.html`.

## Medir y herramientas favoritas

- **Medir:** tocá la regla en la barra de dibujo. En la PC, hacé clic en el inicio y en el final, o mantené Shift y hacé clic para empezar sin elegirla. En el celular aparece una cruz: deslizá el dedo para moverla y tocá para marcar cada punto. El cartel muestra la diferencia de precio, el porcentaje, los ticks, las velas, el tiempo y el volumen. Otro toque la quita.
- **Favoritas:** en la barra de dibujo, la estrella abre la lista de herramientas. Las que marques quedan en una barra flotante, que se mueve desde los puntitos. Tocá los puntitos para ocultarla. Las favoritas se copian con tu usuario; el lugar de la barra es de cada dispositivo.

## Analizar un tramo

Clic derecho en el gráfico → **Analizar un tramo**, o su botón en la barra de dibujo (en el celular, ••• → Analizar un tramo). Se marcan el inicio y el final, y los bordes se pueden mover después. El panel muestra qué pasó, qué hizo el precio después de tramos parecidos, las operaciones de la estrategia y las señales que no entraron, con el motivo, y los indicadores. También busca la **estructura** (máximos y mínimos crecientes o decrecientes, y si se rompió), **divergencias** normales y ocultas con el RSI 14, y **patrones**: doble techo y piso, hombro cabeza hombro, triángulos, cuñas, canales y rangos. Tocar uno lo dibuja. Son reglas fijas medidas en ATR (`Analisis.patrones`). Velas japonesas, Elliott y armónicos no se buscan. Dos botones crean alertas en el máximo y el mínimo.

El análisis no usa IA ni manda datos afuera: todo se calcula con las velas cargadas (bloques `Analisis` y `Tramo` de `index.html`). Un tramo es parecido si la forma coincide (correlación de 0,85 o más) y el recorrido mide entre la mitad y el doble. El resultado se compara con lo que pasa desde cualquier vela, y con menos de 10 casos no se muestra porcentaje.

En el mismo menú están la **vista de tabla**, que se copia o se baja en CSV, y la **información del símbolo** con sus **métricas**.

## Asistente con IA

El botón **Asistente** del gráfico (en el celular también ••• → Asistente) abre un chat para preguntar por la estrategia en uso. Hay que haber entrado con un usuario.

- **Qué ve la IA:** un resumen en texto con el activo, la temporalidad, las reglas y ajustes de la estrategia, el resultado del backtest, las últimas 10 operaciones, el diagnóstico y el último valor de los indicadores. No se mandan las velas ni el código. La app no guarda las preguntas ni las respuestas.
- **Cuándo pasó algo:** para preguntas como "¿cuándo el precio cruzó la EMA 21 con el RSI arriba de 50?", la IA traduce la pregunta a condiciones y la app busca las fechas en las velas cargadas (bloque `Buscar` de `index.html`). Hasta 4 condiciones en la misma vela, con precio, volumen, medias, RSI, MACD, ADX, ATR, Bollinger, estocástico y máximos o mínimos previos. Una serie nueva va en `SER` y en las indicaciones de `functions/api/ai.js`.
- **Sobre un tramo:** en Analizar un tramo, **Preguntarle al Asistente** abre el chat con el texto de ese análisis. Las búsquedas también se pueden limitar al tramo.
- **Topes:** 50 preguntas por día por usuario, y un corte general a las 9.500 neuronas de las 10.000 gratis que da Cloudflare por día. Se renuevan a las 00:00 UTC.
- **Activarlo, una sola vez:** en el proyecto de Cloudflare Pages, Settings → Bindings → Add → Workers AI, nombre de la variable `AI`, y volver a publicar. Sin eso, el panel avisa que falta.
- **Modelos:** están en `MODELOS`, en `functions/api/ai.js`. Si Cloudflare retira el primero, usa el segundo. Los que se retiran se avisan en su [registro de cambios](https://developers.cloudflare.com/changelog/product/workers-ai/).

El resumen lo arma el bloque `Asistente` de `index.html`.

## Comparar activos

El botón ⊕ al lado del símbolo (en el celular, **⋯ → Comparar**) superpone otros activos sobre el gráfico. Cada uno puede ir en la misma escala en porcentaje, en una escala propia o en un panel aparte, con su color y estilo. Se guardan como los indicadores: se sincronizan y entran en las plantillas. La escala del precio (normal, logarítmica, porcentaje o base 100) se cambia ahí mismo o con el clic derecho sobre el gráfico.

## Estrategia

El panel explica la estrategia en una frase y la ordena en cuatro pasos: cuándo entrar, qué señales descartar, cuándo salir y cuánto arriesgar. Cada paso muestra sólo lo que usa la señal elegida; lo menos común está en **Más opciones**. **Nueva** ofrece plantillas para empezar y **Mis estrategias** es la biblioteca. Los campos se declaran en `SF` (paso a paso) y `CF` (con código) de `index.html`, y la frase la arma `palabras()`: una opción nueva va en los dos lados.

## Crear indicadores y estrategias

**Indicadores → Mis indicadores → Pegar código** o **Crear uno** (en el celular también ••• → Crear o pegar código) abre una sola ventana con tres caminos:

- **Pegar código:** acepta el Pine Script de TradingView tal como se copia (versiones 2 a 6), el JavaScript de esta app y los archivos exportados. Antes de agregarlo dice qué es, qué dibuja o cuántas operaciones hizo, y si hay un error, en qué línea.
- **Plantillas:** siete ejemplos en Pine para partir de algo que ya anda.
- **Sin código:** se eligen condiciones ("la EMA 9 cruza hacia arriba la EMA 21") y la app escribe el código.

Los `input` del código aparecen como ajustes, y se pueden optimizar los numéricos y los de sí o no.

No se puede: librerías con `import`, datos de otros símbolos, temporalidades menores que la del gráfico, `matrix`, `polyline`, Heikin Ashi, varias entradas a la vez en el mismo sentido (`pyramiding`) ni cantidades por orden. En esos casos la app lo avisa.

El intérprete está en `index.html` entre `pine:inicio` y `pine:fin`; `tests/pine.test.mjs` lo compara con las fórmulas y el backtest de la app.

## Dibujos

La barra de dibujo agrupa unas 57 herramientas: tendencia y tridentes, Gann y Fibonacci, patrones (XABCD, Elliott, ciclos y otros), formas, anotaciones, posiciones, medición y borrador. Todas las herramientas se marcan punto por punto, como la regla: en la PC, un clic por punto (también se puede arrastrar el primer tramo); en el celular, deslizá para mover la cruz y tocá para marcar cada punto. El pincel se dibuja con el dedo y el borrador borra lo que tocás. Al elegir un dibujo aparece su barra con **Opciones** (o doble clic en la PC): niveles, colores, relleno, extensión, textos, coordenadas y en qué temporalidades se ve. **Predeterminar** usa esos ajustes en los próximos dibujos del mismo tipo. Atajos: Alt+T tendencia, Alt+H horizontal, Alt+J rayo horizontal, Alt+V vertical, Alt+C cruz, Alt+F Fibonacci, Ctrl+Z y Ctrl+Y.

## Opciones de los indicadores

⚙ al lado del nombre de un indicador (en el celular, tocar el nombre → Configuración) abre tres pestañas:

- **Entradas:** sus valores, la fuente, el desplazamiento, la media de suavizado y la temporalidad del cálculo. Aparecen sólo las que ese indicador puede usar.
- **Estilo:** cada línea por separado (mostrarla, color, opacidad, grosor, trazo y tipo), fondos, niveles, dibujos y señales, decimales y etiquetas.
- **Visibilidad:** en qué temporalidades se ve.

**Predeterminar** usa esos ajustes la próxima vez que se agregue ese indicador. En el código, cada indicador guarda sólo lo que se cambió (`p`, `x`, `st`, `tfs`; está explicado en el bloque "Opciones de los indicadores" de `index.html`).

## Usuarios

Cada persona entra con su usuario y contraseña y tiene todo separado: configuración, indicadores, estrategias, dibujos, operaciones, alertas y notificaciones. No hay registro abierto: sólo se entra con una invitación del administrador.

- **Invitar:** botón de datos → Personas con acceso → Invitar a alguien. Da un link que sirve una sola vez y vence a los 7 días.
- **Contraseña olvidada:** Nueva contraseña, al lado de la persona, da otro link.
- **Quitar acceso** cierra su sesión en todos lados y conserva sus datos. Después se puede volver a dar acceso o borrar todo.
- **El administrador** es quien tiene la `LAB_CLAVE`. Con "Crear mi usuario" puede entrar también con usuario y contraseña. Sus datos de antes de que hubiera usuarios siguen siendo suyos.
- **Cambiar la `LAB_CLAVE`:** primero, en un dispositivo conectado, Crear mi usuario. Después cambiar el secreto en Cloudflare y volver a publicar. Los dispositivos que entraban con la clave anterior piden entrar de nuevo, sin perder lo que tenían.
- **Cerrar sesión** borra los datos de ese navegador, después de copiarlos a la nube.

La contraseña no sale del navegador: se manda una derivada (PBKDF2) y el servidor guarda sólo su huella. Quien administra la cuenta de Cloudflare puede ver los datos guardados en la base.

## Publicar en Cloudflare Pages con guardado en la nube

1. **Crear el proyecto.** En el panel de Cloudflare, Workers & Pages → Create → Pages → conectar este repositorio. Sin comando de compilación y con la carpeta de salida en `/`. El nombre del proyecto define la dirección: `nombre.pages.dev`.
2. **Crear la base.** Storage & Databases → D1 → Create, con cualquier nombre, por ejemplo `trading-lab`. Las tablas se crean solas.
3. **Vincularla.** En el proyecto: Settings → Bindings → Add → D1 database. Nombre de la variable: `DB`.
4. **Poner la clave.** En el proyecto: Settings → Variables and Secrets → Add. Nombre: `LAB_CLAVE`, con una clave larga y difícil de adivinar (mínimo 12 caracteres), marcada como secreto (Encrypt).
5. **Volver a publicar.** Deployments → Retry deployment, para que tome la base y la clave.
6. **Conectar.** Abrir la app, botón de datos → Entrar con la clave de administrador. Después conviene tocar Crear mi usuario.

**Si ya usabas la app en otra dirección:** los datos del navegador no pasan solos de una dirección a otra. En la dirección vieja, Datos → Descargar copia. En la nueva, Datos → Restaurar copia, y recién después entrar.

La clave da acceso a todo lo del administrador y a manejar los usuarios, incluidos los webhooks de las alertas. No la pongas en el repositorio.

## Alertas en el celular con la app cerrada

1. **Entrar con tu usuario** en el celular.
2. **Instalar la app.** En Chrome de Android: Alertas → Instalar la app, o menú ⋮ → Agregar a la pantalla principal → Instalar.
3. **Activar.** La primera vez que se abre desde su ícono, la app pide permiso para las notificaciones y queda activada. Si no se aceptó: Alertas → Activar notificaciones. Con "Probar aviso" se comprueba que lleguen.

Si en un usuario hay una app instalada en Android, los otros navegadores de Android no repiten el aviso. En Alertas se puede pedir recibirlos también ahí, por ejemplo en un segundo teléfono sin la app. Si a la app no se le puede entregar (se desinstaló), vuelven a avisar los navegadores.

La app ofrece instalarse sola al crear la cuenta y al abrirla en un navegador donde no está. Si se toca Ahora no, no vuelve a aparecer; queda en el botón de datos → Instalar la app. En iPhone se agrega desde Compartir → Agregar a inicio, y hay que entrar de nuevo la primera vez.

El servidor revisa las alertas una vez por minuto (`functions/api/vigilar.js`) y manda la notificación. Si el precio tocó un nivel y volvió entre una revisión y otra, también avisa. Las alertas que usan código propio y las de futuros, acciones y commodities (`.P`) avisan sólo con la app abierta o en segundo plano: el plan gratuito de Cloudflare no puede ejecutar código guardado y Binance rechaza sus pedidos de futuros (403, también por WebSocket). En Android, el segundo plano se activa solo cuando hay alguna de esas alertas.

**El reloj.** Cloudflare Pages no tiene tareas programadas, así que un Worker aparte llama a la revisión cada minuto. Se instala una sola vez: Workers & Pages → Create Worker, nombre `trading-lab-reloj`, pegar `reloj/worker.js`, y en Settings: Trigger Events → cron `* * * * *`; Bindings → Service binding `SELF` hacia el mismo Worker; Placement → Region → AWS `sa-east-1` (San Pablo), porque Binance rechaza los pedidos que salen de algunos países. Si cambia la dirección de la app, hay que cambiarla también ahí. Entra en el plan gratuito: usa unos 4.300 pedidos por día con un par y una temporalidad, y 1.440 más por cada combinación extra, de los 100.000 diarios. Revisa hasta 45 combinaciones entre todos los usuarios, repartidas parejo.

**Si cambian las fórmulas** marcadas con `motor:inicio` en `index.html`, hay que correr `node scripts/motor.mjs` para que el servidor use las mismas. `node --test tests/*.test.mjs` avisa si faltó.

## Widget de Android con la lista de seguimiento

Android no deja que una app web ponga widgets en la pantalla de inicio, así que lo hace una app aparte y chica: el código está en `android/` y el archivo que se instala es `trading-lab-widget.apk`. No hay versión para iPhone.

1. En el celular: Lista → ícono de la casita → **Descargar el widget**, y aceptar instalarlo. Android avisa porque no viene de Play Store.
2. En la misma ventana: **Conectar mis listas**.
3. En la app que se abre: **Poner el widget en el inicio**.

En el widget, la rueda elige qué lista muestra, el tema (sistema, claro u oscuro) y si se ven los logos. Cada widget puede tener una lista distinta. Las listas se crean en la app: Lista → tocar el nombre de la lista.

Los precios los pide el celular directo a Binance, Hyperliquid, Bybit y Kraken, cada minuto con la pantalla prendida y al tocar la flecha. Los símbolos de TradingView y Twelve Data aparecen sin precio. Las listas se vuelven a leer cada 5 minutos con una llave que sólo sirve para eso (`functions/api/widget.js`). Tocar un símbolo abre la app con `?ver=SÍMBOLO`.

**Para generar el APK** hacen falta el SDK de Android y la llave con la que se firma, que no está en este repositorio porque es público. Con otra llave, Android no deja actualizar: hay que desinstalar el widget y ponerlo de nuevo. Subir `versionCode` en `android/app/build.gradle` y después:

```
cd android && LAB_LLAVE=/ruta/llave.properties gradle assembleRelease
cp app/build/outputs/apk/release/app-release.apk ../trading-lab-widget.apk
```

Si cambian los nombres de los símbolos en `index.html`: `node scripts/nombres-widget.mjs`. Para probar en un emulador, `gradle assembleDebug` usa precios inventados de `android/herramientas/servidor.mjs`.

## Avisar que hay una versión nueva

Quien tiene la app abierta ve "Hay una versión nueva", con lo que cambió y el botón Actualizar. Se revisa cada 5 minutos y al volver a la app. Nunca se recarga sola.

Los textos salen de la lista `novedades`, al principio de `index.html`. Con cada cambio que vayan a notar los usuarios, agregar una línea arriba con el número siguiente. Sin esa línea, el cambio se publica igual pero no se avisa. `node --test tests/*.test.mjs` avisa si faltó.

## Probar en la computadora

```
echo "LAB_CLAVE=una-clave-de-prueba" > .dev.vars
npx wrangler pages dev . --d1 DB
```
