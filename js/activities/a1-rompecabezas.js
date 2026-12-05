/**
 * Actividad 1 · Rompecabezas facial (Semana 1).
 * El usuario arrastra cejas, ojos y boca sobre una cara neutra para construir cada
 * una de las 6 emociones básicas. Se puntúa el acierto a la primera, sin pista.
 *
 * Soltar una pieza en CUALQUIER punto de la cara la coloca en su propia región (cada pieza solo
 * puede ir a una). Las zonas punteadas son una guía visual: antes se exigía acertar la zona exacta
 * y, al no coincidir con las cejas dibujadas, las cejas se rechazaban y nada puntuaba.
 *
 * Con fotos, la cara es la neutra de una persona y cada pieza es un recorte de sus fotos de emoción
 * (composedPhoto, js/faces.js). Sin fotos, se usan piezas SVG.
 */
import { createShell } from '../shell.js';
import { enableDragDrop } from '../dragdrop.js';
import { EMOTIONS, EMOTION_KEYS, PIECES, REGION_LABELS } from '../data.js';
import { CONFIG } from '../config.js';
import { FACE_SPECS, REGIONS, REGION_BOX, VIEWBOX, PHOTO_BOX, composedPhoto, faceSvg, featurePreview, photoPreview } from '../faces.js';
import { h, shuffle } from '../ui.js';

export const id = 'a1';
const PHOTOS = CONFIG.useRealAssets; // con fotos, la cara y las piezas son recortes reales
const ACTOR = PHOTOS ? 2 : 4;
const preview = PHOTOS ? photoPreview : featurePreview;

/** Posición de una zona guía en % del lienzo, derivada del mismo viewBox que dibuja el rostro. */
function zoneStyle(region) {
  if (PHOTOS) {
    const { cx, cy, rx, ry } = PHOTO_BOX[region];
    const top = region === 'mouth' ? cy - 8 : cy - ry * 0.75;
    const height = region === 'mouth' ? 20 : ry * 1.5;
    return `left:${cx - rx}%;top:${top}%;width:${rx * 2}%;height:${height}%`;
  }
  const { x, y, w, h: height } = REGION_BOX[region];
  const pct = (v, total) => `${((v / total) * 100).toFixed(2)}%`;
  return `left:${pct(x, VIEWBOX.w)};top:${pct(y, VIEWBOX.h)};width:${pct(w, VIEWBOX.w)};height:${pct(height, VIEWBOX.h)}`;
}

