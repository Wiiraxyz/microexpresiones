/**
 * Actividad 4 · Tenemos un infiltrado 2.0 (Semana 2).
 * Rejilla de 12 rostros. Dos caras distintas cambian de expresión, cada una en un momento
 * distinto y durante bastante más tiempo que en la versión inicial (antes 200 ms). Al pulsar
 * «Pausar / Detectar» se abre un modal con dos <select> para identificar las dos emociones
 * infiltradas (1 punto por emoción correcta).
 *
 * DIFICULTAD ADAPTATIVA (js/adaptive.js, CONFIG.adaptive.a4): escalera 2-abajo/1-arriba. Una ronda
 * cuenta como acierto si se identifican las DOS emociones; dos aciertos seguidos reducen la
 * intensidad y el tiempo visible, y un fallo (una o ninguna) los aumenta.
 *
 * Assets reales (cuando existan): los mismos que la Actividad 3 (12 actores).
 */
import { createShell } from '../shell.js';
import { createDialog, createFaceGrid } from '../components.js';
import { buildLevels, createStaircase, describeLevel } from '../adaptive.js';
import { CONFIG } from '../config.js';
import { EMOTIONS, EMOTION_KEYS, emotionLabel } from '../data.js';
import { pickActors, usePhotos } from '../faces.js';
import { button, h, randInt, sample } from '../ui.js';

export const id = 'a4';
const INFILTRATED = 2;
const FACES = CONFIG.useRealAssets ? 10 : 12; // con pocas identidades fotografiadas, se repiten
const A = CONFIG.adaptive.a4;
const LEVELS = buildLevels(A);
const { fadeMs: FADE_MS, delayMs: DELAY, gapMs: GAP } = CONFIG.timing.infiltrated;

let carryLevel = A.startLevel; // el nivel se conserva entre repeticiones (solo en memoria)

