# highscore

Una **skill de Claude Code** que conecta la web que ya tienes con un ranking público, alojado en Cloudflare Workers + D1. Sin registro de usuarios, sin backend propio y sin base de datos que administrar.

No es un generador de cuestionarios. Tu web, tu juego o tu test siguen siendo tuyos, hechos como quieras y en el idioma que quieras. Esto es la pieza que falta:

```js
await RankingKit.submit({ name: "Alejandro", avatar: "fox", score: 45 });
```

Le dices a Claude que quieres un ranking, la skill se activa sola y te lleva desde crear la base de datos hasta dejar esa línea puesta en tu código. De cero a publicado, unos 10-15 minutos.

## Qué monta

- Un Worker de Cloudflare con la API del ranking (plan gratuito de sobra).
- Una base D1 (SQLite) con una tabla: nombre, avatar y puntuación.
- Un widget que se pega con una línea de HTML y adopta el diseño de tu sitio:

```html
<script src="https://TU-WORKER.workers.dev/widget.js" defer></script>
<ranking-board limit="20"></ranking-board>
```

Funciona igual en HTML plano, React, Next, Astro o WordPress. El widget es un web component, así que no arrastra ningún framework.

## Los dos modos

**`client` (por defecto).** Tu web calcula la puntuación y la envía. El kit no sabe nada de tus preguntas. La contrapartida, dicha sin rodeos: la puntuación la calcula el navegador, y el navegador puede mentir. El servidor comprueba que sea un entero dentro del rango configurado, pero no puede saber si es real. Para el ranking de un libro, un curso o una comunidad, sobra.

**`quiz`.** Guardas las preguntas en el servidor y él corrige. Las soluciones nunca llegan al navegador, así que nadie puede inflar su marca. Es lo que quieres si hay un premio de por medio.

Se cambia de uno a otro con una línea en `config.js`.

## Instalación

Copia la carpeta de la skill a tu directorio de skills de Claude Code:

```bash
git clone https://github.com/HombreFeliz/highscore.git ~/.claude/skills/highscore
```

Para usarla solo en un proyecto, cópiala en `.claude/skills/` dentro de ese proyecto en vez de en `~/.claude/skills/`.

Comprueba que Claude la ve con `/skills` en una sesión nueva.

## Cómo se dispara

No hace falta invocarla por su nombre. Se activa cuando pides cosas como:

- "quiero añadir un ranking de puntuaciones a mi web"
- "necesito un leaderboard para el cuestionario del libro"
- "una tabla de clasificación de participantes, pero sin montar backend ni Supabase"

También puedes llamarla directamente: `/highscore`.

## Qué hay en este repositorio

| Ruta | Qué es |
|---|---|
| `SKILL.md` | Las instrucciones que lee Claude: qué preguntar, en qué orden y qué no hacer nunca |
| `template/` | El proyecto real, ya hecho y probado, que Claude copia a la web del usuario |
| `template/README.md` | La documentación del proyecto generado (esa sí la lee el usuario final) |
| `template/demo.html` | Ejemplo completo del modo `client` para probarlo todo en local en un minuto |
| `template/src/quiz.js` | El cuestionario del modo `quiz`. En modo `client` se ignora |

La skill copia `template/` tal cual, no regenera el código de memoria.

## Decisiones de diseño

- **D1 y no KV.** KV ordena por clave y su consistencia es eventual; un top exigiría leerlo todo y ordenar en memoria.
- **En modo `quiz`, la puntuación se calcula en el servidor y las soluciones no salen de ahí.** Es lo único que distingue ese modo del otro.
- **En modo `client`, la puntuación entrante se valida aunque no se pueda verificar.** No impide trampas, pero evita que un envío de mil millones de puntos deje el ranking inservible para todos.
- **Los nombres se escapan siempre al pintarlos.**

## Requisitos

Node.js y una cuenta de Cloudflare (gratuita, sin tarjeta). Puedes montar y probar todo en local sin cuenta; solo hace falta para publicar.

## Límite conocido

Sin login, el nombre es la identidad: dos personas que escriban "Ana" comparten fila. Es una decisión deliberada, simplicidad frente a registro de usuarios, pero conviene saberlo antes de lanzar.

## Tests

```bash
cd template && node test.mjs
```

Cubren la lógica pura del kit y también la coherencia de tu propia configuración.
