/**
 * Dificultad adaptativa: escalera «2 abajo / 1 arriba» (la variante clásica de psicofísica).
 *   - `upAfter` aciertos seguidos  → sube un nivel (más difícil).
 *   - un fallo                     → baja un nivel (más fácil).
 * Así la tarea converge hacia el nivel en que la persona acierta aproximadamente el 70 % de las
 * veces: ni tan fácil que no entrene ni tan difícil que frustre.
 *
 * Cada nivel combina dos parámetros (intensidad de la expresión y tiempo que permanece visible),
 * interpolados linealmente entre un extremo «fácil» y otro «difícil» (ver CONFIG.adaptive).
 * Todo vive en memoria: no se guarda nada entre visitas.
 */
const lerp = (a, b, t) => a + (b - a) * t;

/** Genera `levels` niveles de dificultad creciente (índice 0 = el más fácil). */
export function buildLevels({ levels, easy, hard }) {
  return Array.from({ length: levels }, (_, i) => {
    const t = levels > 1 ? i / (levels - 1) : 0;
    return {
      intensity: +lerp(easy.intensity, hard.intensity, t).toFixed(3),
      holdMs: Math.round(lerp(easy.holdMs, hard.holdMs, t)),
    };
  });
}

/**
 * @param {{intensity:number, holdMs:number}[]} levels  niveles ordenados de fácil a difícil
 * @param {number} start    nivel inicial
 * @param {number} upAfter  aciertos consecutivos necesarios para subir
 */
export function createStaircase({ levels, start = 0, upAfter = 2 }) {
  const top = levels.length - 1;
  let level = Math.min(top, Math.max(0, start));
  let streak = 0;
  const trials = [];

  return {
    get level() {
      return level;
    },
    get size() {
      return levels.length;
    },
    /** Parámetros del nivel actual. */
    current: () => ({ level, ...levels[level] }),
    /** Registra el resultado de un ensayo y devuelve el nuevo nivel. */
    record(correct) {
      trials.push({ level, correct, ...levels[level] });
      if (correct) {
        streak += 1;
        if (streak >= upAfter) {
          streak = 0;
          level = Math.min(top, level + 1);
        }
      } else {
        streak = 0;
        level = Math.max(0, level - 1);
      }
      return level;
    },
    /** Resumen para mostrar al final: nivel más difícil superado e intensidad mínima detectada. */
    summary() {
      const hits = trials.filter((t) => t.correct);
      if (!hits.length) return null;
      const hardest = hits.reduce((a, b) => (b.level > a.level ? b : a));
      return {
        hardestLevel: hardest.level,
        minIntensity: Math.min(...hits.map((t) => t.intensity)),
        minHoldMs: Math.min(...hits.map((t) => t.holdMs)),
      };
    },
  };
}

/** Texto breve del nivel para la interfaz: «Nivel 3 de 8 · intensidad 56 % · 0,8 s». */
export function describeLevel({ level, intensity, holdMs }, total) {
  return `Nivel ${level + 1} de ${total} · intensidad ${Math.round(intensity * 100)} % · ${(holdMs / 1000).toFixed(1).replace('.', ',')} s visible`;
}
