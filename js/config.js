/**
 * Configuración central del programa.
 * Todo lo "ajustable" por el equipo clínico vive aquí (tiempos, puntos, assets),
 * de modo que no haya números mágicos repartidos por las actividades.
 */
// `?assets=svg` en la URL fuerza los rostros SVG (útil para depurar y para las pruebas automáticas).
const forceSvg = typeof location !== 'undefined' && new URLSearchParams(location.search).get('assets') === 'svg';

export const CONFIG = Object.freeze({
  /**
   * false → todos los estímulos se dibujan como rostros SVG semirrealistas.
   * true  → se usan las fotos de /assets con la convención `<tipo>_<NN>.jpg` (p. ej. `ira_03.jpg`)
   *         para los tipos listados en `photos.kinds`; el resto cae al SVG (ver faces.js).
   *         Ver assets/README.md.
   */
  useRealAssets: !forceSvg,
  assetsDir: 'assets',

  /**
   * Qué hay realmente en /assets. Al añadir `neutro` y `sorpresa` (y las demás series), basta con
   * ampliar `kinds`: las actividades que mezclan neutro + emoción pasan a usar fotos solas.
   * `ratio` = proporción de las fotos (ancho / alto); se aplica a todos los marcos de rostro.
   */
  photos: Object.freeze({
    version: 3, // súbela al cambiar fotos: evita que el navegador muestre las antiguas
    actors: 5,
    kinds: Object.freeze(['neutro', 'alegria', 'tristeza', 'ira', 'miedo', 'sorpresa', 'asco']),
    ratio: '5 / 6',
  }),

  timing: Object.freeze({
    /** Actividad 2: reproducción ralentizada (0,25×). Un gesto de 175 ms reales dura 700 ms. */
    slowed: Object.freeze({
      durationMs: 9000,
      eventMinStartMs: 3000,
      eventMaxStartMs: 6200,
      eventMs: 700,
      graceMs: 350, // margen razonable de tiempo de reacción tras desaparecer el gesto
    }),

    /** Actividades 3 y 4: fundido de entrada/salida y esperas (la intensidad y el tiempo visible son adaptativos). */
    subtle: Object.freeze({
      fadeMs: 350,
      delayMs: Object.freeze({ min: 1500, max: 3500 }),
    }),
    infiltrated: Object.freeze({
      fadeMs: 120,
      delayMs: Object.freeze({ min: 1200, max: 3200 }),
      gapMs: Object.freeze({ min: 1900, max: 3000 }), // separación entre el 1.º y el 2.º cambio
    }),

    /** Actividad 6: exposición del estímulo y tiempo de respuesta. */
    flashcardExposureMs: 500,
    flashcardAnswerMs: 3000,

    /** Actividad 7: duración de la escena antes de la pausa y momento de la expresión (0-1). */
    sceneDurationMs: 4000,
    sceneExpressionAt: 0.55,

    /** Actividad 12 (escape room). */
    escape: Object.freeze({
      sequenceShowMs: 1100, // cada rostro de la secuencia
      sequenceGapMs: 350, // pausa neutra entre rostros
      flashHoldMs: 800, // microexpresión mezclada de la sala final
      flashFadeMs: 80,
    }),
  }),

  /**
   * Dificultad adaptativa (escalera 2 abajo / 1 arriba; ver js/adaptive.js). Cada actividad tiene
   * `levels` niveles entre un extremo fácil y otro difícil: intensidad de la expresión
   * (0 = neutro, 1 = completa) y milisegundos que permanece visible (sin contar el fundido).
   * `startLevel` es el nivel inicial (0 = el más fácil).
   */
  adaptive: Object.freeze({
    // Act. 3: cambios sutiles y prolongados.
    a3: Object.freeze({
      rounds: 8,
      levels: 8,
      startLevel: 2,
      easy: Object.freeze({ intensity: 0.7, holdMs: 900 }),
      hard: Object.freeze({ intensity: 0.2, holdMs: 450 }),
    }),
    // Act. 4: dos cambios más intensos y largos que en la A3, que también se afinan.
    a4: Object.freeze({
      rounds: 5,
      levels: 8,
      startLevel: 2,
      easy: Object.freeze({ intensity: 0.95, holdMs: 800 }),
      hard: Object.freeze({ intensity: 0.4, holdMs: 250 }),
    }),
  }),

  points: Object.freeze({
    /** Actividad 8: la autoevaluación honesta también puntúa para no premiar solo "acertar". */
    selfEvalCorrect: 2,
    selfEvalDeviated: 1,
  }),

  /** Actividad 8: mínimo de caracteres para poder pulsar "Evaluar". */
  minDubbingChars: 20,
});
