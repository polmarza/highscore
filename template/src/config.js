// Ranking Kit · configuracion
// Ajustes del ranking. Si tu web ya calcula la puntuacion, este es el unico
// archivo que necesitas mirar.

export const CONFIG = {
  // Titulo que muestra el widget
  title: "Ranking",

  // De donde sale la puntuacion:
  //
  //   "client" -> tu web la calcula y la envia. El kit es solo el ranking.
  //               Es el modo por defecto y sirve para cualquier cosa: un
  //               cuestionario que ya tienes hecho, un juego, un test...
  //               Contrapartida: cualquiera puede enviar la puntuacion que
  //               quiera desde la consola del navegador. Ver README.
  //
  //   "quiz"   -> el kit corrige. Guardas las preguntas en src/quiz.js, tu web
  //               envia las respuestas y el servidor calcula los puntos.
  //               Nadie puede inflar su marca. Usalo si hay premio de por medio.
  //
  mode: "client",

  // Puntuacion maxima posible. En modo "client" el servidor rechaza cualquier
  // envio fuera de [0, maxScore], asi que ajustalo a tu escala real.
  // En modo "quiz" se ignora: se calcula sumando los puntos de las preguntas.
  maxScore: 100,

  // Avatares disponibles: id -> emoji. UNICA fuente de verdad.
  // El cliente solo envia el id; cualquier otro valor se rechaza.
  // El widget y el selector reciben los emojis por la API, asi que anadir uno
  // aqui basta: no hay que tocar ningun otro archivo.
  // El avatar es opcional en cada envio: quien no lo mande sale con un
  // generico. Si no quieres avatares en absoluto, deja esto vacio: {}.
  avatars: {
    fox: "🦊",
    owl: "🦉",
    bear: "🐻",
    cat: "🐱",
    wolf: "🐺",
    deer: "🦌",
    hare: "🐰",
    lynx: "🐈",
  },

  // Longitud maxima del nombre
  maxNameLength: 20,

  // Cuantas entradas devuelve el ranking por defecto (maximo 100)
  defaultLimit: 20,
};

// Ids de avatar validos. Se usa para validar lo que llega del cliente sin
// exponerse a claves heredadas del prototipo ("constructor", "toString"...).
export const AVATAR_IDS = Object.keys(CONFIG.avatars);

// Palabras bloqueadas en el nombre. Ampliar segun necesidad e idioma.
export const BLOCKED_WORDS = [
  "admin", "root", "puta", "puto", "mierda", "gilipollas", "cabron",
  "fuck", "shit", "bitch", "nazi", "hitler",
];
