# Ranking Kit

Un ranking público para tu web, sobre Cloudflare Workers + D1. Sin registro de usuarios, sin login, sin dependencias y sin paso de compilación.

Tú ya tienes tu web, tu cuestionario o tu juego, en el lenguaje que prefieras. Esto solo es la pieza que falta: guardar puntuaciones y enseñarlas ordenadas.

```js
await RankingKit.submit({ name: "Alejandro", avatar: "fox", score: 45 });
```

Guarda tres cosas por participante: nombre, avatar y puntuación. Un mismo nombre solo mejora su marca: si vuelve a jugar y puntúa menos, la anterior se mantiene.

## Los dos modos

Se elige con `mode` en `src/config.js`.

### `"client"` — por defecto

Tu web calcula la puntuación y la envía. El kit no sabe nada de tus preguntas: puedes tener un cuestionario en HTML, un juego en canvas, un test en React o lo que sea, en el idioma que quieras.

**Contrapartida, y conviene decirlo claro:** la puntuación llega del navegador, y el navegador puede mentir. Cualquiera que abra la consola puede enviar la puntuación máxima. El servidor comprueba que sea un entero dentro de `[0, maxScore]` —eso evita que un envío absurdo reviente el ranking para todos—, pero no puede saber si es real.

Para el ranking de un libro, un curso o una comunidad, esto sobra. Si hay un premio de por medio, usa el otro modo.

### `"quiz"` — cuando no puede haber trampas

Guardas las preguntas en `src/quiz.js`, tu web envía las respuestas y **el servidor calcula los puntos**. Las soluciones nunca llegan al navegador, así que nadie puede inflar su marca.

```js
await RankingKit.submit({ name, avatar, answers: { q1: 2, q2: [0, 3], q3: "la sombra" } });
```

A cambio, el cuestionario pasa a vivir aquí y no en tu web. Lee la sección "El cuestionario" más abajo.

## Por qué así

- **D1 y no KV.** KV ordena por clave, no por valor: sacar un top exigiría leer todas las entradas y ordenarlas en memoria, y además su consistencia es eventual (hasta un minuto). D1 es SQLite: `ORDER BY score DESC LIMIT 20` y listo.
- **El widget es un web component.** Funciona igual en HTML plano, React, Astro, WordPress o lo que sea, y adopta el diseño del sitio mediante variables CSS.
- **Sin build.** Es JavaScript que se despliega tal cual.

## Puesta en marcha

Necesitas Node.js. Para publicar, también una cuenta de Cloudflare (el plan gratuito basta).

### Probarlo en local primero

No hace falta cuenta: la base de datos es un SQLite en tu disco.

```bash
npm install
npm run db:init:local
npm run dev
```

Con el servidor en marcha, abre `demo.html` en el navegador. Es un ejemplo completo del modo `client`: las preguntas están escritas en su HTML y se corrigen en su JavaScript, y lo único que toca el kit es la línea del `submit`. Sirve de plantilla para ver dónde encaja cada pieza.

### Publicar

```bash
npx wrangler login

# 1. Crear la base de datos
npx wrangler d1 create ranking-kit-db
```

El comando anterior imprime un `database_id`. Cópialo en `wrangler.jsonc`, sustituyendo `PENDIENTE_DE_RELLENAR`.

```bash
# 2. Crear las tablas
npm run db:init

# 3. Publicar
npm run deploy
```

Wrangler devuelve una URL del tipo `https://ranking-kit.TU-SUBDOMINIO.workers.dev`. Esa es la dirección de tu ranking.

Si te quedas con `demo.html` para seguir probando, cambia ahí la URL de localhost por la del Worker: está en dos sitios al final del archivo, el `src` del `<script>` y la constante `ENDPOINT`.

### Cambiar el nombre del proyecto

`ranking-kit` aparece en **tres** sitios y hay que cambiarlos todos, o `npm run db:init` fallará por no encontrar la base:

| Dónde | Qué cambiar |
|---|---|
| `package.json` | `name`, y el nombre de la base en los scripts `db:init` **y** `db:init:local` |
| `wrangler.jsonc` | `name` (el Worker) y `database_name` |
| Al crear la base | El nombre que le des en `wrangler d1 create`, que debe coincidir con los otros dos |

## Integrar el ranking en tu web

Una línea para cargar el widget y una etiqueta donde quieras que aparezca:

```html
<script src="https://ranking-kit.TU-SUBDOMINIO.workers.dev/widget.js" defer></script>

<ranking-board limit="20"></ranking-board>
```

Atributos disponibles:

| Atributo | Para qué sirve |
|---|---|
| `limit` | Cuántas posiciones mostrar (máximo 100, por defecto 20) |
| `board-title` | Título del bloque, si quieres uno distinto al configurado |
| `highlight` | Nombre a resaltar en la lista (útil tras responder) |
| `poll` | Segundos entre refrescos automáticos. Sin este atributo, no refresca |
| `endpoint` | Solo si sirves el widget desde otro dominio que el Worker |

## Enviar una puntuación

```js
const resultado = await RankingKit.submit({
  name: "Alejandro",
  avatar: "fox",      // opcional
  score: 45           // en modo "quiz", `answers` en lugar de `score`
});

// resultado.score        -> puntos de este intento
// resultado.maxScore
// resultado.bestScore    -> su mejor marca (puede ser de un intento anterior)
// resultado.improved     -> true si este intento ha cambiado su marca
// resultado.firstAttempt -> true si es la primera vez que envía
// resultado.attempts
// resultado.rank         -> posición en el ranking
// resultado.totalPlayers
// resultado.detail       -> solo en modo "quiz": acierto por pregunta
```

`improved` es `true` en el primer envío y cuando la puntuación supera **estrictamente** la marca anterior. Repetir exactamente la misma puntuación es `false`: la fila no cambia. Es el campo con el que decidir qué mensaje enseñar:

```js
mensaje = resultado.improved
  ? `Estás en la posición ${resultado.rank} de ${resultado.totalPlayers}.`
  : `Tu mejor marca sigue siendo ${resultado.bestScore}, el ranking no cambia.`;
```

El helper refresca automáticamente cualquier `<ranking-board>` de la página, saltándose la caché para que el participante se vea a sí mismo al instante, y resalta su fila.

## Configuración

Todo en `src/config.js`:

| Ajuste | Para qué |
|---|---|
| `title` | Título que muestra el widget |
| `mode` | `"client"` (tu web puntúa) o `"quiz"` (puntúa el servidor) |
| `maxScore` | Tope aceptado en modo `client`. En modo `quiz` se ignora |
| `avatars` | Mapa `id: emoji`. Déjalo en `{}` si no quieres avatares |
| `maxNameLength` | Longitud máxima del nombre |
| `defaultLimit` | Posiciones que devuelve el ranking por defecto |
| `BLOCKED_WORDS` | Palabras vetadas en el nombre. Ajústalo al idioma de tu público |

### Avatares

Se definen solo en `CONFIG.avatars`, como pares `id: emoji`:

```js
avatars: { fox: "🦊", owl: "🦉", bear: "🐻" }
```

Es el único sitio donde tocarlos: el servidor valida contra esa lista y el widget recibe los emojis por la API. Si pintas un selector de avatar en tu web, léelo de `GET /api/config` en vez de copiar los emojis, o tendrás la lista duplicada.

El avatar es opcional en cada envío: quien no lo mande sale con un genérico.

## El cuestionario (solo en modo `quiz`)

Vive en `src/quiz.js`. Con `mode: "client"` puedes ignorar ese archivo entero.

