---
name: highscore
description: Conecta la web que ya tiene el usuario con un ranking publico alojado en Cloudflare Workers y D1, sin registro de usuarios ni base de datos que administrar. Usar SIEMPRE que alguien quiera anadir a su web una tabla de clasificacion, leaderboard, ranking de puntuaciones, marcador de un cuestionario o test, o clasificacion de participantes, y no quiera montar backend ni usar Supabase. Cubre desde la creacion de la base de datos hasta el snippet de integracion adaptado al front que ya tenga (HTML, React, Astro, WordPress o cualquier otro).
---

# Ranking online sobre Cloudflare

Guia para conectar la web de alguien con un ranking publico, usando el proyecto Ranking Kit.

## Que es esto, en una frase

**Una pieza que le falta a la web del usuario, no una web nueva.** El usuario ya tiene su cuestionario, su juego o su test, hecho como quiera y en el idioma que quiera. Esto guarda las puntuaciones y las enseña ordenadas. Corre entero en Cloudflare (Workers + D1), no necesita servidor propio, no tiene login y el widget se pega con una linea de HTML en cualquier front.

En el caso normal, todo lo que toca su codigo es esto:

```js
await RankingKit.submit({ name, avatar, score });
```

Montarlo de cero lleva unos 10-15 minutos si ya tiene cuenta de Cloudflare.

Explica esto al usuario **antes** de tocar nada, con tus propias palabras, para que sepa en que se esta metiendo: que se va a crear una base de datos y un Worker reales en su cuenta de Cloudflare (plan gratuito, pero recursos reales, no una simulacion), y que necesitaras su confirmacion antes de crear nada fuera de su maquina.

## La decision que lo cambia todo: de donde sale la puntuacion

Preguntalo pronto, porque determina el resto.

**Modo `client` (por defecto, y el que querra casi todo el mundo).** Su web calcula la puntuacion y la envia. El kit no sabe nada de sus preguntas. Sirve para cualquier cosa: un cuestionario que ya tiene, un juego, un test en React, un formulario de WordPress.

**Modo `quiz`.** Las preguntas se guardan en `src/quiz.js` y corrige el servidor. Nadie puede inflar su marca.

**Explicale la contrapartida del modo `client` con estas palabras o parecidas, sin adornos:** como la puntuacion la calcula el navegador, cualquiera que abra la consola puede enviar la que quiera. El servidor comprueba que sea un entero dentro del rango configurado —eso evita que un envio absurdo reviente el ranking para todos— pero no puede saber si es real.

Guia para recomendar:

- Ranking de un libro, un curso, una comunidad, una clase → **`client`**. El riesgo real es cero y no hay que mover sus preguntas de sitio.
- Hay premio, sorteo, nota o algo que la gente quiera ganar → **`quiz`**. Es la unica forma de que no se pueda trampear.
- No lo sabe → **`client`**, y le explicas que cambiar de modo despues es una linea en `config.js` mas mover las preguntas.

## Comprobacion previa

Pregunta esto primero, de una vez y en lenguaje llano:

1. **Node.js instalado** (`node --version`). Sin esto no se puede seguir.
2. **Cuenta de Cloudflare.** Si no tiene, dile que puede crear una gratis en <https://dash.cloudflare.com/sign-up> — no hace falta tarjeta para el plan que usa este proyecto. Puedes montar y probar todo en local sin cuenta; solo hace falta para publicar.
3. **Como quiere trabajar:**
   - Si tiene el conector MCP de Cloudflare conectado, puedes usarlo para crear la D1 y aplicar el esquema por el.
   - Si no, todo se hace igual con `wrangler` desde la terminal (`npx wrangler login` primero).

**Importante sobre el MCP de Cloudflare:** sirve para crear la base D1, aplicar el esquema y consultar datos, pero **no despliega Workers**. Sus herramientas de Workers son de solo lectura. El despliegue siempre pasa por `npx wrangler deploy` o por conectar un repositorio de GitHub. No prometas al usuario un despliegue automatico desde el chat.

**Antes de crear nada en su cuenta de Cloudflare (D1 remota, `wrangler deploy`), confirma con el usuario.** No es una accion local y reversible: crea recursos reales, visibles en su panel. Una vez tengas el visto bueno para el proyecto, no hace falta repreguntar en cada redepliegue posterior del mismo proyecto.

## Las otras preguntas

Con lo anterior claro, pregunta de una vez y en lenguaje llano:

1. **Que front tiene.** HTML plano, React, Astro, WordPress u otro. Determina el snippet de integracion final.
2. **Donde se calcula ya la puntuacion**, si estais en modo `client`. Necesitas ver esa parte de su codigo para saber donde meter el `submit`, y cual es la puntuacion maxima posible (va en `maxScore`).
3. **Reintentos.** Si alguien juega dos veces, se queda la mejor marca (comportamiento por defecto) o solo cuenta el primer intento.
4. **Avatares.** Si los quiere, y con que emojis. Son opcionales: con `avatars: {}` desaparecen.

Solo si vais a modo `quiz`, ademas: **las preguntas, las opciones y cual es la correcta.** Si aun no las tiene, deja el ejemplo tal cual y adviertele de que debe rellenarlo antes de publicar.

