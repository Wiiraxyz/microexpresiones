/**
 * Generador de rostros SVG semirrealistas (placeholders de alta fidelidad) y punto único `stimulus()`.
 *
 * Modelo paramétrico: cada región (cejas, ojos, boca) es un conjunto de números inspirados en las
 * unidades de acción del FACS (altura de la ceja interna/externa, cierre del párpado, comisura, apertura…).
 * Esto permite:
 *   - intensidad variable (0 = neutro … 1 = expresión completa) interpolando los parámetros → cambios sutiles;
 *   - mezclar regiones de emociones distintas (Actividad 1, escape room);
 *   - dibujar piezas sueltas (miniaturas de la Actividad 1).
 *
 * Importante: son ilustraciones digitales muy detalladas (cejas y pestañas pelo a pelo, iris con fibras,
 * textura de piel, modelado de luz), NO fotografías. Para estímulos fotorrealistas (fotos reales o
 * generadas con IA) hay que colocarlas en /assets y poner CONFIG.useRealAssets = true (ver
 * assets/README.md). Si falta alguna foto concreta, esa imagen se sustituye por el SVG automáticamente.
 * `stimulus()` es el único punto por el que las actividades piden una imagen.
 */
import { CONFIG } from './config.js';
import { EMOTION_KEYS } from './data.js';
import { pad, shuffle } from './ui.js';

export const REGIONS = ['brows', 'eyes', 'mouth'];
// Con fotos, las identidades son las de las fotos (10); con SVG hay 12.
export const ACTORS = Array.from({ length: CONFIG.useRealAssets ? CONFIG.photos.actors : 12 }, (_, i) => i + 1);

/** `n` identidades al azar; si hay menos de `n`, se repiten (sin repetir ninguna antes de usarlas todas). */
export const pickActors = (n) => {
  const out = [];
  while (out.length < n) out.push(...shuffle(ACTORS));
  return out.slice(0, n);
};

/* ---------- Disponibilidad de fotos ---------- */
/** ¿Hay fotos de este tipo (ira, 
eutro…)? */
export const hasPhoto = (kind) => CONFIG.useRealAssets && CONFIG.photos.kinds.includes(kind);
/** ¿Hay fotos de TODOS estos tipos? Una serie relacionada (neutro + emoción) debe ser toda foto o todo SVG. */
export const usePhotos = (kinds) => kinds.every(hasPhoto);
/** Emociones entre las que elegir: las que tienen foto (si hay al menos 3) o todas. */
export const emotionPool = () => {
  const withPhoto = EMOTION_KEYS.filter(hasPhoto);
  return withPhoto.length >= 3 ? withPhoto : EMOTION_KEYS;
};

/** Sistema de coordenadas del SVG (5:6). Las zonas de la Actividad 1 se derivan de aquí. */
export const VIEWBOX = Object.freeze({ w: 200, h: 240 });
export const REGION_BOX = Object.freeze({
  brows: { x: 34, y: 72, w: 132, h: 28 },
  eyes: { x: 38, y: 100, w: 124, h: 26 },
  mouth: { x: 52, y: 146, w: 96, h: 60 },
});

/* ---------- Especificaciones: qué variante de cada región forma cada tipo de estímulo ---------- */
const BASE_SPECS = {
  neutro: { brows: 'neutral', eyes: 'neutral', mouth: 'neutral' },
  alegria: { brows: 'neutral', eyes: 'squint', mouth: 'smile' },
  tristeza: { brows: 'sadInner', eyes: 'droop', mouth: 'frown' },
  ira: { brows: 'lowered', eyes: 'narrow', mouth: 'pressed' },
  miedo: { brows: 'fearRaised', eyes: 'wide', mouth: 'stretched' },
  sorpresa: { brows: 'raised', eyes: 'wide', mouth: 'open' },
  asco: { brows: 'lowered', eyes: 'narrow', mouth: 'snarl' },
};

/**
 * Actividad 5: expresión genuina (todas las regiones) frente a simulada (solo la boca, que es la
 * región más fácil de controlar voluntariamente; la parte superior del rostro «delata»).
 */
const AUTHENTICITY_SPECS = Object.fromEntries(
  EMOTION_KEYS.flatMap((e) => [
    [`${e}-genuina`, BASE_SPECS[e]],
    [`${e}-falsa`, { ...BASE_SPECS.neutro, mouth: BASE_SPECS[e].mouth }],
  ]),
);

export const FACE_SPECS = Object.freeze({ ...BASE_SPECS, ...AUTHENTICITY_SPECS });

/* ---------- Parámetros de cada variante (valores en unidades del viewBox) ---------- */
const NEUTRAL = {
  brows: { inner: 0, outer: 0, arch: 0, pull: 0, furrow: 0, lift: 0 },
  eyes: { lidO: 0, lidI: 0, lower: 0, feet: 0 },
  mouth: { corner: 0, width: 0, open: 0, upper: 0, press: 0, teeth: 0, round: 0, snarl: 0 },
};

const SHAPES = {
  brows: {
    neutral: {},
    raised: { inner: -13, outer: -13, arch: -6, lift: 1 }, // AU1+2
    lowered: { inner: 6, outer: -2, arch: 1.5, pull: 4, furrow: 1 }, // AU4
    sadInner: { inner: -8, outer: 4, arch: -3, furrow: 0.35, lift: 0.3 }, // AU1(+4)
    fearRaised: { inner: -11, outer: -7, arch: -3, pull: 5, furrow: 0.5, lift: 0.8 }, // AU1+2+4
  },
  eyes: {
    neutral: {},
    wide: { lidO: -4, lidI: -3.8, lower: -1 }, // AU5
    narrow: { lidO: 1.5, lidI: 3.8, lower: 2.2, feet: 0.1 }, // AU4+7
    droop: { lidO: 3.6, lidI: 0.8 }, // párpado superior caído
    squint: { lidO: 1.6, lidI: 1.8, lower: 3.4, feet: 1 }, // AU6
  },
  mouth: {
    neutral: {},
    smile: { corner: -5, width: 3, open: 5.5, upper: -0.5, teeth: 0.85 }, // AU12
    frown: { corner: 5.5, width: -1.5, upper: 0.5, press: 0.1 }, // AU15
    pressed: { corner: 1, width: -1, press: 1 }, // AU23/24
    stretched: { corner: 0.5, width: 5, open: 8, teeth: 0.8, press: 0.1 }, // AU20
    open: { width: -9, open: 20, upper: -1.5, teeth: 0.35, round: 1 }, // AU26
    snarl: { corner: 3, open: 5, upper: -5, teeth: 0.9, snarl: 1 }, // AU9/10
  },
};