export function mount(root) {
  const shell = createShell(root, {
    id,
    rounds: EMOTION_KEYS.length,
    maxScore: EMOTION_KEYS.length,
    noun: 'Emoción',
    instructions:
      'Arrastra las piezas (cejas, ojos y boca) hasta la cara para formar la emoción indicada y pulsa <strong>Comprobar</strong>. ' +
      'También puedes pulsar una pieza para colocarla. Elige una pieza en <em>cada</em> región: si una región no se mueve en esa emoción, escoge la pieza «neutra». ' +
      'Cuenta como acierto la emoción resuelta <em>a la primera y sin pista</em>.',
  });

  let order = shuffle(EMOTION_KEYS);
  let face; // selección actual por región
  let attempts;
  let hintUsed;
  let faceHost;
  let zones;
  let layout;

  shell.onRound((i) => {
    if (i === 0) order = shuffle(EMOTION_KEYS);
    renderRound(order[i]);
  });

  function renderRound(target) {
    face = { ...FACE_SPECS.neutro };
    attempts = 0;
    hintUsed = false;

    faceHost = h('div', { class: 'face-stage__face' });
    zones = Object.fromEntries(
      REGIONS.map((region) => [
        region,
        h('div', {
          class: `drop-zone drop-zone--${region}`,
          style: zoneStyle(region),
          'aria-label': `Zona de ${REGION_LABELS[region].toLowerCase()}`,
        }),
      ]),
    );
    // El marco es el único destino de soltado; las zonas hijas son solo guía visual.
    const frame = h('div', { class: 'face-stage__frame' }, faceHost, ...Object.values(zones));
    const stage = h('div', { class: 'face-stage neu-inset' }, frame);

    const palette = h(
      'div',
      { class: 'palette' },
      ...REGIONS.map((region) =>
        h(
          'fieldset',
          { class: 'palette__group' },
          h('legend', {}, REGION_LABELS[region]),
          h(
            'div',
            { class: 'palette__pieces' },
            ...PIECES[region].map(([variant, label]) =>
              h(
                'button',
                { type: 'button', class: 'piece neu-btn', dataset: { region, variant }, 'aria-label': `${REGION_LABELS[region]}: ${label}`, 'aria-pressed': 'false' },
                h('span', { class: 'piece__img', html: preview(region, variant, ACTOR) }),
                h('span', { class: 'piece__label' }, label),
              ),
            ),
          ),
        ),
      ),
    );

    const prompt = h(
      'div',
      { class: 'prompt' },
      h('p', { class: 'prompt__kicker' }, 'Construye la expresión de'),
      h('p', { class: 'prompt__target' }, EMOTIONS[target].label),
      h('p', { class: 'prompt__hint', id: 'a1-hint', hidden: true }),
    );

    layout = h('div', { class: 'a1-layout' }, stage, h('div', { class: 'a1-side' }, prompt, palette));
    shell.stage.replaceChildren(layout);

    enableDragDrop(layout, {
      itemSelector: '.piece',
      zoneSelector: '.face-stage__frame',
      onDragStart: (piece) => (layout.dataset.dragRegion = piece.dataset.region),
      onDragEnd: () => delete layout.dataset.dragRegion,
      onDrop: (piece, zone) => {
        if (zone === false) return; // soltada fuera de la cara: no hace nada
        place(piece.dataset.region, piece.dataset.variant); // zone === null → toque / teclado
      },
    });

    draw();
    shell.say('Forma la expresión y pulsa «Comprobar».');
    shell.setActions([
      { label: 'Comprobar', variant: 'primary', onClick: () => check(target) },
      { label: 'Restablecer cara', onClick: reset },
      { label: 'Ver pista', onClick: () => showHint(target) },
    ]);
  }

  /** Repinta la cara y el estado "hundido" de las piezas colocadas. */
  function draw() {
    const label = 'Rostro en construcción';
    faceHost.innerHTML = PHOTOS ? composedPhoto(face, ACTOR, { label }) : faceSvg(face, { actor: ACTOR, label });
    shell.stage.querySelectorAll('.piece').forEach((piece) => {
      const { region, variant } = piece.dataset;
      piece.setAttribute('aria-pressed', String(face[region] === variant));
    });
    Object.values(zones).forEach((z) => z.classList.remove('is-wrong'));
  }

  function place(region, variant) {
    // Pulsar de nuevo la pieza colocada la retira (vuelve a neutra).
    face[region] = face[region] === variant ? FACE_SPECS.neutro[region] : variant;
    draw();
  }

  function reset() {
    face = { ...FACE_SPECS.neutro };
    draw();
  }

  function showHint(target) {
    hintUsed = true;
    const hint = shell.stage.querySelector('#a1-hint');
    hint.hidden = false;
    hint.textContent = EMOTIONS[target].cue;
  }

  function check(target) {
    attempts += 1;
    const solution = FACE_SPECS[target];
    const wrong = REGIONS.filter((r) => face[r] !== solution[r]);

    if (wrong.length === 0) {
      const scored = attempts === 1 && !hintUsed;
      if (scored) shell.award();
      shell.settle();
      shell.say(
        scored
          ? `Correcto: ${EMOTIONS[target].label}. Acierto a la primera.`
          : `Correcto: ${EMOTIONS[target].label}. No puntúa porque hubo reintento o pista, pero ya la tienes.`,
        'ok',
      );
      shell.setActions([shell.nextAction()]);
      return;
    }

    wrong.forEach((r) => zones[r].classList.add('is-wrong'));
    const names = wrong.map((r) => REGION_LABELS[r].toLowerCase()).join(', ');
    shell.say(`${REGIONS.length - wrong.length} de ${REGIONS.length} rasgos correctos. Revisa: ${names}.`, 'err');
  }

  shell.start();
  return shell;
}