```js
// una opción correcta: `correct` es el índice dentro de `options`
{ id: "q1", type: "single", points: 10,
  prompt: "¿En qué capítulo aparece el faro?",
  options: ["Uno", "Dos", "Tres", "Cuatro"],
  correct: 2 }

// varias correctas: hay que acertar todas, no hay puntuación parcial
{ id: "q2", type: "multiple", points: 15,
  prompt: "¿Qué dos objetos guarda?",
  options: ["La brújula", "El reloj", "La carta", "La llave"],
  correct: [0, 3] }

// texto libre: vale cualquiera de las formulaciones de `accept`
{ id: "q3", type: "text", points: 20,
  prompt: "¿Cómo se llama el barco?",
  accept: ["la sombra", "sombra"] }
```

Las respuestas de texto se comparan ignorando mayúsculas, acentos y signos: "¡La Sombra!" y "la sombra" cuentan igual.

**Cuidado con el orden de las opciones.** `correct: 2` significa "la tercera opción", no un texto concreto: el servidor recibe un número. Por eso lo recomendable es pintar el formulario desde `GET /api/quiz`, que devuelve enunciados y opciones (nunca las soluciones): así el orden que ve el participante y el que usa el servidor para corregir son el mismo array.

Si prefieres escribir el formulario a mano, el `value` de cada opción debe ser su índice en `options`, y **reordenar opciones en el HTML sin tocar `quiz.js` rompe la corrección sin dar ningún error**. Tras cualquier cambio, `node test.mjs`.

Tras cambiar la configuración, `npm run deploy`.

## Protección antibot (recomendado)

Especialmente en modo `client`, donde la puntuación no se puede verificar. Con el plan gratuito de Cloudflare:

1. En el panel de Cloudflare, Turnstile → añadir sitio. Te da una clave pública y una secreta.
2. Guarda la secreta: `npx wrangler secret put TURNSTILE_SECRET`
3. En tu web, añade el widget de Turnstile y pasa su token a `RankingKit.submit({ ..., turnstileToken })`.

Si no configuras `TURNSTILE_SECRET`, la verificación se omite y todo sigue funcionando.

Para limitar envíos por IP, descomenta el bloque `kv_namespaces` de `wrangler.jsonc` tras crear el namespace con `npx wrangler kv namespace create RATE_LIMIT`. Sin él, no hay límite.

## API

| Método y ruta | Qué hace |
|---|---|
| `GET /api/leaderboard?limit=20` | Top de posiciones. Cacheado 10 segundos |
| `GET /api/rank/:nombre` | Posición y marca de un participante |
| `GET /api/config` | Título, avatares y límites, para pintar tu formulario |
| `GET /api/quiz` | Solo en modo `quiz`: preguntas y opciones, nunca las soluciones |
| `POST /api/submit` | Envía la puntuación (o las respuestas) y devuelve posición |
| `GET /widget.js` | El widget |

## Tests

```bash
node test.mjs
```

Cubren normalización de nombres, filtro de palabras, validación de la puntuación entrante y, en modo `quiz`, el cálculo de puntos y que no se pueda inyectar la puntuación desde el cliente. También revisan tu propia configuración: que el modo exista, que `maxScore` sea sensato y que los índices de `correct` apunten a opciones que existan.

## Costes

Con el plan gratuito de Cloudflare: 100.000 peticiones al día en Workers y 5 millones de lecturas de fila al día en D1. Para el ranking de un libro, sobra.

## Límites conocidos

**Sin login, el nombre es la identidad:** dos personas que escriban "Ana" comparten fila. Es una decisión deliberada (simplicidad frente a registro de usuarios), pero conviene saberlo. Si hace falta separar homónimos, la vía sería devolver un identificador secreto en el primer envío, guardarlo en `localStorage` y exigirlo para actualizar esa fila.

**El widget se cachea una hora.** `widget.js` se sirve con `max-age=3600`, así que tras un `npm run deploy` que lo cambie, los navegadores que ya lo tenían pueden seguir con la versión vieja hasta 60 minutos. Para forzar la actualización, añade una versión al `src`: `widget.js?v=2`.