const lerp = (a, b, t) => a + (b - a) * t;
const f = (x) => Math.round(x * 100) / 100;
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Interpola de forma neutra → variante con intensidad t (0..1). */
function paramsFor(region, key, t) {
  const target = SHAPES[region][key] ?? {};
  return Object.fromEntries(
    Object.entries(NEUTRAL[region]).map(([name, base]) => [name, lerp(base, target[name] ?? base, t)]),
  );
}

/* ---------- Color ---------- */
/** Admite #rgb y #rrggbb (los atajos de 3 dígitos daban NaN → color inválido → negro). */
const rgb = (c) => {
  const full = c.length === 4 ? `#${[...c.slice(1)].map((d) => d + d).join('')}` : c;
  return [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16));
};
const toHex = (a) => `#${a.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, '0')).join('')}`;
const mix = (a, b, t) => {
  const [A, B] = [rgb(a), rgb(b)];
  return toHex(A.map((v, i) => v + (B[i] - v) * t));
};

/* ---------- Identidades ---------- */
// style: crop | side | curly | long · beard: 0 | 0.28 (barba incipiente) | 0.6 (barba)
const LOOKS = [
  { skin: '#efcdb0', hair: '#3a2a1e', style: 'side', eye: '#5b7b8d', beard: 0, jaw: 1 },
  { skin: '#c58f66', hair: '#1b1612', style: 'crop', eye: '#4a3326', beard: 0.6, jaw: 1.05 },
  { skin: '#8d5a3b', hair: '#14100d', style: 'curly', eye: '#2e2019', beard: 0, jaw: 0.97 },
  { skin: '#f3dac2', hair: '#7a5230', style: 'long', eye: '#55805c', beard: 0, jaw: 0.94 },
  { skin: '#d4a07a', hair: '#2a1e17', style: 'side', eye: '#3b2a20', beard: 0.28, jaw: 1.03 },
  { skin: '#a8714a', hair: '#15110e', style: 'long', eye: '#33241b', beard: 0, jaw: 0.96 },
  { skin: '#e8c3a2', hair: '#9a6b3c', style: 'crop', eye: '#5f86a6', beard: 0.28, jaw: 1.02 },
  { skin: '#6f4429', hair: '#0f0c0a', style: 'crop', eye: '#2a1c14', beard: 0.6, jaw: 1.06 },
  { skin: '#f1d2b8', hair: '#4b3322', style: 'curly', eye: '#6a7f56', beard: 0, jaw: 0.95 },
  { skin: '#cf9d74', hair: '#1e1713', style: 'side', eye: '#43301f', beard: 0, jaw: 1 },
  { skin: '#b27c55', hair: '#2c1f16', style: 'long', eye: '#3a281c', beard: 0, jaw: 0.95 },
  { skin: '#e3bf9d', hair: '#5a3d27', style: 'curly', eye: '#4f6f86', beard: 0.28, jaw: 1.02 },
];
const SHIRTS = ['#3a3a3a', '#555555', '#2b2b2b', '#4a4a4a', '#333333', '#5e5e5e'];

function lookFor(actor) {
  const base = LOOKS[(actor - 1) % LOOKS.length];
  return {
    ...base,
    actor,
    light: mix(base.skin, '#ffffff', 0.22),
    shade: mix(base.skin, '#3a1f14', 0.28),
    deep: mix(base.skin, '#3a1f14', 0.5),
    lip: mix(base.skin, '#9c3f4b', 0.55),
    lipDark: mix(base.skin, '#5a1f2a', 0.7),
    hairLight: mix(base.hair, '#ffffff', 0.3),
    hairDark: mix(base.hair, '#000000', 0.4),
    irisDark: mix(base.eye, '#000000', 0.5),
    irisLight: mix(base.eye, '#ffffff', 0.4),
    shirt: SHIRTS[(actor - 1) % SHIRTS.length],
  };
}

let uid = 0; // ids únicos de gradientes/clips: hay muchos SVG a la vez en la página

/** Pseudoaleatorio determinista (la textura del pelo no cambia entre renders del mismo actor). */
function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = '#2a1f1b';

/* ---------- Recursos compartidos del documento ---------- */

