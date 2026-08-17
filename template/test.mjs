// Ranking Kit · tests de la logica pura
// Ejecutar con: node test.mjs

import assert from "node:assert/strict";
import { normalizeName, validateName, validateScore } from "./src/lib.js";
import { CONFIG, AVATAR_IDS } from "./src/config.js";
import { QUIZ, QUIZ_MAX_SCORE, normalizeAnswer, computeScore } from "./src/quiz.js";

let pass = 0;
const t = (name, fn) => {
  try { fn(); console.log("  ok  " + name); pass++; }
  catch (e) { console.log("  FALLO  " + name + "\n        " + e.message); process.exitCode = 1; }
};

console.log("\nnormalizeName");
t("colapsa mayusculas, acentos y espacios", () => {
  assert.equal(normalizeName("  José   PÉREZ "), "jose perez");
  assert.equal(normalizeName("Alejandro"), normalizeName("alejandro"));
  assert.equal(normalizeName("María"), normalizeName("maria"));
});
t("nombres distintos no colisionan", () => {
  assert.notEqual(normalizeName("Ana"), normalizeName("Anna"));
});

console.log("\nvalidateName");
t("acepta nombres normales", () => {
  assert.equal(validateName("Alejandro"), null);
  assert.equal(validateName("M. Jose"), null);
  assert.equal(validateName("Ana-Lucia"), null);
});
t("rechaza corto, largo y vacio", () => {
  assert.ok(validateName("A"));
  assert.ok(validateName("x".repeat(50)));
  assert.ok(validateName(undefined));
});
t("rechaza inyeccion y caracteres raros", () => {
  assert.ok(validateName("<script>alert(1)</script>"));
  assert.ok(validateName("bob; DROP TABLE scores"));
});
t("filtra palabras bloqueadas incluso disfrazadas", () => {
  assert.ok(validateName("admin"));
  assert.ok(validateName("a.d.m.i.n"));
  assert.ok(validateName("ADMIN"));
});

// La puntuacion que llega del cliente en modo "client" no se puede verificar,
// pero si acotar: esto evita que un envio malformado reviente el ranking.
console.log("\nvalidateScore");
t("acepta enteros dentro del rango", () => {
  assert.equal(validateScore(0, 100), null);
  assert.equal(validateScore(45, 100), null);
  assert.equal(validateScore(100, 100), null);
});
t("rechaza fuera de rango", () => {
  assert.ok(validateScore(-1, 100));
  assert.ok(validateScore(101, 100));
  assert.ok(validateScore(1e9, 100));
});
t("rechaza lo que no es un entero", () => {
  assert.ok(validateScore(12.5, 100));
  assert.ok(validateScore("50", 100));
  assert.ok(validateScore(NaN, 100));
  assert.ok(validateScore(Infinity, 100));
  assert.ok(validateScore(null, 100));
  assert.ok(validateScore(undefined, 100));
  assert.ok(validateScore({}, 100));
});

console.log("\nconfig");
t("el modo es uno de los dos soportados", () => {
  assert.ok(["client", "quiz"].includes(CONFIG.mode),
    `mode: "${CONFIG.mode}" no existe; usa "client" o "quiz"`);
});
t("maxScore es un entero positivo", () => {
  assert.ok(Number.isInteger(CONFIG.maxScore) && CONFIG.maxScore > 0,
    "CONFIG.maxScore debe ser un entero positivo");
});
t("los avatares, si los hay, tienen id usable y emoji", () => {
  for (const id of AVATAR_IDS) {
    assert.ok(/^[a-z0-9_-]+$/.test(id), `el id de avatar "${id}" es raro`);
    assert.ok(CONFIG.avatars[id], `el avatar "${id}" no tiene emoji`);
  }
});

// ------------------------------------------------------------------
// A partir de aqui, solo el modo "quiz". Si tu web ya calcula la
// puntuacion (mode: "client"), estas pruebas no te afectan.
// ------------------------------------------------------------------

