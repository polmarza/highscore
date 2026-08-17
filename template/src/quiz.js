// Ranking Kit · cuestionario (OPCIONAL)
//
// Este archivo solo importa si pusiste `mode: "quiz"` en config.js.
// Con el modo "client" (el de por defecto) puedes ignorarlo entero: tu web
// calcula la puntuacion y aqui no hay nada que tocar.
//
// Para que sirve: si el kit corrige, las respuestas correctas viven en el
// servidor y nunca llegan al navegador, asi que nadie puede inflar su marca.

export const QUIZ = {
  // Tipos soportados:
  //   "single"   -> una sola respuesta correcta (correct: indice dentro de options)
  //   "multiple" -> varias correctas (correct: array de indices; hay que acertarlas todas)
  //   "text"     -> respuesta escrita (accept: formulaciones validas, se normalizan)
  //
  // IMPORTANTE: `correct` es un INDICE dentro de `options`, no un texto. El
  // navegador envia un numero. Por eso lo mas seguro es pintar el formulario
  // leyendo GET /api/quiz, que devuelve estos enunciados y opciones (nunca las
  // soluciones): asi el orden que ve el participante y el que usa el servidor
  // para corregir son el mismo array y no pueden desincronizarse.
  questions: [
    {
      id: "q1",
      type: "single",
      points: 10,
      prompt: "¿En qué capítulo aparece por primera vez el faro?",
      options: ["Capítulo uno", "Capítulo dos", "Capítulo tres", "Capítulo cuatro"],
      correct: 2,
    },
    {
      id: "q2",
      type: "multiple",
      points: 15,
      prompt: "¿Qué dos objetos guarda la protagonista? (hay que acertar los dos)",
      options: ["La brújula", "El reloj", "La carta", "La llave"],
      correct: [0, 3],
    },
    {
      id: "q3",
      type: "text",
      points: 20,
      prompt: "¿Cómo se llama el barco?",
      hint: "No importan mayúsculas ni acentos.",
      accept: ["la sombra", "sombra"],
    },
  ],
};

// Puntuacion maxima del cuestionario, calculada a partir de las preguntas.
export const QUIZ_MAX_SCORE = QUIZ.questions.reduce((sum, q) => sum + q.points, 0);

// Normaliza una respuesta de texto libre para compararla con las aceptadas.
export function normalizeAnswer(text) {
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Calcula la puntuacion en servidor a partir de las respuestas recibidas.
// El cliente nunca envia puntos: cualquier campo `score` que mande se ignora.
export function computeScore(answers) {
  let score = 0;
  const detail = [];

  for (const q of QUIZ.questions) {
    const given = answers[q.id];
    let correct = false;

    if (given === undefined || given === null) {
      correct = false;
    } else if (q.type === "single") {
      correct = Number(given) === q.correct;
    } else if (q.type === "multiple") {
      const arr = Array.isArray(given) ? given.map(Number) : [];
      const expected = [...q.correct].sort((a, b) => a - b);
      const received = [...new Set(arr)].sort((a, b) => a - b);
      correct =
        received.length === expected.length &&
        received.every((v, i) => v === expected[i]);
    } else if (q.type === "text") {
      const norm = normalizeAnswer(given);
      correct = q.accept.some((a) => normalizeAnswer(a) === norm);
    }

    if (correct) score += q.points;
    detail.push({ id: q.id, correct, points: correct ? q.points : 0 });
  }

  return { score, detail };
}
