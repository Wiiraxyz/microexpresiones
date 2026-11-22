/**
 * Componentes reutilizables entre actividades:
 *  - createVideoSim: reproductor de vídeo simulado (sustituible por <video> real)
 *  - createFaceGrid: rejilla de rostros con capa "base" y capa "cambio" (Actividades 3 y 4)
 *  - createCountdownBar: barra de progreso regresiva (Actividad 6)
 *  - createDialog: modal neumorfista sobre <dialog> nativo (Actividad 4)
 */
import { EMOTIONS, EMOTION_KEYS } from './data.js';
import { stimulus } from './faces.js';
import { button, formatTime, h } from './ui.js';

/**
 * Reproductor simulado. Para usar vídeo real: sustituir `.video-sim__screen` por un
 * <video src="assets/<asset>"> y leer `currentTime` en lugar del bucle rAF de `run`.
 * @param {string} asset nombre del archivo real que lo sustituirá (se anota en data-asset)
 */
export function createVideoSim({ asset, badge = '' } = {}) {
  const face = h('div', { class: 'video-sim__face' });
  const status = h('span', { class: 'video-sim__status' }, 'Listo');
  const time = h('span', { class: 'video-sim__time' }, formatTime(0));
  const fill = h('div', { class: 'neu-progress__fill' });
  const el = h(
    'figure',
    { class: 'video-sim', 'data-asset': asset, 'aria-label': 'Reproductor de vídeo simulado' },
    h('div', { class: 'video-sim__screen' }, face, badge && h('span', { class: 'video-sim__badge' }, badge), status),
    h('div', { class: 'video-sim__bar' }, h('div', { class: 'neu-progress' }, fill), time),
  );

  let shownKey = null;
  const sim = {
    el,
    /** `photo`: true/false fuerza foto/SVG (series coherentes); undefined = foto si existe. */
    showFace(kind, actor, photo) {
      const key = `${kind}:${actor}:${photo}`;
      if (key === shownKey) return;
      shownKey = key;
      face.innerHTML = stimulus(kind, actor, { photo });
    },
    setStatus: (text) => (status.textContent = text),
    setProgress(ratio, totalMs) {
      fill.style.width = `${ratio * 100}%`;
      time.textContent = `${formatTime(ratio * totalMs)} / ${formatTime(totalMs)}`;
    },
    /**
     * Reproduce una línea de tiempo con requestAnimationFrame.
     * @returns {{stop: () => void, elapsed: () => number}}
     */
    run(durationMs, { onFrame, onEnd } = {}) {
      const t0 = performance.now();
      let raf = 0;
      const elapsed = () => performance.now() - t0;
      const tick = () => {
        const t = elapsed();
        if (t >= durationMs) {
          sim.setProgress(1, durationMs);
          onFrame?.(durationMs);
          onEnd?.();
          return;
        }
        sim.setProgress(t / durationMs, durationMs);
        onFrame?.(t);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return { stop: () => cancelAnimationFrame(raf), elapsed };
    },
  };
  return sim;
}

/**
 * Rejilla de rostros. Cada tarjeta tiene dos capas (neutra / cambio): el "cambio" se activa
 * añadiendo la clase `is-flashing`, sin recrear el DOM, y aparece con un fundido CSS
 * (`fadeMs`) para que la transición sea suave y el tiempo de exposición sea exacto.
 *
 * @param {object} opts
 * @param {number} opts.fadeMs     duración del fundido de entrada/salida del cambio
 * @param {number} opts.intensity  0..1. Con SVG se dibuja la expresión parcial; con fotos se
 *                                 mezcla la foto de la emoción sobre la neutra con esa opacidad.
 * @param {boolean} opts.photo     true = toda la rejilla (neutra y cambio) con fotos; false = todo SVG.
 *                                 Mezclar fotos y SVG en una misma rejilla delataría el cambio.
 * Los rostros usan etiquetas genéricas para no desvelar la emoción a lectores de pantalla.
 */
export function createFaceGrid(actors, { columnsClass = 'grid-cols-3', fadeMs = 0, intensity = 1, photo = false } = {}) {
  let locked = true;
  let selectHandler = () => {};

  const cards = actors.map((actor, index) =>
    h(
      'button',
      {
        type: 'button',
        class: 'face-card neu-btn',
        'aria-label': `Rostro ${index + 1}`,
        onClick: () => !locked && selectHandler(index),
      },
      h('span', { class: 'face-layer layer-base', html: stimulus('neutro', actor, { photo }) }),
      h('span', { class: 'face-layer layer-alt', html: stimulus('neutro', actor, { photo }) }),
      h('span', { class: 'face-caption' }),
    ),
  );
  const altMax = photo ? intensity : 1; // con SVG la intensidad ya está dibujada; con fotos se mezcla por opacidad
  const el = h(
    'div',
    {
      class: `face-grid grid gap-3 sm:gap-4 ${columnsClass}`,
      style: `--fade-ms:${fadeMs}ms;--alt-max:${altMax}`,
    },
    ...cards,
  );

  return {
    el,
    onSelect: (fn) => (selectHandler = fn),
    setLocked(value) {
      locked = value;
      el.classList.toggle('is-locked', value);
    },
    /** Prepara la capa "cambio" de una tarjeta con la emoción indicada (a la intensidad de la rejilla). */
    setChange(index, kind) {
      cards[index].querySelector('.layer-alt').innerHTML = stimulus(kind, actors[index], { intensity, photo });
    },
    flash: (index, on) => cards[index].classList.toggle('is-flashing', on),
    /** Muestra permanentemente la emoción de una tarjeta con su etiqueta. */
    reveal(index, kind) {
      cards[index].classList.add('is-flashing', 'is-revealed');
      cards[index].querySelector('.face-caption').textContent = EMOTIONS[kind].label;
    },
    mark: (index, tone) => cards[index].classList.add(tone === 'ok' ? 'is-correct' : 'is-wrong'),
  };
}

/**
 * Selector de emociones con chips «hundibles» (aria-pressed).
 * `picks` = cuántas se pueden marcar a la vez; al superarlo se descarta la más antigua.
 */
export function createEmotionChips({ picks = 1, keys = EMOTION_KEYS, label = 'Emociones', onChange = () => {} } = {}) {
  let selected = [];
  const chips = keys.map((key) =>
    h('button', { type: 'button', class: 'neu-btn chip', 'aria-pressed': 'false', dataset: { key }, onClick: () => toggle(key) }, EMOTIONS[key].label),
  );
  const el = h('div', { class: 'chip-row', role: 'group', 'aria-label': label }, ...chips);

  function paint() {
    chips.forEach((chip) => chip.setAttribute('aria-pressed', String(selected.includes(chip.dataset.key))));
  }
  function toggle(key) {
    selected = selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key].slice(-picks);
    paint();
    onChange([...selected]);
  }

  return {
    el,
    values: () => [...selected],
    reset() {
      selected = [];
      paint();
      onChange([]);
    },
    setDisabled: (value) => chips.forEach((chip) => (chip.disabled = value)),
  };
}