export function mount(root) {
  const shell = createShell(root, {
    id,
    rounds: A.rounds,
    maxScore: A.rounds * INFILTRATED,
    instructions:
      'Entre doce rostros neutros se infiltrarán <strong>dos cambios de expresión</strong>, de dos emociones distintas y en momentos distintos. ' +
      'La dificultad se <strong>adapta a ti</strong>: si identificas las dos emociones dos veces seguidas los cambios serán más tenues y breves. ' +
      'Cuando creas haberlos visto, pulsa <strong>«Pausar / Detectar»</strong> e indica qué emociones fueron.',
  });

  let stair;

  shell.setSummaryNote(() => {
    const s = stair?.summary();
    return s
      ? `Nivel adaptativo más difícil que superaste: ${s.hardestLevel + 1} de ${LEVELS.length}. Cambios más tenues que identificaste: intensidad ${Math.round(s.minIntensity * 100)} %.`
      : 'No llegaste a identificar las dos emociones en ninguna ronda: la próxima vez empezarás en un nivel más fácil.';
  });

  shell.onRound((i) => {
    if (i === 0) stair = createStaircase({ levels: LEVELS, start: carryLevel });
    renderReady(stair.current());
  });

  function renderReady(level) {
    const grid = createFaceGrid(pickActors(FACES), {
      // 10 identidades (fotos) → 5 columnas; 12 (SVG) → 6
      columnsClass: `grid-cols-3 sm:grid-cols-4 ${FACES % 5 === 0 ? 'lg:grid-cols-5' : 'lg:grid-cols-6'}`,
      fadeMs: FADE_MS,
      intensity: level.intensity,
      photo: usePhotos(['neutro', ...EMOTION_KEYS]), // sin foto neutra, toda la rejilla va en SVG
    });
    grid.setLocked(true);
    const faces = sample([...Array(FACES).keys()], INFILTRATED);
    const kinds = sample(EMOTION_KEYS, INFILTRATED);
    faces.forEach((face, n) => grid.setChange(face, kinds[n]));

    const detect = button('Pausar / Detectar', { variant: 'xl primary', disabled: true });
    detect.classList.add('detect-btn');
    shell.stage.replaceChildren(h('p', { class: 'level-note' }, describeLevel(level, LEVELS.length)), grid.el, detect);
    shell.say('Pulsa «Iniciar observación» cuando estés listo.');
    shell.setActions([{ label: 'Iniciar observación', variant: 'primary', onClick: () => run(grid, detect, faces, kinds, level) }]);
  }

  function run(grid, detect, faces, kinds, level) {
    let sequenceDone = false;
    shell.setActions();
    shell.say('Observando… Pulsa «Pausar / Detectar» cuando hayas visto ambos cambios.');
    detect.disabled = false;
    detect.focus();

    const flashAt = (n, then) => {
      grid.flash(faces[n], true);
      shell.after(FADE_MS + level.holdMs, () => {
        grid.flash(faces[n], false);
        shell.after(FADE_MS, then);
      });
    };
    shell.after(randInt(DELAY.min, DELAY.max), () =>
      flashAt(0, () =>
        shell.after(randInt(GAP.min, GAP.max), () =>
          flashAt(1, () => {
            sequenceDone = true;
            shell.say('Secuencia finalizada. Pulsa «Pausar / Detectar» para responder.');
          }),
        ),
      ),
    );

    detect.onclick = () => {
      if (!sequenceDone) {
        shell.say('Aún no se han producido los dos cambios: sigue observando.', 'warn');
        return;
      }
      detect.disabled = true;
      askEmotions(grid, faces, kinds);
    };
  }

  /** Modal con dos <select>; al confirmar evalúa sin importar el orden. */
  function askEmotions(grid, faces, kinds) {
    const makeSelect = (n) =>
      h(
        'label',
        { class: 'dialog__field' },
        h('span', {}, `Emoción infiltrada ${n}`),
        h(
          'select',
          { class: 'neu-field' },
          h('option', { value: '' }, 'Selecciona…'),
          ...EMOTION_KEYS.map((key) => h('option', { value: key }, EMOTIONS[key].label)),
        ),
      );
    const fields = [makeSelect(1), makeSelect(2)];
    const selects = fields.map((f) => f.querySelector('select'));

    const dialog = createDialog({
      title: '¿Qué emociones se infiltraron?',
      description: 'Elige las dos emociones que viste, en cualquier orden.',
      body: h('div', { class: 'dialog__fields' }, ...fields),
      confirmLabel: 'Confirmar respuesta',
      onConfirm: () => evaluate(grid, faces, kinds, selects.map((s) => s.value)),
    });
    dialog.setConfirmEnabled(false);
    shell.track(dialog.close);
    selects.forEach((s) => s.addEventListener('change', () => dialog.setConfirmEnabled(selects.every((x) => x.value))));
    selects[0].focus();
  }

  function evaluate(grid, faces, kinds, chosen) {
    const remaining = [...kinds];
    let hits = 0;
    chosen.forEach((pick) => {
      const at = remaining.indexOf(pick);
      if (at >= 0) {
        hits += 1;
        remaining.splice(at, 1);
      }
    });
    if (hits) shell.award(hits);
    shell.settle();
    faces.forEach((face, n) => {
      grid.reveal(face, kinds[n]);
      grid.mark(face, 'ok');
    });
    const names = kinds.map(emotionLabel).join(' y ');
    // Acierto adaptativo = las dos emociones correctas.
    carryLevel = stair.record(hits === INFILTRATED);
    const levelNote = ` Siguiente nivel: ${carryLevel + 1} de ${LEVELS.length}.`;
    shell.say(
      hits === INFILTRATED
        ? `¡Perfecto! Las emociones eran ${names}.${levelNote}`
        : `${hits} de ${INFILTRATED} correctas. Las emociones infiltradas eran ${names}.${levelNote}`,
      hits === INFILTRATED ? 'ok' : 'err',
    );
    shell.setActions([shell.nextAction()]);
  }

  shell.start();
  return shell;
}
