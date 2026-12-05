/**
 * Actividad 12 · Escape room de emociones (Semana 4).
 * Seis salas; cada cerradura se abre resolviendo un enigma que combina emociones:
 *   1 La fusión          → un rostro mezcla dos emociones (cejas/ojos de una, boca de otra).
 *   2 El intruso         → entre seis rostros, uno expresa una emoción distinta.
 *   3 La secuencia       → memorizar el orden en que aparecen cuatro emociones.
 *   4 El cifrado         → cada emoción vale un dígito: leer tres rostros y teclear el código.
 *   5 La historia        → una situación activa dos emociones a la vez.
 *   6 La cámara oculta   → una microexpresión mezclada: ¿qué expresaba la parte superior y la boca?
 *
 * Puntúa abrir la cerradura a la primera y sin pista (como la Actividad 1). Se puede reintentar sin
 * límite; la pista revela información y descuenta el punto.
 *
 * Assets reales (cuando existan): los mismos rostros <emocion>_NN.jpg y neutro_NN.jpg. Las mezclas
 * de la sala 1 y 6 solo existen en SVG (componen regiones de emociones distintas); con fotos, esas
 * dos salas necesitarían imágenes compuestas específicas.
 */
import { createShell } from '../shell.js';
import { createEmotionChips } from '../components.js';
import { CONFIG } from '../config.js';
import { BLEND_STORIES, EMOTION_KEYS, UPPER_FACE_EMOTIONS, emotionLabel } from '../data.js';
import { ACTORS, blendSvg, compositeActor, emotionPool, pickActors, stimulus, usePhotos } from '../faces.js';
import { button, h, randInt, sample, shuffle } from '../ui.js';

export const id = 'a12';
const T = CONFIG.timing.escape;

const LOCK_CLOSED =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
const LOCK_OPEN =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.6-1.7"/></svg>';

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const face = (html) => h('div', { class: 'escape__face', html });

/* ======================= Salas =======================
 * Cada sala devuelve:
 *   title, brief, body (nodo), explanation (texto al abrir),
 *   check()  → true | false | null (null = prueba sin completar),
 *   hint()   → texto de la pista (puede ejecutar una acción, p. ej. repetir la secuencia),
 *   onWrong? → limpieza tras un fallo, done? → bloquear controles al abrir.
 */

function roomBlend(_shell, actor) {
  const upper = sample(UPPER_FACE_EMOTIONS, 1)[0];
  const lower = sample(EMOTION_KEYS.filter((k) => k !== upper), 1)[0];
  const picker = createEmotionChips({ picks: 2, label: 'Emociones mezcladas' });
  return {
    title: 'La fusión',
    brief:
      'Este rostro mezcla dos emociones: la parte superior (cejas y ojos) expresa una y la boca, otra. ' +
      'Identifica ambas para abrir la primera cerradura.',
    body: h('div', { class: 'escape__body' }, face(blendSvg({ upper, lower }, { actor })), h('p', { class: 'escape__ask' }, 'Marca las dos emociones.'), picker.el),
    explanation: `La parte superior expresaba ${emotionLabel(upper)} y la boca, ${emotionLabel(lower)}.`,
    check: () => {
      const v = picker.values();
      return v.length < 2 ? null : sameSet(v, [upper, lower]);
    },
    hint: () => `Mira primero cejas y ojos: esa mitad del rostro expresa ${emotionLabel(upper)}.`,
    done: () => picker.setDisabled(true),
  };
}

