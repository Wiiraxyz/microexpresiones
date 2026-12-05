/**
 * Actividad 5 · ¿Me estás mintiendo? (Semana 3).
 * Dos tarjetas (A y B) de la misma persona expresando una emoción: en una la expresión es genuina
 * (participa toda la cara) y en la otra simulada (solo se mueve la boca). Cada ronda cambia la
 * persona Y el tipo de expresión (las 6 emociones básicas). La tarjeta elegida queda «hundida»
 * (estado inset) hasta confirmar.
 *
 * Con fotos: genuina = foto de la emoción; simulada = montaje de la cara neutra con solo la boca de
 * esa emoción (stimulus/composedPhoto en js/faces.js). Si algún día hay fotos reales simuladas,
 * habrá que cargarlas ahí. Nombres previstos: <emocion>-genuina_01…_12.jpg y <emocion>-falsa_01…_12.jpg
 *   (alegria, tristeza, ira, miedo, sorpresa, asco; el mismo nº de actor en ambas para comparar
 *   a la misma persona). Ejemplo: tristeza-genuina_05.jpg y tristeza-falsa_05.jpg.
 */
import { createShell } from '../shell.js';
import { AUTHENTICITY_ROUNDS, emotionLabel } from '../data.js';
import { COMPOSITE_ACTORS, stimulus } from '../faces.js';
import { h, shuffle } from '../ui.js';

export const id = 'a5';
const ROUNDS = AUTHENTICITY_ROUNDS.length;
const SIDES = ['A', 'B'];

export function mount(root) {
  const shell = createShell(root, {
    id,
    rounds: ROUNDS,
    maxScore: ROUNDS,
    noun: 'Par',
    instructions:
      'Cada par muestra a una persona expresando una misma emoción. En una tarjeta la expresión es <strong>genuina</strong> y en la otra está <strong>simulada</strong>. ' +
      'En cada par cambian la persona y la emoción. Selecciona la genuina y pulsa <strong>Confirmar</strong>.',
  });

  let plan = [];

  shell.onRound((i) => {
    if (i === 0) {
      // se repiten identidades si hay menos que rondas
      const actors = [...shuffle(COMPOSITE_ACTORS), ...shuffle(COMPOSITE_ACTORS)];
      plan = shuffle(AUTHENTICITY_ROUNDS).map((round, n) => ({ ...round, actor: actors[n] }));
    }
    renderRound(plan[i]);
  });

  function renderRound({ emotion, actor, why }) {
    const genuineSide = shuffle(SIDES)[0];
    let selected = null;

    const cards = SIDES.map((side) => {
      const kind = `${emotion}-${side === genuineSide ? 'genuina' : 'falsa'}`;
      return h(
        'button',
        { type: 'button', role: 'radio', 'aria-checked': 'false', class: 'smile-card neu-btn', dataset: { side } },
        h('span', { class: 'smile-card__img', html: stimulus(kind, actor, { label: `Tarjeta ${side}` }) }),
        h('span', { class: 'smile-card__label' }, `Tarjeta ${side}`),
      );
    });

    const choose = (card) => {
      selected = card.dataset.side;
      cards.forEach((c) => c.setAttribute('aria-checked', String(c === card)));
      confirm.disabled = false;
    };
    cards.forEach((card) => card.addEventListener('click', () => choose(card)));

    const [confirm] = shell.setActions([
      { label: 'Confirmar elección', variant: 'primary', disabled: true, onClick: () => resolve() },
    ]);

    shell.stage.replaceChildren(
      h('div', { class: 'smile-pair', role: 'radiogroup', 'aria-label': '¿Qué expresión es genuina?' }, ...cards),
    );
    shell.say('Elige la tarjeta con la expresión genuina.');

    function resolve() {
      shell.settle();
      cards.forEach((c) => {
        c.disabled = true;
        const isGenuine = c.dataset.side === genuineSide;
        if (isGenuine) c.classList.add('is-correct');
        else if (c.dataset.side === selected) c.classList.add('is-wrong');
      });
      const ok = selected === genuineSide;
      if (ok) shell.award();
      shell.say(
        `${ok ? 'Correcto' : 'Incorrecto'}: la expresión genuina de ${emotionLabel(emotion).toLowerCase()} era la tarjeta ${genuineSide}. ${why} ` +
          'Es un indicador orientativo, no una prueba concluyente de sinceridad.',
        ok ? 'ok' : 'err',
      );
      shell.setActions([shell.nextAction()]);
    }
  }

  shell.start();
  return shell;
}