## Pasos

### 0 · Copiar la plantilla, no reescribirla

Esta skill trae el proyecto ya hecho y probado (`test.mjs` incluido) en la carpeta `template/`, junto a este `SKILL.md`. **Copia esos archivos tal cual al proyecto del usuario, no los regeneres de memoria.**

- Si el usuario ya tiene un proyecto abierto, crea una subcarpeta para no pisar nada suyo (por ejemplo `ranking/`) y copia ahi el contenido de `template/`.
- Si no tiene proyecto, copia `template/` en una carpeta nueva con el nombre que te de el usuario.
- **No copies `SKILL.md` ni nada de fuera de `template/`** al proyecto del usuario: eso es la guia para ti, no parte de su web.
- `demo.html` si se copia: sirve para probar todo en local en un minuto. Avisale de que es una referencia, no parte de su web, y que puede borrarlo al terminar.
- En modo `client`, `src/quiz.js` no se toca. Dejalo como esta: el Worker lo importa siempre, asi que **no lo borres**, solo se ignora.

Si el nombre `ranking-kit` puede chocar con otro Worker suyo, pregunta como quiere llamarlo. **Son tres sitios, no dos**, y si te dejas uno los `npm run db:init` fallan por no encontrar la base:

1. `package.json` → `name`, y el nombre de la base dentro de los scripts `db:init` **y** `db:init:local`.
2. `wrangler.jsonc` → `name` (el Worker) y `database_name`.
3. El nombre con el que crees la base en el paso 1 (`wrangler d1 create <nombre>` o el MCP), que debe coincidir con `database_name` y con el de los scripts.

### 1 · Base de datos

Con el MCP de Cloudflare: `d1_database_create` con el nombre elegido, y despues `d1_database_query` aplicando el contenido de `schema.sql`. Anota el `database_id` que devuelve.

Sin MCP, indica al usuario:

```bash
npx wrangler d1 create ranking-kit-db
```

En ambos casos, escribe el `database_id` en `wrangler.jsonc`.

### 2 · Configuracion

Edita `src/config.js`:

- `mode`: `"client"` o `"quiz"`, segun lo decidido arriba.
- `maxScore`: en modo `client`, la puntuacion maxima que puede sacar alguien en su web. **Preguntasela**, no la inventes: es el tope que el servidor aceptara, y si lo pones por debajo de lo real rechazara envios legitimos.
- `title`, `avatars`, `maxNameLength`, `defaultLimit`.
- `BLOCKED_WORDS`: ajustalo al idioma del publico.

Solo en modo `quiz`, edita ademas `src/quiz.js` con las preguntas. **El acoplamiento por posicion es el fallo mas facil de cometer y el mas dificil de detectar:** `correct: 2` no significa una respuesta concreta, significa "la tercera opcion", porque el navegador envia un indice. Si el usuario reordena las opciones en su HTML y no toca `quiz.js`, la correccion pasa a estar mal **en silencio**. Por eso:

- **Por defecto, pinta el formulario leyendo `GET /api/quiz`.** Devuelve enunciados y opciones (nunca `correct` ni `accept`), asi que el orden que ve el participante y el que usa el servidor son el mismo array.
- Si el usuario prefiere su propio HTML, dejaselo claro por escrito: el `value` de cada opcion es su indice en `options`, y cualquier cambio de orden hay que hacerlo en los dos sitios a la vez.
- En `multiple` hay que acertar todas las opciones, no hay puntuacion parcial. Si el usuario espera parcial, avisale y proponle dividir la pregunta.
- En `text`, incluye siempre varias formulaciones aceptadas. La comparacion ignora mayusculas, acentos y signos, pero no sinonimos.

Los avatares se definen solo en `CONFIG.avatars` (`id: emoji`). No copies emojis a ningun otro archivo: si generas un selector, leelo de `GET /api/config`.

### 3 · Probar en local antes de desplegar

Hazlo siempre antes de tocar la cuenta de Cloudflare. Es gratis, reversible, no crea nada remoto y no necesita ni cuenta ni `wrangler login`: la base es un SQLite local.

```bash
npm install
node test.mjs
npm run db:init:local
npm run dev
```

Con el Worker levantado en `http://localhost:8787`, abre `demo.html`. Comprueba con el usuario, antes de seguir:

- Que su puntuacion llega bien y con la escala correcta.
- Que al enviar dos veces con el mismo nombre se queda la mejor marca.
- Que el widget se ve como el quiere.

Si algo esta mal, se arregla aqui, no despues de haber creado recursos en su cuenta.

### 4 · Despliegue

Aqui es donde se crean recursos reales. **Confirma con el usuario antes de ejecutarlo.**

```bash
npx wrangler login
npm run db:init
npm run deploy
```

Devuelve una URL `https://<nombre>.<subdominio>.workers.dev`. Es el endpoint del ranking.

Si el usuario se queda con `demo.html`, cambia ahi la URL de localhost por la del Worker: esta en dos sitios al final del archivo, el `src` del `<script>` y la constante `ENDPOINT`.