function roomOdd() {
  const [main, odd] = sample(emotionPool(), 2); // con fotos, solo emociones que tienen foto
  const actors = pickActors(6);
  const oddIndex = randInt(0, 5);
  let selected = null;
  const cards = actors.map((actor, i) =>
    h(
      'button',
      { type: 'button', class: 'face-card neu-btn', 'aria-label': `Rostro ${i + 1}`, 'aria-pressed': 'false', onClick: () => pick(i) },
      h('span', { class: 'face-layer', html: stimulus(i === oddIndex ? odd : main, actor) }),
    ),
  );
  function pick(i) {
    selected = i;
    cards.forEach((c, n) => c.setAttribute('aria-pressed', String(n === i)));
  }
  return {
    title: 'El intruso',
    brief: 'Cinco de estos rostros expresan la misma emoción; uno expresa otra distinta. Señala al intruso.',
    // width explícito: el contenedor centra por contenido y las caras son capas absolutas (ancho natural 0).
    body: h('div', { class: 'escape__body' }, h('div', { class: 'face-grid grid gap-3 grid-cols-3', style: 'width:min(100%,30rem)' }, ...cards)),
    explanation: `El intruso expresaba ${emotionLabel(odd)}; los demás, ${emotionLabel(main)}.`,
    check: () => (selected === null ? null : selected === oddIndex),
    hint: () => `Cinco de los seis rostros expresan ${emotionLabel(main)}.`,
    onWrong: () => {
      selected = null;
      cards.forEach((c) => c.setAttribute('aria-pressed', 'false'));
    },
    done: () => {
      cards.forEach((c) => (c.disabled = true));
      cards[oddIndex].classList.add('is-correct');
    },
  };
}

function roomSequence(shell, actor) {
  const sequence = sample(EMOTION_KEYS, 4);
  const photo = usePhotos(['neutro', ...sequence]); // la cara alterna neutra/emoción: toda foto o todo SVG
  const stage = face(stimulus('neutro', actor, { photo }));
  const answer = [];
  let played = false;
  let playing = false;

  let markHint = () => {}; // lo enlaza la actividad: repetir la secuencia cuenta como pista
  const slots = sequence.map(() => h('li', { class: 'seq-slot' }, '–'));
  const paint = () => slots.forEach((slot, i) => (slot.textContent = answer[i] ? emotionLabel(answer[i]) : '–'));
  const startBtn = button('Iniciar secuencia', {
    variant: 'primary',
    onClick: () => {
      if (played) markHint();
      play();
    },
  });
  const keys = EMOTION_KEYS.map((key) =>
    button(emotionLabel(key), {
      variant: 'chip',
      onClick: () => {
        if (!played || playing || answer.length >= sequence.length) return;
        answer.push(key);
        paint();
      },
    }),
  );
  const clear = button('Borrar', { variant: 'chip', onClick: () => { answer.length = 0; paint(); } });

  function play() {
    if (playing) return;
    playing = true;
    startBtn.disabled = true;
    const step = T.sequenceShowMs + T.sequenceGapMs;
    sequence.forEach((kind, i) => {
      shell.after(i * step, () => (stage.innerHTML = stimulus(kind, actor, { photo })));
      shell.after(i * step + T.sequenceShowMs, () => (stage.innerHTML = stimulus('neutro', actor, { photo })));
    });
    shell.after(sequence.length * step, () => {
      playing = false;
      played = true;
      startBtn.disabled = false;
      startBtn.textContent = 'Ver de nuevo (cuenta como pista)';
    });
  }

  return {
    title: 'La secuencia',
    brief: 'Aparecerán cuatro emociones, una tras otra. Memoriza el orden y reprodúcelo pulsando las emociones en el mismo orden.',
    body: h(
      'div',
      { class: 'escape__body' },
      stage,
      startBtn,
      h('ol', { class: 'seq-slots', 'aria-label': 'Tu secuencia' }, ...slots),
      h('div', { class: 'chip-row', role: 'group', 'aria-label': 'Emociones' }, ...keys, clear),
    ),
    bindHintCounter: (fn) => (markHint = fn),
    explanation: `La secuencia era: ${sequence.map(emotionLabel).join(' → ')}.`,
    check: () => (!played || answer.length < sequence.length ? null : answer.every((k, i) => k === sequence[i])),
    hint: () => {
      if (!playing) play();
      return 'Secuencia reproducida de nuevo.';
    },
    incomplete: 'Inicia la secuencia y completa los cuatro huecos.',
    onWrong: () => {
      answer.length = 0;
      paint();
    },
    done: () => [...keys, clear, startBtn].forEach((b) => (b.disabled = true)),
  };
}