/** Textura de ruido (poros / grano) generada una sola vez en un <canvas>. */
function noiseTile() {
  try {
    const size = 96;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(size, size);
    const r = rng(7);
    for (let i = 0; i < size * size; i++) {
      const v = 128 + (r() - 0.5) * 120;
      img.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(img, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Se ejecuta una vez: inyecta el patrón de ruido compartido por todos los rostros y un listener que,
 * si una foto real no existe en /assets, la sustituye por el rostro SVG equivalente.
 */
function ensureShared() {
  if (typeof document === 'undefined' || document.getElementById('face-shared')) return;
  const host = document.createElement('div');
  host.id = 'face-shared';
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden';
  const url = noiseTile();
  host.innerHTML =
    `<svg width="0" height="0" xmlns="http://www.w3.org/2000/svg"><defs><pattern id="face-noise" width="48" height="48" patternUnits="userSpaceOnUse">` +
    (url ? `<image href="${url}" width="48" height="48" preserveAspectRatio="none"/>` : '') +
    `</pattern></defs></svg>`;
  document.body.prepend(host);

  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains('face-img')) return;
      const holder = document.createElement('span');
      holder.innerHTML = faceSvg(FACE_SPECS[img.dataset.kind], { actor: Number(img.dataset.actor), intensity: Number(img.dataset.intensity) });
      img.replaceWith(holder.firstElementChild);
    },
    true, // 'error' no burbujea: se escucha en fase de captura
  );
}

/* ---------- Definiciones (gradientes y filtros) ---------- */
function defs(id, L) {
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  return (
    `<defs>` +
    `<linearGradient id="${id}-skin" x1="0" y1="0" x2="0" y2="1">${stop(0, L.light)}${stop(0.5, L.skin)}${stop(1, L.shade)}</linearGradient>` +
    `<radialGradient id="${id}-edge" cx=".5" cy=".5" r=".62">${stop(0.55, '#000', 0)}${stop(1, L.deep, 0.62)}</radialGradient>` +
    `<radialGradient id="${id}-key" cx=".3" cy=".28" r=".75">${stop(0, '#fff6e8', 0.26)}${stop(1, '#fff6e8', 0)}</radialGradient>` +
    `<linearGradient id="${id}-light" x1="0" y1="0" x2="1" y2="0">${stop(0, '#fff', 0.1)}${stop(0.5, '#fff', 0)}${stop(1, '#000', 0.24)}</linearGradient>` +
    `<radialGradient id="${id}-bg" cx=".42" cy=".34" r=".85">${stop(0, '#c9c9c9')}${stop(1, '#6b6b6b')}</radialGradient>` +
    `<radialGradient id="${id}-vig" cx=".5" cy=".45" r=".78">${stop(0.5, '#000', 0)}${stop(1, '#0a0a0a', 0.5)}</radialGradient>` +
    `<radialGradient id="${id}-iris" cx=".5" cy=".5" r=".5">${stop(0, L.irisDark)}${stop(0.45, L.eye)}${stop(0.85, mix(L.eye, '#000', 0.25))}${stop(1, '#16110e')}</radialGradient>` +
    `<radialGradient id="${id}-sclera" cx=".5" cy=".5" r=".62">${stop(0.45, '#f7f4ef')}${stop(1, '#c9b9b2')}</radialGradient>` +
    `<linearGradient id="${id}-lid" x1="0" y1="0" x2="0" y2="1">${stop(0, '#1a0f0c', 0.6)}${stop(1, '#1a0f0c', 0)}</linearGradient>` +
    `<linearGradient id="${id}-hair" x1="0" y1="0" x2="1" y2="1">${stop(0, L.hairLight)}${stop(0.45, L.hair)}${stop(1, L.hairDark)}</linearGradient>` +
    `<linearGradient id="${id}-lipU" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(L.lip, '#000', 0.25))}${stop(1, mix(L.lip, '#000', 0.08))}</linearGradient>` +
    `<linearGradient id="${id}-lipL" x1="0" y1="0" x2="0" y2="1">${stop(0, L.lip)}${stop(1, mix(L.lip, '#fff', 0.16))}</linearGradient>` +
    `<linearGradient id="${id}-teeth" x1="0" y1="0" x2="0" y2="1">${stop(0, '#fbf8f2')}${stop(1, '#d6cbc0')}</linearGradient>` +
    `<linearGradient id="${id}-shirt" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(L.shirt, '#fff', 0.12))}${stop(1, mix(L.shirt, '#000', 0.35))}</linearGradient>` +
    `<filter id="${id}-b1" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation=".5"/></filter>` +
    `<filter id="${id}-b2" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>` +
    `<filter id="${id}-b3" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>` +
    `</defs>`
  );
}

/* ---------- Regiones ---------- */

/** Pelos de una ceja (coordenadas absolutas de la ceja izquierda; la derecha es su espejo). */
function browHairs(p, L) {
  const xo = 46;
  const xi = 92 - p.pull;
  const yo = 97 + p.outer;
  const yi = 95 + p.inner;
  const yc = 88 + p.arch + (p.outer + p.inner) / 2;
  const xc = 69;
  const r = rng(L.actor * 131 + 17);
  const at = (t) => [(1 - t) ** 2 * xo + 2 * (1 - t) * t * xc + t * t * xi, (1 - t) ** 2 * yo + 2 * (1 - t) * t * yc + t * t * yi];
  const tangent = (t) => {
    const dx = 2 * (1 - t) * (xc - xo) + 2 * t * (xi - xc);
    const dy = 2 * (1 - t) * (yc - yo) + 2 * t * (yi - yc);
    const m = Math.hypot(dx, dy) || 1;
    return [dx / m, dy / m];
  };
  const tones = { dark: '', mid: '', light: '' };
  for (let i = 0; i < 110; i++) {
    const t = r();
    const [px, py] = at(t);
    const [tx, ty] = tangent(t);
    const half = lerp(0.9, 3, smooth(0, 0.75, t));
    const off = (r() - 0.5) * 2 * half;
    const sx = px - ty * off;
    const sy = py + tx * off;
    const up = smooth(0.45, 1, t); // hacia el extremo interno los pelos crecen hacia arriba
    let dx = lerp(-tx, -0.25, up) + (r() - 0.5) * 0.25;
    let dy = lerp(-ty, -1, up) + (r() - 0.5) * 0.25;
    const m = Math.hypot(dx, dy) || 1;
    dx /= m;
    dy /= m;
    const len = (5 + r() * 4) * (0.75 + 0.25 * t);
    const tone = r();
    tones[tone < 0.3 ? 'dark' : tone < 0.8 ? 'mid' : 'light'] += `M${f(sx)} ${f(sy)} l${f(dx * len)} ${f(dy * len)} `;
  }
  return (
    `<path d="${tones.dark}" fill="none" stroke="${L.hairDark}" stroke-width=".9" stroke-linecap="round" opacity=".9"/>` +
    `<path d="${tones.mid}" fill="none" stroke="${L.hair}" stroke-width=".8" stroke-linecap="round" opacity=".85"/>` +
    `<path d="${tones.light}" fill="none" stroke="${L.hairLight}" stroke-width=".7" stroke-linecap="round" opacity=".6"/>`
  );
}

/** Cejas (coordenadas absolutas del viewBox). */
function browsFragment(p, L, id) {
  const base = () => {
    const xo = 46;
    const xi = 92 - p.pull;
    const yo = 97 + p.outer;
    const yi = 95 + p.inner;
    const yc = 88 + p.arch + (p.outer + p.inner) / 2;
    const xc = 69;
    const d =
      `M${xo} ${f(yo - 1)} Q${xc} ${f(yc - 4.6)} ${xi} ${f(yi - 2.3)} L${xi} ${f(yi + 2.3)} ` +
      `Q${xc} ${f(yc + 4.6)} ${xo} ${f(yo + 1)} Z`;
    return `<path d="${d}" fill="${L.hair}" opacity=".62" filter="url(#${id}-b1)"/>` + browHairs(p, L);
  };
  const wrinkle = (d, o, w = 1.2) =>
    o > 0.04 ? `<path d="${d}" fill="none" stroke="${L.deep}" stroke-width="${w}" stroke-linecap="round" opacity="${f(o)}" filter="url(#${id}-b1)"/>` : '';
  return (
    `<g>${base()}</g><g transform="translate(200 0) scale(-1 1)">${base()}</g>` +
    wrinkle('M58 66 Q100 60 142 66', p.lift * 0.3) +
    wrinkle('M54 74 Q100 68 146 74', p.lift * 0.3) +
    wrinkle('M96 84 L96.6 98', p.furrow * 0.5, 1.5) +
    wrinkle('M104 84 L103.4 98', p.furrow * 0.5, 1.5)
  );
}

const cubic = (t, a, b, c, d) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d;

/** Un ojo en coordenadas locales (+x = lado interno, hacia la nariz). */
function eyeLocal(p, L, id) {
  const upO = -8.6 + p.lidO;
  const upI = -9.2 + p.lidI;
  const lo = 8.2 - p.lower;
  const upper = `M-15 1.4 C-9.5 ${f(upO)} 8.5 ${f(upI)} 15 .4`;
  const aperture = `${upper} C9 ${f(lo + 0.4)} -9 ${f(lo + 0.6)} -15 1.4 Z`;
  const creaseY = Math.max(0, -p.lidO) * 0.5;
  const crease = `M-17 -1 C-10 ${f(upO - 4.6 - creaseY)} 9 ${f(upI - 5 - creaseY)} 16.5 -1.2`;

  // Fibras del iris (radiales) y pestañas superiores (siguen la curva real del párpado).
  const rr = rng(L.actor * 17 + 3);
  let fibres = '';
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2 + rr() * 0.2;
    fibres += `M${f(0.4 + Math.cos(a) * 2.9)} ${f(0.6 + Math.sin(a) * 2.9)} L${f(0.4 + Math.cos(a) * (5.4 + rr() * 1.1))} ${f(0.6 + Math.sin(a) * (5.4 + rr() * 1.1))} `;
  }
  let lashes = '';
  for (let k = 0; k < 18; k++) {
    const t = 0.04 + (k / 17) * 0.94;
    const px = cubic(t, -15, -9.5, 8.5, 15);
    const py = cubic(t, 1.4, upO, upI, 0.4);
    const tx = 3 * ((1 - t) ** 2 * 5.5 + 2 * (1 - t) * t * 18 + t * t * 6.5);
    const ty = 3 * ((1 - t) ** 2 * (upO - 1.4) + 2 * (1 - t) * t * (upI - upO) + t * t * (0.4 - upI));
    const m = Math.hypot(tx, ty) || 1;
    const nx = ty / m;
    const ny = -tx / m;
    const len = lerp(3.8, 2, t) + rr() * 0.8;
    lashes += `M${f(px)} ${f(py)} q${f(nx * len * 0.5 - 0.5)} ${f(ny * len * 0.5)} ${f(nx * len - 1.1 * (1 - t))} ${f(ny * len)} `;
  }
  let lowerLashes = '';
  for (let k = 0; k < 9; k++) {
    const t = 0.12 + (k / 8) * 0.7;
    const px = cubic(t, 15, 9, -9, -15);
    const py = cubic(t, 0.4, lo + 0.4, lo + 0.6, 1.4);
    lowerLashes += `M${f(px)} ${f(py)} l${f(-0.5 + rr() * 0.3)} ${f(1.4 + rr() * 0.8)} `;
  }
  const feet = p.feet > 0.05
    ? `<g stroke="${L.deep}" stroke-width="1" fill="none" stroke-linecap="round" opacity="${f(p.feet * 0.45)}" filter="url(#${id}-b1)">` +
      `<path d="M-19 -1 L-26 -4.5"/><path d="M-19.5 2 L-27.5 2.5"/><path d="M-19 5 L-26 8.5"/>` +
      `<path d="M-12 9.5 C-5 12.5 6 12.5 12 9.5"/></g>`
    : '';
  return (
    // sombras de órbita y de bolsa lagrimal
    `<ellipse cx="0" cy="-1" rx="22" ry="13" fill="${L.deep}" opacity=".26" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="0" cy="11.5" rx="15" ry="3.6" fill="${L.deep}" opacity=".12" filter="url(#${id}-b2)"/>` +
    // pliegue del párpado (sombra entre el surco y la línea de pestañas)
    `<path d="${crease} L15 .4 C8.5 ${f(upI)} -9.5 ${f(upO)} -15 1.4 Z" fill="${L.deep}" opacity=".16" filter="url(#${id}-b1)"/>` +
    `<clipPath id="${id}-ap"><path d="${aperture}"/></clipPath>` +
    `<path d="${aperture}" fill="url(#${id}-sclera)"/>` +
    `<g clip-path="url(#${id}-ap)">` +
    `<circle cx=".4" cy=".6" r="6.8" fill="url(#${id}-iris)"/>` +
    `<path d="${fibres}" stroke="${L.irisLight}" stroke-width=".45" opacity=".5" fill="none"/>` +
    `<circle cx=".4" cy=".6" r="6.5" fill="none" stroke="${L.irisDark}" stroke-width="1.1" opacity=".85"/>` +
    `<circle cx=".4" cy=".6" r="2.6" fill="#0a0605"/>` +
    `<circle cx="-2" cy="-1.7" r="1.6" fill="#fff" opacity=".9"/><circle cx="2.6" cy="2.8" r=".8" fill="#fff" opacity=".45"/>` +
    `<ellipse cx="13.4" cy="1" rx="2.4" ry="1.7" fill="#d89b93" opacity=".75"/>` +
    `<path d="M-13 3 q2 1 4 .3 M-12 4.6 q3 -.6 5 .6" stroke="#c98078" stroke-width=".5" fill="none" opacity=".25"/>` +
    `<rect x="-16" y="-11" width="32" height="11" fill="url(#${id}-lid)"/>` +
    `</g>` +
    // línea húmeda del párpado inferior y bordes
    `<path d="M-13 2.3 C-9 ${f(lo - 0.5)} 9 ${f(lo - 0.7)} 13 .9" fill="none" stroke="#fff" stroke-width=".8" opacity=".4"/>` +
    `<path d="M-14.5 2.4 C-9 ${f(lo + 1.7)} 9 ${f(lo + 1.2)} 14 .9" fill="none" stroke="${L.deep}" stroke-width="1.1" opacity=".45"/>` +
    `<path d="${upper}" fill="none" stroke="#14090a" stroke-width="3" opacity=".3" filter="url(#${id}-b1)"/>` +
    `<path d="${upper}" fill="none" stroke="#241816" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="${lashes}" fill="none" stroke="${INK}" stroke-width=".8" stroke-linecap="round" opacity=".88"/>` +
    `<path d="${lowerLashes}" fill="none" stroke="${INK}" stroke-width=".5" stroke-linecap="round" opacity=".4"/>` +
    `<path d="${crease}" fill="none" stroke="${L.deep}" stroke-width="1.3" opacity=".5" filter="url(#${id}-b1)"/>` +
    feet
  );
}