/** Barra regresiva basada en transición CSS. `start` devuelve la función que la congela. */
export function createCountdownBar() {
  const fill = h('div', { class: 'neu-progress__fill neu-progress__fill--timer' });
  const el = h('div', { class: 'neu-progress', 'aria-hidden': 'true' }, fill);
  return {
    el,
    start(ms) {
      fill.style.transition = 'none';
      fill.style.width = '100%';
      void fill.offsetWidth; // fuerza reflow para reiniciar la transición
      fill.style.transition = `width ${ms}ms linear`;
      fill.style.width = '0%';
    },
    freeze() {
      fill.style.width = getComputedStyle(fill).width;
      fill.style.transition = 'none';
    },
  };
}

/**
 * Modal neumorfista sobre <dialog>. Se cierra solo con Confirmar (Esc bloqueado
 * para que la respuesta no pueda eludirse).
 */
export function createDialog({ title, description, body, confirmLabel = 'Confirmar', onConfirm }) {
  const confirmBtn = button(confirmLabel, {
    variant: 'primary',
    onClick: () => {
      onConfirm();
      close();
    },
  });
  const dialog = h(
    'dialog',
    { class: 'neu-dialog', 'aria-labelledby': 'dialog-title' },
    h('h4', { id: 'dialog-title', class: 'dialog__title' }, title),
    description && h('p', { class: 'dialog__text' }, description),
    body,
    h('div', { class: 'activity-actions' }, confirmBtn),
  );
  dialog.addEventListener('cancel', (e) => e.preventDefault());
  dialog.addEventListener('close', () => dialog.remove());

  function close() {
    if (dialog.open) dialog.close();
  }
  document.body.append(dialog);
  dialog.showModal();
  return { el: dialog, close, setConfirmEnabled: (v) => (confirmBtn.disabled = !v) };
}