function roomCipher() {
  const digits = sample([1, 2, 3, 4, 5, 6, 7, 8, 9], EMOTION_KEYS.length);
  const value = Object.fromEntries(EMOTION_KEYS.map((k, i) => [k, digits[i]]));
  const targets = sample(emotionPool(), 3); // con fotos, solo emociones que tienen foto
  const actors = sample(ACTORS, 3);
  const answer = targets.map((k) => value[k]).join('');

  const input = h('input', {
    id: 'a12-code',
    class: 'neu-field code-input',
    inputmode: 'numeric',
    maxlength: 3,
    pattern: '[0-9]*',
    autocomplete: 'off',
    'aria-label': 'Código de tres dígitos',
    placeholder: '···',
  });
  input.addEventListener('input', () => (input.value = input.value.replace(/\D/g, '').slice(0, 3)));

  return {
    title: 'El cifrado',
    brief: 'Cada emoción esconde un dígito. Identifica la emoción de los tres rostros, en orden, y teclea el código de la cerradura.',
    body: h(
      'div',
      { class: 'escape__body' },
      h(
        'dl',
        { class: 'legend neu-inset' },
        ...EMOTION_KEYS.flatMap((k) => [h('dt', {}, emotionLabel(k)), h('dd', {}, String(value[k]))]),
      ),
      h('div', { class: 'cipher-faces' }, ...targets.map((kind, i) => face(stimulus(kind, actors[i], { label: `Rostro ${i + 1}` })))),
      h('label', { class: 'field__label', for: 'a12-code' }, 'Código'),
      input,
    ),
    explanation: `El código era ${answer}: ${targets.map((k) => `${emotionLabel(k)} = ${value[k]}`).join(', ')}.`,
    check: () => (input.value.length < 3 ? null : input.value === answer),
    hint: () => `El primer dígito del código es ${answer[0]}.`,
    incomplete: 'El código tiene tres dígitos.',
    done: () => (input.disabled = true),
  };
}

function roomStory() {
  const story = sample(BLEND_STORIES, 1)[0];
  const picker = createEmotionChips({ picks: 2, label: 'Emociones de la situación' });
  return {
    title: 'La historia',
    brief: 'En la vida real las emociones rara vez llegan solas. Lee la situación y señala las dos emociones que probablemente conviven en esa persona.',
    body: h('div', { class: 'escape__body' }, h('blockquote', { class: 'story neu-inset' }, story.text), picker.el),
    explanation: `Las emociones probables eran ${story.emotions.map(emotionLabel).join(' y ')}. Es una inferencia, no una certeza.`,
    check: () => {
      const v = picker.values();
      return v.length < 2 ? null : sameSet(v, story.emotions);
    },
    hint: () => `Una de las emociones es ${emotionLabel(shuffle(story.emotions)[0])}.`,
    done: () => picker.setDisabled(true),
  };
}

function roomCamera(shell, actor) {
  const upper = sample(UPPER_FACE_EMOTIONS, 1)[0];
  const lower = sample(EMOTION_KEYS.filter((k) => k !== upper), 1)[0];
  const upperPicker = createEmotionChips({ picks: 1, label: 'Emoción de la parte superior' });
  const lowerPicker = createEmotionChips({ picks: 1, label: 'Emoción de la boca' });
  let shown = false;
  let showing = false;
  let markHint = () => {}; // lo enlaza la actividad: repetir la microexpresión cuenta como pista

  // Misma técnica de dos capas que la rejilla de las Actividades 3 y 4: neutro fijo + cambio con fundido.
  const stage = h(
    'div',
    { class: 'face-card neu-raised escape__flash', style: `--fade-ms:${T.flashFadeMs}ms;--alt-max:1` },
    h('span', { class: 'face-layer layer-base', html: stimulus('neutro', compositeActor(actor)) }), // misma identidad que la mezcla
    h('span', { class: 'face-layer layer-alt', html: blendSvg({ upper, lower }, { actor, intensity: 0.9 }) }),
  );
  const startBtn = button('Mostrar microexpresión', {
    variant: 'primary',
    onClick: () => {
      if (shown) markHint();
      flash();
    },
  });

  function flash() {
    if (showing) return;
    showing = true;
    startBtn.disabled = true;
    shell.after(500, () => {
      stage.classList.add('is-flashing');
      shell.after(T.flashFadeMs + T.flashHoldMs, () => {
        stage.classList.remove('is-flashing');
        shell.after(T.flashFadeMs, () => {
          showing = false;
          shown = true;
          startBtn.disabled = false;
          startBtn.textContent = 'Ver de nuevo (cuenta como pista)';
        });
      });
    });
  }

  return {
    title: 'La cámara oculta',
    brief: 'Una microexpresión mezclada cruzará el rostro durante menos de un segundo. ¿Qué emoción mostraban las cejas y los ojos y cuál la boca?',
    body: h(
      'div',
      { class: 'escape__body' },
      stage,
      startBtn,
      h('p', { class: 'escape__ask' }, 'Cejas y ojos'),
      upperPicker.el,
      h('p', { class: 'escape__ask' }, 'Boca'),
      lowerPicker.el,
    ),
    explanation: `Cejas y ojos expresaban ${emotionLabel(upper)} y la boca, ${emotionLabel(lower)}.`,
    check: () => {
      const [u] = upperPicker.values();
      const [l] = lowerPicker.values();
      return !shown || !u || !l ? null : u === upper && l === lower;
    },
    incomplete: 'Muestra la microexpresión y marca una emoción para cada zona.',
    hint: () => {
      flash();
      return 'Microexpresión reproducida de nuevo.';
    },
    bindHintCounter: (fn) => (markHint = fn),
    done: () => {
      [upperPicker, lowerPicker].forEach((p) => p.setDisabled(true));
      startBtn.disabled = true;
    },
  };
}