function eyesFragment(p, L, id) {
  const eye = eyeLocal(p, L, id);
  return `<g transform="translate(70 112) scale(1.1)">${eye}</g><g transform="translate(130 112) scale(-1.1 1.1)">${eye}</g>`;
}

/** Boca + pliegues nasales (coordenadas locales centradas en (100,178)). */
function mouthFragment(p, L, id) {
  const hw = 23 + p.width;
  const cy = p.corner;
  const o = p.open;
  const thick = 1 - p.press * 0.55;
  const topPeak = -8.5 * thick + p.upper;
  const topDip = -5.2 * thick + p.upper;
  const lineC = p.upper * 0.6 + 0.6 + cy * 0.3 - p.round * o * 0.45;
  const innerBottom = o * 1.25 + 1;
  const bx = hw * lerp(0.7, 1.05, p.round);
  const smile = Math.min(1.2, Math.max(0, -cy / 5));
  const fold = Math.min(1, Math.max(smile, p.snarl, Math.max(0, cy) / 8));

  const upperTop = `M${-hw} ${f(cy)} C${f(-hw * 0.55)} ${f(cy * 0.5 + topPeak + 1)} ${f(-hw * 0.2)} ${f(topPeak)} 0 ${f(topDip)} C${f(hw * 0.2)} ${f(topPeak)} ${f(hw * 0.55)} ${f(cy * 0.5 + topPeak + 1)} ${hw} ${f(cy)}`;
  const lineBack = `C${f(hw * 0.5)} ${f(lineC)} ${f(-hw * 0.5)} ${f(lineC)} ${-hw} ${f(cy)}`;
  const interior = `M${-hw} ${f(cy)} C${f(-hw * 0.5)} ${f(lineC)} ${f(hw * 0.5)} ${f(lineC)} ${hw} ${f(cy)} C${f(bx)} ${f(cy + innerBottom)} ${f(-bx)} ${f(cy + innerBottom)} ${-hw} ${f(cy)} Z`;
  const lowerLip = `M${-hw} ${f(cy)} C${f(-bx)} ${f(cy + innerBottom)} ${f(bx)} ${f(cy + innerBottom)} ${hw} ${f(cy)} C${f(hw * 0.8)} ${f(cy + innerBottom + 16 * thick)} ${f(-hw * 0.8)} ${f(cy + innerBottom + 16 * thick)} ${-hw} ${f(cy)} Z`;
  const jointLine = `M${-hw} ${f(cy)} C${f(-hw * 0.5)} ${f(lineC)} ${f(hw * 0.5)} ${f(lineC)} ${hw} ${f(cy)}`;

  const teethH = (o * 0.5 + 2.5) * p.teeth;
  const teeth = o > 0.8 && p.teeth > 0.05
    ? `<clipPath id="${id}-in"><path d="${interior}"/></clipPath><g clip-path="url(#${id}-in)">` +
      `<rect x="${f(-hw * 0.78)}" y="${f(lineC * 0.75 - 1.5)}" width="${f(hw * 1.56)}" height="${f(teethH + 1.5)}" rx="2" fill="url(#${id}-teeth)"/>` +
      `<path d="${Array.from({ length: 7 }, (_, k) => `M${f(-hw * 0.65 + k * hw * 0.217)} ${f(lineC * 0.75 - 1)} v${f(teethH)}`).join(' ')}" stroke="#bdb2a6" stroke-width=".4" opacity=".6"/>` +
      (p.round < 0.5 && o > 9 ? `<rect x="${f(-hw * 0.6)}" y="${f(cy + innerBottom * 0.75 - 3.4)}" width="${f(hw * 1.2)}" height="4" rx="2" fill="url(#${id}-teeth)" opacity=".85"/>` : '') +
      `</g>`
    : '';

  const foldLine = (s) =>
    `<path d="M${s * 22} -28 C${s * 31} -18 ${s * (hw + 5)} ${f(cy - 8)} ${s * (hw + 2)} ${f(cy - 1.5)}" fill="none" stroke="${L.deep}" stroke-width="1.7" stroke-linecap="round" opacity="${f(0.14 + fold * 0.34)}" filter="url(#${id}-b2)"/>`;
  const noseWrinkles = p.snarl > 0.05
    ? `<g fill="none" stroke="${L.deep}" stroke-linecap="round" opacity="${f(p.snarl * 0.42)}" stroke-width="1.2" filter="url(#${id}-b1)">` +
      `<path d="M-9 -58 Q0 -62 9 -58"/><path d="M-11 -52 Q0 -56 11 -52"/><path d="M-9 -46 Q0 -50 9 -46"/></g>`
    : '';
  // Surcos verticales de los labios (textura)
  const lipLines = (y0, y1, o2) =>
    `<path d="${Array.from({ length: 9 }, (_, k) => `M${f((k - 4) * 3.4)} ${f(y0)} v${f(y1 - y0)}`).join(' ')}" stroke="${L.lipDark}" stroke-width=".4" opacity="${o2}"/>`;

  return (
    `<g transform="translate(100 178)">` +
    noseWrinkles + foldLine(-1) + foldLine(1) +
    (o > 0.8 ? `<path d="${interior}" fill="#3e1a1f"/>` : '') +
    (o > 12 ? `<ellipse cx="0" cy="${f(cy + innerBottom * 0.8)}" rx="${f(hw * 0.5)}" ry="${f(o * 0.2)}" fill="#8a4047" opacity=".7"/>` : '') +
    teeth +
    `<path d="${lowerLip}" fill="url(#${id}-lipL)"/>` +
    lipLines(cy + innerBottom + 2.5, cy + innerBottom + 11 * thick, 0.16) +
    `<ellipse cx="0" cy="${f(cy + innerBottom + 7.5 * thick)}" rx="${f(hw * 0.38)}" ry="1.9" fill="#fff" opacity=".24" filter="url(#${id}-b1)"/>` +
    `<path d="${upperTop} ${lineBack}" fill="url(#${id}-lipU)"/>` +
    lipLines(topDip + 1, -1 + p.upper * 0.4, 0.2) +
    `<path d="${jointLine}" fill="none" stroke="#3d1a1e" stroke-width="${f(1.1 + p.press * 0.9)}" stroke-linecap="round" opacity=".8"/>` +
    `<circle cx="${-hw}" cy="${f(cy)}" r="1.5" fill="#3a181b" opacity=".3"/><circle cx="${hw}" cy="${f(cy)}" r="1.5" fill="#3a181b" opacity=".3"/>` +
    `<path d="M-10 ${f(cy + innerBottom + 18 * thick)} Q0 ${f(cy + innerBottom + 21 * thick)} 10 ${f(cy + innerBottom + 18 * thick)}" fill="none" stroke="${L.deep}" stroke-width="1.4" opacity=".2" filter="url(#${id}-b2)"/>` +
    `</g>`
  );
}

