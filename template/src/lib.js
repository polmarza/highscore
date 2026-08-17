// Ranking Kit · logica pura (sin dependencias de Cloudflare)
// Se importa desde el Worker y desde los tests.

import { CONFIG, BLOCKED_WORDS } from "./config.js";

// Normaliza un nombre para usarlo como identidad: minusculas, sin acentos,
// espacios colapsados. "José  Pérez" y "jose perez" son la misma persona.
export function normalizeName(name) {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

export function validateName(name) {
  if (typeof name !== "string") return "El nombre es obligatorio.";
  const clean = name.trim();
  if (clean.length < 2) return "El nombre es demasiado corto.";
  if (clean.length > CONFIG.maxNameLength)
    return `El nombre no puede superar los ${CONFIG.maxNameLength} caracteres.`;
  if (!/^[\p{L}\p{N} '._-]+$/u.test(clean))
    return "El nombre contiene caracteres no permitidos.";
  const key = normalizeName(clean);
  const compact = key.replace(/[\s._-]/g, "");
  if (BLOCKED_WORDS.some((w) => compact.includes(w)))
    return "Ese nombre no esta permitido.";
  return null;
}

// Valida la puntuacion que llega del cliente en modo "client".
//
// Esto NO impide hacer trampas: si el navegador calcula la puntuacion, el
// navegador puede mentir, y eso es inherente al modo. Lo que si evita es que
// una puntuacion absurda o malformada entre en la base y reviente el ranking
// para todos: negativos, decimales, texto, NaN, Infinity o un millon de puntos.
// Devuelve un mensaje de error, o null si la puntuacion es aceptable.
export function validateScore(score, maxScore) {
  if (typeof score !== "number" || !Number.isFinite(score))
    return "La puntuacion debe ser un numero.";
  if (!Number.isInteger(score)) return "La puntuacion debe ser un numero entero.";
  if (score < 0) return "La puntuacion no puede ser negativa.";
  if (score > maxScore)
    return `La puntuacion no puede superar los ${maxScore} puntos.`;
  return null;
}