const BUILDERS = [roomBlend, roomOdd, roomSequence, roomCipher, roomStory, roomCamera];

/* ======================= Actividad ======================= */

export function mount(root) {
  const shell = createShell(root, {
    id,
    rounds: BUILDERS.length,
    maxScore: BUILDERS.length,
    noun: 'Sala',
    instructions:
      'Seis salas, seis cerraduras. Cada puerta se abre resolviendo un enigma que <strong>combina emociones</strong>: fusiones en un mismo rostro, secuencias, códigos o situaciones. ' +
      'Puedes reintentar sin límite, pero solo puntúa abrir la cerradura <em>a la primera y sin pista</em>.',
  });

  let actors = [];

  shell.onRound((i) => {
    if (i === 0) actors = pickActors(BUILDERS.length);
    present(i, BUILDERS[i](shell, actors[i]) ?? {});
  });

  /** La fila de candados: abiertos las salas superadas, activo el de la sala actual. */
  function lockRow(index) {
    const items = BUILDERS.map((_, n) =>
      h('li', {
        class: `lock${n < index ? ' is-open' : ''}${n === index ? ' is-current' : ''}`,
        html: n < index ? LOCK_OPEN : LOCK_CLOSED,
        'aria-label': `Sala ${n + 1}: ${n < index ? 'abierta' : n === index ? 'actual' : 'cerrada'}`,
      }),
    );
    return { el: h('ol', { class: 'locks' }, ...items), open: () => { items[index].classList.add('is-open'); items[index].innerHTML = LOCK_OPEN; } };
  }

  function present(index, room) {
    let attempts = 0;
    let hintUsed = false;
    room.bindHintCounter?.(() => (hintUsed = true));
    const locks = lockRow(index);

    shell.stage.replaceChildren(
      h(
        'div',
        { class: 'escape' },
        h('div', { class: 'escape__head' }, h('p', { class: 'escape__room' }, `Sala ${index + 1} · ${room.title}`), locks.el),
        h('p', { class: 'escape__brief' }, room.brief),
        room.body,
      ),
    );
    shell.say('');
    shell.setActions([
      { label: 'Abrir cerradura', variant: 'primary', onClick: tryOpen },
      { label: 'Pista (−1 punto)', onClick: useHint },
    ]);

    function useHint() {
      hintUsed = true;
      shell.say(room.hint(), 'warn');
    }

    function tryOpen() {
      const result = room.check();
      if (result === null) {
        shell.say(room.incomplete ?? 'Completa la prueba antes de intentar abrir la cerradura.', 'warn');
        return;
      }
      attempts += 1;
      if (!result) {
        shell.say('La cerradura no cede. Revisa lo que has observado e inténtalo de nuevo.', 'err');
        room.onWrong?.();
        return;
      }
      const scored = attempts === 1 && !hintUsed;
      if (scored) shell.award();
      shell.settle();
      room.done?.();
      locks.open();
      shell.say(
        `Cerradura abierta. ${room.explanation} ${scored ? '+1 punto.' : 'Sin punto: hubo reintento o pista.'}`,
        'ok',
      );
      shell.setActions([shell.nextAction()]);
    }
  }

  shell.start();
  return shell;
}