const FRAGMENTS = { brows: browsFragment, eyes: eyesFragment, mouth: mouthFragment };

/* ---------- Cabeza, pelo y cuerpo ---------- */
const HEAD = 'M100 31 C140 31 166 58 166 100 C166 130 160 152 148 175 C138 195 122 212 100 213 C78 212 62 195 52 175 C40 152 34 130 34 100 C34 58 60 31 100 31 Z';

function nose(L, id) {
  return (
    `<g fill="none" stroke-linecap="round">` +
    `<path d="M92 106 C91 126 89 140 87 149" stroke="${L.deep}" stroke-width="4.5" opacity=".2" filter="url(#${id}-b2)"/>` +
    `<path d="M106 106 C107 126 109 140 111 149" stroke="#fff" stroke-width="3.6" opacity=".16" filter="url(#${id}-b2)"/>` +
    `<path d="M85 147 C82 153 88 159 94 157" stroke="${L.deep}" stroke-width="1.5" opacity=".42"/>` +
    `<path d="M115 147 C118 153 112 159 106 157" stroke="${L.deep}" stroke-width="1.5" opacity=".42"/>` +
    `<path d="M91 150 C93 148 97 149 98 152" stroke="${L.deep}" stroke-width=".9" opacity=".3"/>` +
    `<path d="M109 150 C107 148 103 149 102 152" stroke="${L.deep}" stroke-width=".9" opacity=".3"/>` +
    `</g>` +
    `<path d="M90.5 154 q3.5 -3.2 7.5 -.4 q-1 3.4 -4.2 3.2 q-2.6 -.2 -3.3 -2.8z" fill="#241210" opacity=".6"/>` +
    `<path d="M109.5 154 q-3.5 -3.2 -7.5 -.4 q1 3.4 4.2 3.2 q2.6 -.2 3.3 -2.8z" fill="#241210" opacity=".6"/>` +
    `<ellipse cx="100" cy="161" rx="11" ry="3" fill="${L.deep}" opacity=".22" filter="url(#${id}-b2)"/>` +
    `<ellipse cx="100" cy="148" rx="4.5" ry="3.2" fill="#fff" opacity=".2" filter="url(#${id}-b1)"/>` +
    `<ellipse cx="100" cy="152" rx="9" ry="6" fill="#d9707a" opacity=".07" filter="url(#${id}-b3)"/>` +
    `<path d="M96 163 L95.5 171 M104 163 L104.5 171" stroke="${L.deep}" stroke-width="1.2" opacity=".16" fill="none" filter="url(#${id}-b1)"/>`
  );
}