console.log("\nnormalizeAnswer (modo quiz)");
t("limpia signos y espacios", () => {
  assert.equal(normalizeAnswer("  ¡La Sombra!  "), "la sombra");
});

console.log("\ncomputeScore (modo quiz)");
t("todo correcto da la puntuacion maxima", () => {
  const { score } = computeScore({ q1: 2, q2: [0, 3], q3: "La Sombra" });
  assert.equal(score, QUIZ_MAX_SCORE);
});
t("respuesta de texto tolera acentos, mayusculas y puntuacion", () => {
  assert.equal(computeScore({ q3: "la sombra" }).score, 20);
  assert.equal(computeScore({ q3: "  LA  SOMBRA!! " }).score, 20);
  assert.equal(computeScore({ q3: "Sombra" }).score, 20);
});
t("multiple exige acertar todas, sin parciales", () => {
  assert.equal(computeScore({ q2: [0, 3] }).score, 15);
  assert.equal(computeScore({ q2: [0] }).score, 0);
  assert.equal(computeScore({ q2: [0, 3, 1] }).score, 0);
});
t("multiple ignora duplicados y orden", () => {
  assert.equal(computeScore({ q2: [3, 0, 0] }).score, 15);
});
t("sin respuestas da cero", () => {
  assert.equal(computeScore({}).score, 0);
});
t("no se puede inyectar puntuacion desde el cliente", () => {
  const { score } = computeScore({ q1: 2, score: 9999, points: 9999 });
  assert.equal(score, 10);
});
t("valores basura no rompen ni puntuan", () => {
  assert.equal(computeScore({ q1: "abc", q2: "no-array", q3: null }).score, 0);
  assert.equal(computeScore({ q1: {}, q2: {} }).score, 0);
});
t("el detalle cuadra con la puntuacion", () => {
  const { score, detail } = computeScore({ q1: 2, q3: "sombra" });
  assert.equal(detail.reduce((s, d) => s + d.points, 0), score);
  assert.equal(detail.length, QUIZ.questions.length);
});

// Revisan TU cuestionario, no el codigo del kit: detectan el fallo silencioso
// mas probable, que los indices de `correct` no apunten a las opciones que el
// participante ve en pantalla.
console.log("\nquiz.js (tu cuestionario)");
t("los ids de pregunta no se repiten", () => {
  const ids = QUIZ.questions.map((q) => q.id);
  assert.equal(new Set(ids).size, ids.length, "hay ids de pregunta duplicados");
});
t("cada pregunta tiene enunciado y puntos positivos", () => {
  for (const q of QUIZ.questions) {
    assert.ok(q.prompt, `la pregunta ${q.id} no tiene prompt`);
    assert.ok(q.points > 0, `la pregunta ${q.id} no puntua`);
  }
});
t("single y multiple traen opciones y correct apunta dentro de ellas", () => {
  for (const q of QUIZ.questions) {
    if (q.type !== "single" && q.type !== "multiple") continue;
    assert.ok(
      Array.isArray(q.options) && q.options.length >= 2,
      `la pregunta ${q.id} necesita al menos dos options`
    );
    assert.equal(
      Array.isArray(q.correct),
      q.type === "multiple",
      `correct de ${q.id} debe ser ${q.type === "multiple" ? "un array de indices" : "un solo indice"}`
    );
    const indices = q.type === "single" ? [q.correct] : q.correct;
    assert.ok(indices.length > 0, `correct de ${q.id} esta vacio`);
    for (const i of indices) {
      assert.ok(
        Number.isInteger(i) && i >= 0 && i < q.options.length,
        `correct de ${q.id} apunta a la opcion ${i}, que no existe`
      );
    }
  }
});
t("las preguntas de texto traen respuestas aceptadas", () => {
  for (const q of QUIZ.questions) {
    if (q.type !== "text") continue;
    assert.ok(
      Array.isArray(q.accept) && q.accept.length > 0,
      `la pregunta ${q.id} no tiene respuestas aceptadas`
    );
  }
});

console.log("\n" + pass + " pruebas superadas · modo actual: " + CONFIG.mode + "\n");
