/**
 * Actividad 3 · Tenemos un infiltrado (Semana 2).
 * Rejilla de 6 rostros neutros. Uno de ellos cambia hacia una expresión SUTIL, con una transición
 * suave (fundido) y durante más tiempo que antes. Después el usuario debe hacer clic en la cara
 * que cambió.
 *
 * DIFICULTAD ADAPTATIVA (js/adaptive.js, CONFIG.adaptive.a3): escalera 2-abajo/1-arriba. Dos
 * aciertos seguidos reducen la intensidad y el tiempo visible; un fallo los aumenta. El nivel
 * se conserva entre repeticiones mientras no se recargue la página.
 *
 * Assets reales (cuando existan): neutro_01…neutro_12.jpg y <emocion>_01…_12.jpg
 *   (alegria, tristeza, ira, miedo, sorpresa, asco). El nº de actor une neutro y emoción.
 *   Con fotos, la sutileza se logra mezclando la foto de la emoción sobre la neutra con
 *   opacidad = intensidad (ver createFaceGrid).
 */
import { createShell } from '../shell.js';
import { createFaceGrid } from '../components.js';
import { buildLevels, createStaircase, describeLevel } from '../adaptive.js';
import { CONFIG } from '../config.js';
import { EMOTION_KEYS, emotionLabel } from '../data.js';
import { ACTORS, usePhotos } from '../faces.js';
import { h, randInt, sample, shuffle } from '../ui.js';

export const id = 'a3';
const FACES = 6;
const A = CONFIG.adaptive.a3;
const LEVELS = buildLevels(A);
const { fadeMs: FADE_MS, delayMs: DELAY } = CONFIG.timing.subtle;

let carryLevel = A.startLevel; // el nivel se conserva entre repeticiones (solo en memoria)

export function mount(root) {
  const shell = createShell(root, {
    id,
    rounds: A.rounds,
    maxScore: A.rounds,
    instructions:
      'Observa la rejilla de rostros neutros. Uno de ellos <strong>cambiará de forma sutil y gradual</strong>: la expresión aparece y se desvanece con suavidad. ' +
      'La dificultad se <strong>adapta a ti</strong>: si aciertas dos veces seguidas el cambio se hace más tenue y breve; si fallas, más visible. ' +
      'Cuando vuelva la calma, haz clic en la cara que cambió.',
  });

  let emotions = [];
  let stair;

  shell.setSummaryNote(() => {
    const s = stair?.summary();
    return s
      ? `Nivel adaptativo más difícil que superaste: ${s.hardestLevel + 1} de ${LEVELS.length}. Cambio más tenue que detectaste: intensidad ${Math.round(s.minIntensity * 100)} %.`
      : 'No llegaste a detectar ningún cambio: la próxima vez empezarás en un nivel más fácil.';
  });

  shell.onRound((i) => {
    if (i === 0) {
      emotions = shuffle(EMOTION_KEYS).slice(0, A.rounds);
      stair = createStaircase({ levels: LEVELS, start: carryLevel });
    }
    renderReady(emotions[i % emotions.length], stair.current());
  });

  function renderReady(kind, level) {
    const target = randInt(0, FACES - 1);
    const grid = createFaceGrid(sample(ACTORS, FACES), {
      columnsClass: 'grid-cols-2 sm:grid-cols-3',
      fadeMs: FADE_MS,
      intensity: level.intensity,
      photo: usePhotos(['neutro', ...EMOTION_KEYS]), // sin foto neutra, toda la rejilla va en SVG
    });
    grid.setChange(target, kind);
    grid.setLocked(true);
    shell.stage.replaceChildren(h('p', { class: 'level-note' }, describeLevel(level, LEVELS.length)), grid.el);
    shell.say('Pulsa «Comenzar ronda» y mantén la vista en la rejilla.');
    shell.setActions([{ label: 'Comenzar ronda', variant: 'primary', onClick: () => run(grid, target, kind, level) }]);
  }

  function run(grid, target, kind, level) {
    shell.setActions();
    shell.say('Observa…');
    shell.after(randInt(DELAY.min, DELAY.max), () => {
      grid.flash(target, true); // fundido de entrada
      shell.after(FADE_MS + level.holdMs, () => {
        grid.flash(target, false); // fundido de salida
        shell.after(FADE_MS, () => {
          grid.setLocked(false);
          shell.say('¿Qué cara cambió? Haz clic en ella.');
        });
      });
    });

    grid.onSelect((picked) => {
      grid.setLocked(true);
      shell.settle();
      grid.reveal(target, kind);
      const correct = picked === target;
      const newLevel = stair.record(correct);
      carryLevel = newLevel;
      const levelNote = ` Siguiente nivel: ${newLevel + 1} de ${LEVELS.length}.`;
      if (correct) {
        grid.mark(target, 'ok');
        shell.award();
        shell.say(`¡Correcto! El cambio era ${emotionLabel(kind)}.${levelNote}`, 'ok');
      } else {
        grid.mark(picked, 'err');
        grid.mark(target, 'ok');
        shell.say(`No era esa. La cara que cambió está marcada: mostró ${emotionLabel(kind)}.${levelNote}`, 'err');
      }
      shell.setActions([shell.nextAction()]);
    });
  }

  shell.start();
  return shell;
}