/** Mechones finos (curvas cortas) para dar textura al pelo. */
function strands(L, seed, n, [x0, y0, x1, y1], clipId, { len = 1, opacity = 0.34 } = {}) {
  const r = rng(seed);
  let light = '';
  let dark = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    const seg = `M${f(x)} ${f(y)} q${f((r() - 0.5) * 16 * len)} ${f((-7 - r() * 9) * len)} ${f((r() - 0.5) * 28 * len)} ${f((-12 - r() * 12) * len)} `;
    if (r() < 0.55) light += seg;
    else dark += seg;
  }
  return (
    `<g clip-path="url(#${clipId})">` +
    `<path d="${light}" fill="none" stroke="${L.hairLight}" stroke-width=".6" opacity="${opacity}" stroke-linecap="round"/>` +
    `<path d="${dark}" fill="none" stroke="${L.hairDark}" stroke-width=".7" opacity="${f(opacity + 0.2)}" stroke-linecap="round"/>` +
    `</g>`
  );
}

function hairBack(L, id) {
  if (L.style === 'long') {
    return `<path d="M30 92 C18 40 60 16 100 16 C140 16 182 40 170 92 C177 142 179 196 172 236 L28 236 C21 196 23 142 30 92 Z" fill="url(#${id}-hair)"/>`;
  }
  return '';
}

function hairFront(L, id) {
  const clipId = `${id}-hc`;
  const fill = `url(#${id}-hair)`;
  // Base con borde suave + mechones; los pelos sueltos en la línea frontal evitan el aspecto de «casco».
  const withClip = (d, extra = '', bounds = [38, 30, 162, 74], n = 110) =>
    `<clipPath id="${clipId}"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${fill}" filter="url(#${id}-b1)"/>` +
    strands(L, L.actor, n, bounds, clipId) +
    strands(L, L.actor + 50, 34, [52, 60, 148, 70], `${id}-free`, { len: 0.35, opacity: 0.3 }) +
    extra;
  const free = `<clipPath id="${id}-free"><rect x="0" y="0" width="200" height="240"/></clipPath>`;
  switch (L.style) {
    case 'side':
      return (
        free +
        withClip(
          'M32 104 C24 52 62 24 106 27 C150 30 172 56 168 104 C166 84 158 70 138 62 C112 54 78 56 56 76 C44 84 38 94 32 104 Z',
          `<path d="M72 50 Q102 38 130 56" fill="none" stroke="${L.hairLight}" stroke-width="1.2" opacity=".45"/>`,
        )
      );
    case 'curly': {
      const r = rng(L.actor * 7 + 1);
      let curls = '';
      for (let i = 0; i < 260; i++) {
        const a = Math.PI * (1.02 + r() * 0.96);
        const ring = 0.5 + r() * 0.55;
        const cx = 100 + Math.cos(a) * 66 * ring;
        const cy = 74 + Math.sin(a) * 50 * ring;
        const tone = r();
        // rizos opacos (con transparencia quedaban burbujas grises) y tonos poco contrastados
        curls += `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(4 + r() * 3.6)}" fill="${tone < 0.35 ? L.hairDark : tone < 0.8 ? L.hair : mix(L.hair, '#ffffff', 0.1)}"/>`;
      }
      return (
        `<path d="M36 100 C32 66 56 50 100 48 C144 50 168 66 164 100 C160 78 148 66 100 64 C52 66 40 78 36 100 Z" fill="${fill}"/>` +
        `<g filter="url(#${id}-b1)">${curls}</g>`
      );
    }
    case 'long':
      // Una sola pieza (cap + cortinas laterales): con piezas separadas quedaban escalones de piel en las sienes.
      return (
        free +
        withClip(
          'M28 104 C20 48 58 24 100 24 C142 24 180 48 172 104 C174 150 176 200 170 238 L134 238 C144 200 152 154 152 118 C150 86 134 62 100 58 C66 62 50 86 48 118 C48 154 56 200 66 238 L30 238 C24 200 26 150 28 104 Z',
          `<path d="M100 26 L100 58" stroke="${L.deep}" stroke-width="1" opacity=".3"/>`,
          [30, 28, 170, 236],
          170,
        )
      );
    default: // crop
      return (
        free +
        withClip('M33 100 C30 54 60 30 100 29 C140 30 170 54 167 100 C163 80 156 66 142 60 C120 54 80 54 58 60 C44 66 37 80 33 100 Z')
      );
  }
}

