// Ranking Kit · Cloudflare Worker
// API de ranking sin registro de usuarios. Sin dependencias, sin build.

import { CONFIG, AVATAR_IDS } from "./config.js";
import { QUIZ, QUIZ_MAX_SCORE, computeScore } from "./quiz.js";
import WIDGET_JS from "./widget.txt";
import { normalizeName, validateName, validateScore } from "./lib.js";

// En modo "quiz" la maxima la manda el cuestionario; en modo "client", config.
const QUIZ_MODE = CONFIG.mode === "quiz";
const MAX_SCORE = QUIZ_MODE ? QUIZ_MAX_SCORE : CONFIG.maxScore;

// ---------------------------------------------------------------- utilidades

const json = (data, status = 200, extraHeaders = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "access-control-allow-origin": "*",
      ...extraHeaders,
    },
  });

const error = (message, status = 400) => json({ error: message }, status);

// Verifica el token de Turnstile. Si no hay clave configurada, se omite.
async function verifyTurnstile(token, secret, ip) {
  if (!secret) return true;
  if (!token) return false;
  const body = new FormData();
  body.append("secret", secret);
  body.append("response", token);
  if (ip) body.append("remoteip", ip);
  const res = await fetch(
    "https://challenges.cloudflare.com/turnstile/v0/siteverify",
    { method: "POST", body }
  );
  const data = await res.json();
  return data.success === true;
}

// Rate limit sencillo por IP usando KV. Si no hay KV vinculado, se omite.
async function rateLimit(env, ip, limit = 5, windowSeconds = 60) {
  if (!env.RATE_LIMIT || !ip) return true;
  const key = `rl:${ip}`;
  const current = parseInt((await env.RATE_LIMIT.get(key)) || "0", 10);
  if (current >= limit) return false;
  await env.RATE_LIMIT.put(key, String(current + 1), {
    expirationTtl: windowSeconds,
  });
  return true;
}

// ---------------------------------------------------------------- endpoints

async function handleSubmit(request, env) {
  const ip = request.headers.get("cf-connecting-ip");

  if (!(await rateLimit(env, ip)))
    return error("Demasiados intentos. Espera un minuto.", 429);

  let payload;
  try {
    payload = await request.json();
  } catch {
    return error("Cuerpo de la peticion invalido.");
  }

  const { name, avatar, answers, turnstileToken } = payload || {};

  if (!(await verifyTurnstile(turnstileToken, env.TURNSTILE_SECRET, ip)))
    return error("Verificacion antibot fallida.", 403);

  const nameError = validateName(name);
  if (nameError) return error(nameError);

  // El avatar es opcional: si no lo envias, la fila se guarda sin el y el
  // widget pinta un generico. Si lo envias, tiene que ser uno de los de config.
  const hasAvatar = avatar !== undefined && avatar !== null && avatar !== "";
  if (hasAvatar && !AVATAR_IDS.includes(avatar))
    return error("Avatar no valido.");

  // De donde sale la puntuacion depende del modo.
  let score;
  let detail = null;

  if (QUIZ_MODE) {
    // El servidor corrige. Cualquier `score` que llegue en el cuerpo se ignora.
    if (!answers || typeof answers !== "object")
      return error("Faltan las respuestas.");
    ({ score, detail } = computeScore(answers));
  } else {
    // La puntuacion viene de la web del usuario. No se puede verificar, pero
    // si acotar: sin esto, un envio de 10^9 puntos dejaria el ranking inservible.
    score = payload.score;
    const scoreError = validateScore(score, MAX_SCORE);
    if (scoreError) return error(scoreError);
  }

  const nameKey = normalizeName(name);
  const now = Date.now();

  // Marca anterior, leida ANTES del upsert: es la unica forma de saber si este
  // intento ha mejorado algo. Despues del upsert ya no se distingue "he
  // mejorado" de "he repetido exactamente mi misma puntuacion".
  const before = await env.DB.prepare(
    `SELECT score FROM scores WHERE name_key = ?1`
  )
    .bind(nameKey)
    .first();
  const previousBest = before ? before.score : null;

  // Upsert condicionado: solo pisa la fila si la nueva puntuacion es mayor.
  // Los intentos se cuentan siempre.
  await env.DB.prepare(
    `INSERT INTO scores (name_key, name, avatar, score, max_score, attempts, created_at, updated_at)
     VALUES (?1, ?2, ?3, ?4, ?5, 1, ?6, ?6)
     ON CONFLICT(name_key) DO UPDATE SET
       attempts   = scores.attempts + 1,
       name       = CASE WHEN excluded.score > scores.score THEN excluded.name ELSE scores.name END,
       avatar     = CASE WHEN excluded.score > scores.score THEN excluded.avatar ELSE scores.avatar END,
       max_score  = CASE WHEN excluded.score > scores.score THEN excluded.max_score ELSE scores.max_score END,
       updated_at = CASE WHEN excluded.score > scores.score THEN excluded.updated_at ELSE scores.updated_at END,
       score      = CASE WHEN excluded.score > scores.score THEN excluded.score ELSE scores.score END`
  )
    .bind(nameKey, name.trim(), hasAvatar ? avatar : null, score, MAX_SCORE, now)
    .run();

  // Estado final de la fila y posicion en el ranking.
  const row = await env.DB.prepare(
    `SELECT name, avatar, score, attempts FROM scores WHERE name_key = ?1`
  )
    .bind(nameKey)
    .first();

  const rank = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS position FROM scores
     WHERE score > ?1 OR (score = ?1 AND updated_at < (SELECT updated_at FROM scores WHERE name_key = ?2))`
  )
    .bind(row.score, nameKey)
    .first();

  const total = await env.DB.prepare(
    `SELECT COUNT(*) AS n FROM scores`
  ).first();

  return json({
    score,
    maxScore: MAX_SCORE,
    bestScore: row.score,
    // true si este intento ha cambiado la fila: primer envio, o puntuacion
    // estrictamente mayor que la marca anterior. Repetir la misma marca es false.
    improved: previousBest === null || score > previousBest,
    firstAttempt: previousBest === null,
    attempts: row.attempts,
    rank: rank.position,
    totalPlayers: total.n,
    // Solo en modo "quiz": acierto y puntos pregunta a pregunta.
    ...(detail ? { detail } : {}),
  });
}

async function handleLeaderboard(request, env) {
  const url = new URL(request.url);
  const limit = Math.min(
    parseInt(url.searchParams.get("limit") || CONFIG.defaultLimit, 10) || CONFIG.defaultLimit,
    100
  );

  const { results } = await env.DB.prepare(
    `SELECT name, avatar, score, updated_at
     FROM scores
     ORDER BY score DESC, updated_at ASC
     LIMIT ?1`
  )
    .bind(limit)
    .all();

  const total = await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores`).first();

  return json(
    {
      title: CONFIG.title,
      maxScore: MAX_SCORE,
      totalPlayers: total.n,
      // El widget pinta los emojis a partir de este mapa, para que los avatares
      // esten definidos en un solo sitio (config.js).
      avatars: CONFIG.avatars,
      entries: results.map((r, i) => ({
        position: i + 1,
        name: r.name,
        avatar: r.avatar,
        score: r.score,
      })),
    },
    200,
    // Cache de edge: el ranking no necesita ser instantaneo al segundo.
    { "cache-control": "public, max-age=10" }
  );
}

