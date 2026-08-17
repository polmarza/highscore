-- Ranking Kit · esquema D1
-- Una fila por participante. El nombre normalizado es la identidad.

CREATE TABLE IF NOT EXISTS scores (
  name_key    TEXT PRIMARY KEY,        -- nombre normalizado (minusculas, sin acentos, sin espacios extra)
  name        TEXT NOT NULL,           -- nombre tal como lo escribio el usuario
  avatar      TEXT,                    -- id del avatar (opcional: NULL si no se envia)
  score       INTEGER NOT NULL,        -- puntuacion (solo se actualiza si la nueva es mayor)
  max_score   INTEGER NOT NULL,        -- puntuacion maxima posible en el momento del envio
  attempts    INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL,        -- epoch ms del primer envio
  updated_at  INTEGER NOT NULL         -- epoch ms del ultimo envio que mejoro la marca
);

-- Indice para el ranking. score DESC, y en empate gana quien lo logro antes.
CREATE INDEX IF NOT EXISTS idx_scores_ranking ON scores (score DESC, updated_at ASC);