function beard(L, id) {
  if (!L.beard) return '';
  const d = 'M46 150 C52 160 70 160 84 160 C92 156 108 156 116 160 C130 160 148 160 154 150 C158 184 140 214 100 216 C60 214 42 184 46 150 Z';
  const r = rng(L.actor * 5);
  let hairs = '';
  for (let i = 0; i < 70; i++) hairs += `M${f(52 + r() * 96)} ${f(150 + r() * 62)} l${f((r() - 0.5) * 2)} ${f(1.5 + r() * 2)} `;
  return (
    `<clipPath id="${id}-bc"><path d="${d}"/></clipPath>` +
    `<path d="${d}" fill="${mix(L.hair, '#000000', 0.2)}" opacity="${f(L.beard * 0.78)}" filter="url(#${id}-b3)"/>` +
    `<g clip-path="url(#${id}-bc)"><path d="${hairs}" stroke="${L.hairDark}" stroke-width=".5" opacity="${f(L.beard * 0.9)}" fill="none"/></g>`
  );
}

/** Cuello, hombros y camiseta. */
function body(L, id) {
  return (
    `<clipPath id="${id}-neck"><path d="M72 188 C72 214 70 228 64 240 L136 240 C130 228 128 214 128 188 Z"/></clipPath>` +
    `<path d="M72 188 C72 214 70 228 64 240 L136 240 C130 228 128 214 128 188 Z" fill="url(#${id}-skin)"/>` +
    `<g clip-path="url(#${id}-neck)">` +
    `<ellipse cx="100" cy="214" rx="36" ry="12" fill="${L.deep}" opacity=".5" filter="url(#${id}-b3)"/>` +
    `<path d="M74 196 C80 214 92 228 100 236 M126 196 C120 214 108 228 100 236" fill="none" stroke="${L.deep}" stroke-width="3" opacity=".2" filter="url(#${id}-b2)"/>` +
    `<rect x="60" y="180" width="80" height="60" fill="url(#face-noise)" style="mix-blend-mode:overlay" opacity=".16"/>` +
    `</g>` +
    `<path d="M0 240 L0 228 C34 222 62 218 80 222 Q100 238 120 222 C138 218 166 222 200 228 L200 240 Z" fill="url(#${id}-shirt)"/>` +
    `<path d="M20 236 C40 228 58 226 74 228 M126 228 C142 226 160 228 180 236" fill="none" stroke="#000" stroke-width="1.4" opacity=".16" filter="url(#${id}-b1)"/>`
  );
}

/* ---------- Composición ---------- */

/**
 * Rostro completo como SVG.
 * @param {{brows?:string, eyes?:string, mouth?:string}} spec variantes por región (ver SHAPES)
 * @param {{actor?:number, label?:string, intensity?:number}} opts
 *   intensity 0..1: 0 = neutro, 1 = expresión completa (cambios sutiles de la Actividad 3).
 *   `label` es genérico a propósito: no debe revelar la emoción.
 */
export function faceSvg(spec = {}, { actor = 1, label = 'Rostro', intensity = 1 } = {}) {
  ensureShared();
  const id = `f${++uid}`;
  const L = lookFor(actor);
  const s = { ...BASE_SPECS.neutro, ...spec };
  const p = Object.fromEntries(REGIONS.map((r) => [r, paramsFor(r, s[r], intensity)]));
  const warm = Math.max(0, -p.mouth.corner) * 0.02;
  return (
    `<svg class="face-svg" viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">` +
    defs(id, L) +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-bg)"/>` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#face-noise)" style="mix-blend-mode:overlay" opacity=".16"/>` +
    hairBack(L, id) +
    body(L, id) +
    `<g transform="translate(100 0) scale(${L.jaw} 1) translate(-100 0)">` +
    (L.style === 'long'
      ? '' // el pelo largo tapa las orejas
      : `<ellipse cx="32" cy="114" rx="9" ry="17" fill="${L.shade}"/><ellipse cx="168" cy="114" rx="9" ry="17" fill="${L.shade}"/>` +
        `<ellipse cx="31" cy="114" rx="4.4" ry="10" fill="${L.deep}" opacity=".4"/><ellipse cx="169" cy="114" rx="4.4" ry="10" fill="${L.deep}" opacity=".4"/>` +
        `<ellipse cx="30" cy="112" rx="3" ry="7" fill="#d9707a" opacity=".16"/><ellipse cx="170" cy="112" rx="3" ry="7" fill="#d9707a" opacity=".16"/>`) +
    `<clipPath id="${id}-head"><path d="${HEAD}"/></clipPath>` +
    `<path d="${HEAD}" fill="url(#${id}-skin)"/>` +
    `<g clip-path="url(#${id}-head)">` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-light)"/>` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-edge)"/>` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-key)"/>` +
    // modelado: mandíbula, hueco de la mejilla, pómulos, sienes y frente
    `<path d="M36 118 C38 160 62 202 100 212 C70 196 50 160 46 118 Z" fill="${L.deep}" opacity=".2" filter="url(#${id}-b3)"/>` +
    `<path d="M164 118 C162 160 138 202 100 212 C130 196 150 160 154 118 Z" fill="${L.deep}" opacity=".34" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="66" cy="160" rx="10" ry="16" fill="${L.deep}" opacity=".1" filter="url(#${id}-b3)"/><ellipse cx="134" cy="160" rx="10" ry="16" fill="${L.deep}" opacity=".14" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="66" cy="130" rx="18" ry="7" transform="rotate(-18 66 130)" fill="#fff" opacity=".14" filter="url(#${id}-b3)"/><ellipse cx="134" cy="130" rx="18" ry="7" transform="rotate(18 134 130)" fill="#fff" opacity=".08" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="42" cy="92" rx="8" ry="16" fill="${L.deep}" opacity=".14" filter="url(#${id}-b3)"/><ellipse cx="158" cy="92" rx="8" ry="16" fill="${L.deep}" opacity=".2" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="96" cy="66" rx="40" ry="16" fill="#fff" opacity=".13" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="62" cy="146" rx="16" ry="11" fill="#d9707a" opacity="${f(0.08 + warm)}" filter="url(#${id}-b3)"/><ellipse cx="138" cy="146" rx="16" ry="11" fill="#d9707a" opacity="${f(0.08 + warm)}" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="100" cy="205" rx="16" ry="7" fill="#fff" opacity=".1" filter="url(#${id}-b2)"/>` +
    // piel: poros / grano
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#face-noise)" style="mix-blend-mode:overlay" opacity=".13"/>` +
    `</g>` +
    `</g>` +
    nose(L, id) +
    beard(L, id) +
    eyesFragment(p.eyes, L, id) +
    browsFragment(p.brows, L, id) +
    mouthFragment(p.mouth, L, id) +
    hairFront(L, id) +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-vig)"/>` +
    `</svg>`
  );
}

/** Miniatura de un único rasgo (piezas arrastrables de la Actividad 1). */
const PREVIEW_BOX = {
  brows: [32, 62, 136, 44],
  eyes: [36, 88, 128, 48],
  mouth: [50, 134, 100, 76],
};