async function handleRank(request, env, nameParam) {
  const nameKey = normalizeName(decodeURIComponent(nameParam));
  const row = await env.DB.prepare(
    `SELECT name, avatar, score, attempts, updated_at FROM scores WHERE name_key = ?1`
  )
    .bind(nameKey)
    .first();

  if (!row) return error("Ese nombre no esta en el ranking.", 404);

  const rank = await env.DB.prepare(
    `SELECT COUNT(*) + 1 AS position FROM scores
     WHERE score > ?1 OR (score = ?1 AND updated_at < ?2)`
  )
    .bind(row.score, row.updated_at)
    .first();

  const total = await env.DB.prepare(`SELECT COUNT(*) AS n FROM scores`).first();

  return json({
    name: row.name,
    avatar: row.avatar,
    score: row.score,
    attempts: row.attempts,
    rank: rank.position,
    totalPlayers: total.n,
    maxScore: MAX_SCORE,
  });
}

// Ajustes que el frontend puede necesitar: titulo, avatares y limites.
// Existe en los dos modos.
function handleConfig() {
  return json({
    title: CONFIG.title,
    mode: CONFIG.mode,
    avatars: CONFIG.avatars,
    maxNameLength: CONFIG.maxNameLength,
    maxScore: MAX_SCORE,
  });
}

// Solo en modo "quiz". Devuelve el cuestionario completo (enunciados y
// opciones) pero SIN las respuestas correctas: ni `correct` ni `accept` salen
// nunca del servidor. Pintar el formulario desde aqui es la unica forma de
// garantizar que el orden de las opciones coincide con los indices de `correct`.
function handleQuiz() {
  if (!QUIZ_MODE)
    return error(
      'Este ranking usa mode: "client": las preguntas las tiene tu web, no el servidor.',
      404
    );

  return json({
    title: CONFIG.title,
    avatars: CONFIG.avatars,
    maxNameLength: CONFIG.maxNameLength,
    maxScore: MAX_SCORE,
    questions: QUIZ.questions.map((q) => ({
      id: q.id,
      type: q.type,
      points: q.points,
      prompt: q.prompt,
      hint: q.hint,
      // Solo el texto de las opciones. El indice de cada una es su value.
      ...(q.options ? { options: q.options } : {}),
    })),
  });
}

// ---------------------------------------------------------------- router

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/$/, "") || "/";

    if (request.method === "OPTIONS") {
      return new Response(null, {
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "content-type",
          "access-control-max-age": "86400",
        },
      });
    }

    if (path === "/widget.js") {
      return new Response(WIDGET_JS, {
        headers: {
          "content-type": "application/javascript; charset=utf-8",
          "access-control-allow-origin": "*",
          "cache-control": "public, max-age=3600",
        },
      });
    }

    if (path === "/api/leaderboard" && request.method === "GET")
      return handleLeaderboard(request, env);

    if (path === "/api/config" && request.method === "GET") return handleConfig();

    if (path === "/api/quiz" && request.method === "GET") return handleQuiz();

    if (path === "/api/submit" && request.method === "POST")
      return handleSubmit(request, env);

    if (path.startsWith("/api/rank/") && request.method === "GET")
      return handleRank(request, env, path.slice("/api/rank/".length));

    if (path === "/")
      return json({ ok: true, service: "ranking-kit", mode: CONFIG.mode });

    return error("No encontrado.", 404);
  },
};