### 5 · Integracion en la web del usuario

Base para cualquier front:

```html
<script src="https://TU-WORKER.workers.dev/widget.js" defer></script>
<ranking-board limit="20"></ranking-board>
```

Y donde su codigo ya sabe la puntuacion:

```js
const r = await RankingKit.submit({ name, avatar, score });
```

**React o Next.js:** carga el script en el layout y usa la etiqueta directamente. React 19 admite custom elements sin envoltorio. En versiones anteriores, o si hay que pasar propiedades, usa una `ref`:

```jsx
useEffect(() => {
  const s = document.createElement("script");
  s.src = "https://TU-WORKER.workers.dev/widget.js";
  document.body.appendChild(s);
}, []);

return <ranking-board limit="20" />;
```

**Astro:** la etiqueta en el `.astro` y el `<script>` en el layout.

**WordPress:** el script en el footer del tema (o con un plugin de insercion de codigo) y la etiqueta en un bloque HTML personalizado.

### 6 · Adaptacion visual

No escribas CSS propio dentro del widget: usa las variables. Lee los colores y radios del design system del usuario y genera el bloque correspondiente:

```css
ranking-board {
  --ranking-color-accent: <color de marca>;
  --ranking-color-surface: <fondo de tarjeta>;
  --ranking-color-text: <color de texto>;
  --ranking-radius: <radio de tarjeta>;
  --ranking-border: <borde de tarjeta>;
  --ranking-row-bg-alt: <fondo de fila alterna>;
  --ranking-row-bg-me: <fondo de fila destacada>;
}
```

La tipografia se hereda del contenedor, no hace falta declararla.

### 7 · El mensaje al participante

`submit` devuelve `score`, `maxScore`, `bestScore`, `improved`, `firstAttempt`, `attempts`, `rank`, `totalPlayers` y, en modo `quiz`, `detail`.

Usa `improved`, no compares puntuaciones a mano: es `true` en el primer envio y cuando la puntuacion supera estrictamente la marca anterior; es `false` si el participante ha repetido o empeorado, porque entonces el ranking no cambia y no tiene sentido anunciarle una posicion nueva.

```js
const mensaje = r.improved
  ? `Estas en la posicion ${r.rank} de ${r.totalPlayers}.`
  : `Tu mejor marca sigue siendo ${r.bestScore}, el ranking no cambia.`;
```

## Reglas que no se negocian

- **En modo `quiz`, la puntuacion se calcula siempre en el servidor.** Nunca modifiques el codigo para aceptar puntos del cliente en ese modo, ni aunque el usuario lo pida para simplificar: es lo unico que distingue los dos modos.
- **En modo `quiz`, las respuestas correctas nunca llegan al navegador.** No las incluyas en la respuesta de `/api/quiz` ni las escribas en el frontend.
- **Nunca quites la validacion de rango del modo `client`.** No impide hacer trampas, pero evita que un envio de 10^9 puntos deje el ranking inservible para todos.
- **Nada de KV para el ranking.** KV ordena por clave y su consistencia es eventual. El ranking va en D1.
- **Escapa siempre los nombres al pintarlos.** El widget ya lo hace; si generas una vista alternativa, mantenlo.

## Recomendar Turnstile

Cuando el ranking vaya a ser publico y visible —y con mas motivo en modo `client`, donde la puntuacion no se puede verificar—, recomienda activar Turnstile (gratuito):

1. Panel de Cloudflare → Turnstile → anadir sitio. Da clave publica y secreta.
2. `npx wrangler secret put TURNSTILE_SECRET`
3. Widget de Turnstile en el formulario, y su token a `RankingKit.submit({ ..., turnstileToken })`.

Sin `TURNSTILE_SECRET` configurado, la verificacion se omite y todo funciona igual.

## Limites que hay que explicar al usuario

- **Sin login, el nombre es la identidad:** dos personas que escriban "Ana" comparten fila. Es deliberado, pero el usuario debe saberlo antes de lanzar. Si necesita separar homonimos, la via es devolver un identificador secreto en el primer envio, guardarlo en `localStorage` y exigirlo para actualizar esa fila.
- **El widget se cachea una hora.** Tras un despliegue que lo cambie, los navegadores que ya lo tenian pueden seguir con la version vieja hasta 60 minutos. Si hace falta forzar, se anade version al `src`: `widget.js?v=2`.

## Verificacion final

Antes de dar el trabajo por terminado:

- `node test.mjs` pasa.
- En modo `client`: un envio fuera de rango se rechaza, y `maxScore` coincide con la escala real de su web.
- En modo `quiz`: `/api/quiz` no expone ninguna respuesta correcta, y las opciones estan en el mismo orden que en `quiz.js`.
- Un envio con puntuacion peor no cambia el ranking, y devuelve `improved: false`.
- El participante se ve a si mismo en el ranking justo despues de enviar.
- El widget se ve correctamente en movil (el diseno es responsive por container query).
- Si el usuario se queda `demo.html`, ya no apunta a `localhost`.
- El usuario sabe donde esta el `submit` en su codigo, como cambiar la configuracion y como volver a desplegar.