export function featurePreview(region, variant, actor = 1) {
  ensureShared();
  const id = `f${++uid}`;
  const L = lookFor(actor);
  const [x, y, w, h] = PREVIEW_BOX[region];
  const p = paramsFor(region, variant, 1);
  return (
    `<svg class="piece-svg" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">` +
    defs(id, L) +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${L.skin}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-light)"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#face-noise)" style="mix-blend-mode:overlay" opacity=".13"/>` +
    (region === 'mouth' ? nose(L, id) : '') +
    FRAGMENTS[region](p, L, id) +
    `</svg>`
  );
}

/**
 * Único punto de entrada para imágenes de estímulo.
 * @param {string} kind  clave de FACE_SPECS (= prefijo del archivo real: `ira`, `neutro`, `alegria-genuina`…)
 * @param {number} actor 1-12; define la identidad en SVG y el sufijo del archivo real (`ira_03.jpg`)
 * @param {{label?:string, intensity?:number, photo?:boolean}} opts intensity solo afecta al SVG (con fotos se
 *   resuelve en la rejilla mediante opacidad; ver createFaceGrid). photo fuerza foto (true) o SVG (false);
 *   por defecto, foto si existe para ese tipo. Úsalo para que una serie relacionada sea coherente.
 */
export function stimulus(kind, actor = 1, { label = 'Rostro', intensity = 1, photo = hasPhoto(kind) } = {}) {
  ensureShared();
  // Actividad 5 con fotos: genuina = la foto completa; simulada = neutra con SOLO la boca de la emoción.
  const [emotion, variant] = kind.split('-');
  if (variant && hasPhoto(emotion) && hasPhoto('neutro')) {
    if (variant === 'genuina') return stimulus(emotion, actor, { label, intensity });
    return composedPhoto({ mouth: FACE_SPECS[emotion].mouth }, actor, { label, lipsOnly: true });
  }
  if (photo) {
    // data-*: si la foto no existe, el listener de ensureShared() la sustituye por el SVG equivalente.
    return `<img class="face-img" src="${photoUrl(kind, actor)}" alt="${label}" draggable="false" data-kind="${kind}" data-actor="${actor}" data-intensity="${intensity}">`;
  }
  return faceSvg(FACE_SPECS[kind], { actor, label, intensity });
}
/* ---------- Montaje de rasgos con fotos (Actividades 1 y 5) ----------
 * Las fotos de una persona están alineadas con su neutra, así que se puede tomar una región de la
 * foto de una emoción y superponerla (con borde difuminado) sobre la neutra.
 * Cajas en % de la foto: centro (cx, cy) y radios (rx, ry). */
export const PHOTO_BOX = Object.freeze({
  brows: { cx: 50, cy: 34, rx: 32, ry: 8 },
  eyes: { cx: 50, cy: 43.5, rx: 31, ry: 6 },
  mouth: { cx: 50, cy: 65, rx: 25, ry: 16 },
});
// Encuadre de las miniaturas (centro, ancho y alto en % de la foto).
const PREVIEW_PHOTO = { brows: [50, 35.5, 54, 11], eyes: [50, 43.5, 54, 9], mouth: [50, 65, 42, 24] };
// La persona 04 está encuadrada de otra forma: el montaje de solo boca le deforma la nariz.
export const COMPOSITE_ACTORS = CONFIG.useRealAssets ? ACTORS.filter((a) => a !== 4) : ACTORS;
/** Identidad válida para montajes. */
export const compositeActor = (a) => (COMPOSITE_ACTORS.includes(a) ? a : COMPOSITE_ACTORS[0]);
const LIPS_BOX = { cx: 50, cy: 68, rx: 22, ry: 11 }; // sin nariz: para la expresión simulada

/** De qué foto sale cada variante de cada región. */
const PHOTO_SOURCE = {
  brows: { neutral: 'neutro', raised: 'sorpresa', lowered: 'ira', sadInner: 'tristeza', fearRaised: 'miedo' },
  eyes: { neutral: 'neutro', wide: 'sorpresa', narrow: 'ira', droop: 'tristeza', squint: 'alegria' },
  mouth: { neutral: 'neutro', smile: 'alegria', frown: 'tristeza', pressed: 'ira', stretched: 'miedo', open: 'sorpresa', snarl: 'asco' },
};
const photoUrl = (kind, actor) => `${CONFIG.assetsDir}/${kind}_${pad(actor)}.jpg?v=${CONFIG.photos.version}`;

/** Cara neutra con las regiones indicadas en `spec` tomadas de las fotos correspondientes. */
export function composedPhoto(spec = {}, actor = 1, { label = 'Rostro', lipsOnly = false } = {}) {
  const layers = REGIONS.filter((r) => spec[r] && spec[r] !== 'neutral').map((region) => {
    const { cx, cy, rx, ry } = lipsOnly && region === 'mouth' ? LIPS_BOX : PHOTO_BOX[region];
    const mask = `radial-gradient(ellipse ${rx}% ${ry}% at ${cx}% ${cy}%, #000 68%, transparent 100%)`;
    return `<img src="${photoUrl(PHOTO_SOURCE[region][spec[region]], actor)}" alt="" draggable="false" style="-webkit-mask-image:${mask};mask-image:${mask}">`;
  });
  return `<span class="face-comp" role="img" aria-label="${label}"><img src="${photoUrl('neutro', actor)}" alt="" draggable="false">${layers.join('')}</span>`;
}

/** Miniatura fotográfica de un rasgo (piezas de la Actividad 1). */
export function photoPreview(region, variant, actor = 1) {
  const [cx, cy, w, h] = PREVIEW_PHOTO[region];
  const x = cx - w / 2;
  const y = cy - h / 2;
  const style =
    `aspect-ratio:${(w * 5) / (h * 6)};background-image:url('${photoUrl(PHOTO_SOURCE[region][variant], actor)}');` +
    `background-size:${10000 / w}% auto;background-position:${(x / (100 - w)) * 100}% ${(y / (100 - h)) * 100}%`;
  return `<span class="piece-photo" aria-hidden="true" style="${style}"></span>`;
}

/** Rostro con regiones tomadas de emociones distintas (escape room). */
export function blendSvg({ upper, lower }, { actor = 1, label = 'Rostro', intensity = 1 } = {}) {
  if (CONFIG.useRealAssets) {
    const spec = { brows: BASE_SPECS[upper].brows, eyes: BASE_SPECS[upper].eyes, mouth: BASE_SPECS[lower].mouth };
    return composedPhoto(spec, compositeActor(actor), { label });
  }
  return faceSvg(
    { brows: BASE_SPECS[upper].brows, eyes: BASE_SPECS[upper].eyes, mouth: BASE_SPECS[lower].mouth },
    { actor, label, intensity },
  );
}

