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
 * Importante: son ilustraciones digitales sombreadas, NO fotografías. Para estímulos fotorrealistas
 * (fotos reales o generadas con IA) hay que colocarlas en /assets y poner CONFIG.useRealAssets = true
 * (ver assets/README.md); `stimulus()` es el único punto por el que las actividades piden una imagen.
 */
import { CONFIG } from './config.js';
import { EMOTION_KEYS } from './data.js';
import { pad } from './ui.js';

export const REGIONS = ['brows', 'eyes', 'mouth'];
export const ACTORS = Array.from({ length: 12 }, (_, i) => i + 1);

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
const SHIRTS = ['#3b4a5e', '#56606b', '#2f3b34', '#5b4650', '#3d4258', '#4a5a54'];

function lookFor(actor) {
  const base = LOOKS[(actor - 1) % LOOKS.length];
  return {
    ...base,
    actor,
    light: mix(base.skin, '#ffffff', 0.2),
    shade: mix(base.skin, '#3a1f14', 0.28),
    deep: mix(base.skin, '#3a1f14', 0.5),
    lip: mix(base.skin, '#9c3f4b', 0.55),
    hairLight: mix(base.hair, '#ffffff', 0.28),
    irisDark: mix(base.eye, '#000000', 0.5),
    shirt: SHIRTS[(actor - 1) % SHIRTS.length],
  };
}

let uid = 0; // ids únicos de gradientes/clips: hay muchos SVG a la vez en la página

/** Pseudoaleatorio determinista (la textura del pelo no cambia entre renders del mismo actor). */
function rng(seed) {
  let a = seed * 2654435761 >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const INK = '#2a1f1b';

/* ---------- Definiciones (gradientes y filtros) ---------- */
function defs(id, L) {
  const stop = (o, c, a = 1) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`;
  return (
    `<defs>` +
    `<linearGradient id="${id}-skin" x1="0" y1="0" x2="0" y2="1">${stop(0, L.light)}${stop(0.5, L.skin)}${stop(1, L.shade)}</linearGradient>` +
    `<radialGradient id="${id}-edge" cx=".5" cy=".5" r=".62">${stop(0.58, '#000', 0)}${stop(1, L.deep, 0.6)}</radialGradient>` +
    `<linearGradient id="${id}-light" x1="0" y1="0" x2="1" y2="0">${stop(0, '#fff', 0.16)}${stop(0.5, '#fff', 0)}${stop(1, '#000', 0.2)}</linearGradient>` +
    `<radialGradient id="${id}-bg" cx=".5" cy=".36" r=".8">${stop(0, '#aeb8c6')}${stop(1, '#6b7587')}</radialGradient>` +
    `<radialGradient id="${id}-iris" cx=".5" cy=".5" r=".5">${stop(0, L.irisDark)}${stop(0.5, L.eye)}${stop(0.88, L.irisDark)}${stop(1, '#16110e')}</radialGradient>` +
    `<radialGradient id="${id}-sclera" cx=".5" cy=".5" r=".62">${stop(0.5, '#f6f3ee')}${stop(1, '#cbbdb6')}</radialGradient>` +
    `<linearGradient id="${id}-lid" x1="0" y1="0" x2="0" y2="1">${stop(0, '#1a0f0c', 0.55)}${stop(1, '#1a0f0c', 0)}</linearGradient>` +
    `<linearGradient id="${id}-hair" x1="0" y1="0" x2="1" y2="1">${stop(0, L.hairLight)}${stop(0.45, L.hair)}${stop(1, mix(L.hair, '#000', 0.4))}</linearGradient>` +
    `<linearGradient id="${id}-lipU" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(L.lip, '#000', 0.22))}${stop(1, mix(L.lip, '#000', 0.08))}</linearGradient>` +
    `<linearGradient id="${id}-lipL" x1="0" y1="0" x2="0" y2="1">${stop(0, L.lip)}${stop(1, mix(L.lip, '#fff', 0.14))}</linearGradient>` +
    `<linearGradient id="${id}-teeth" x1="0" y1="0" x2="0" y2="1">${stop(0, '#fbf8f2')}${stop(1, '#d8cfc5')}</linearGradient>` +
    `<linearGradient id="${id}-shirt" x1="0" y1="0" x2="0" y2="1">${stop(0, mix(L.shirt, '#fff', 0.1))}${stop(1, mix(L.shirt, '#000', 0.3))}</linearGradient>` +
    `<filter id="${id}-b1" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation=".5"/></filter>` +
    `<filter id="${id}-b2" x="-20%" y="-30%" width="140%" height="160%"><feGaussianBlur stdDeviation="1.2"/></filter>` +
    `<filter id="${id}-b3" x="-30%" y="-40%" width="160%" height="180%"><feGaussianBlur stdDeviation="3.2"/></filter>` +
    `</defs>`
  );
}

/* ---------- Regiones ---------- */

/** Cejas (coordenadas absolutas del viewBox). */
function browsFragment(p, L, id) {
  const brow = () => {
    const xo = 46;
    const xi = 92 - p.pull;
    const yo = 97 + p.outer;
    const yi = 95 + p.inner;
    const yc = 88 + p.arch + (p.outer + p.inner) / 2;
    const xc = 69;
    const d =
      `M${xo} ${f(yo - 1.1)} Q${xc} ${f(yc - 5.5)} ${xi} ${f(yi - 2.6)} L${xi} ${f(yi + 2.6)} ` +
      `Q${xc} ${f(yc + 5.5)} ${xo} ${f(yo + 1.1)} Z`;
    return (
      `<path d="${d}" fill="${mix(L.hair, '#000', 0.12)}" filter="url(#${id}-b1)"/>` +
      `<path d="M${xo} ${f(yo)} Q${xc} ${f(yc)} ${xi} ${f(yi)}" fill="none" stroke="${L.hairLight}" stroke-width=".7" stroke-dasharray="2.4 1.6" opacity=".3"/>`
    );
  };
  const wrinkle = (d, o, w = 1.2) =>
    o > 0.04 ? `<path d="${d}" fill="none" stroke="${L.deep}" stroke-width="${w}" stroke-linecap="round" opacity="${f(o)}" filter="url(#${id}-b1)"/>` : '';
  return (
    `<g>${brow()}</g><g transform="translate(200 0) scale(-1 1)">${brow()}</g>` +
    wrinkle('M58 66 Q100 60 142 66', p.lift * 0.3) +
    wrinkle('M54 74 Q100 68 146 74', p.lift * 0.3) +
    wrinkle('M96 84 L96.6 98', p.furrow * 0.5, 1.5) +
    wrinkle('M104 84 L103.4 98', p.furrow * 0.5, 1.5)
  );
}

/** Un ojo en coordenadas locales (+x = lado interno, hacia la nariz). */
function eyeLocal(p, L, id) {
  const upO = -8.6 + p.lidO;
  const upI = -9.2 + p.lidI;
  const lo = 8.2 - p.lower;
  const upper = `M-15 1.4 C-9.5 ${f(upO)} 8.5 ${f(upI)} 15 .4`;
  const aperture = `${upper} C9 ${f(lo + 0.4)} -9 ${f(lo + 0.6)} -15 1.4 Z`;
  const creaseY = Math.max(0, -p.lidO) * 0.5;
  const feet = p.feet > 0.05
    ? `<g stroke="${L.deep}" stroke-width="1" fill="none" stroke-linecap="round" opacity="${f(p.feet * 0.42)}" filter="url(#${id}-b1)">` +
      `<path d="M-19 -1 L-26 -4.5"/><path d="M-19.5 2 L-27.5 2.5"/><path d="M-19 5 L-26 8.5"/>` +
      `<path d="M-12 9.5 C-5 12.5 6 12.5 12 9.5"/></g>`
    : '';
  return (
    `<ellipse cx="0" cy="-1" rx="21" ry="12.5" fill="${L.deep}" opacity=".24" filter="url(#${id}-b3)"/>` +
    `<clipPath id="${id}-ap"><path d="${aperture}"/></clipPath>` +
    `<path d="${aperture}" fill="url(#${id}-sclera)"/>` +
    `<g clip-path="url(#${id}-ap)">` +
    `<circle cx=".4" cy=".6" r="6.7" fill="url(#${id}-iris)"/>` +
    `<circle cx=".4" cy=".6" r="2.7" fill="#0c0807"/>` +
    `<circle cx="-1.9" cy="-1.6" r="1.5" fill="#fff" opacity=".85"/><circle cx="2.5" cy="2.7" r=".8" fill="#fff" opacity=".4"/>` +
    `<ellipse cx="13.4" cy="1" rx="2.4" ry="1.7" fill="#d89b93" opacity=".7"/>` +
    `<rect x="-16" y="-11" width="32" height="10" fill="url(#${id}-lid)"/>` +
    `</g>` +
    `<path d="M-14.5 2.4 C-9 ${f(lo + 1.7)} 9 ${f(lo + 1.2)} 14 .9" fill="none" stroke="${L.deep}" stroke-width="1.1" opacity=".42"/>` +
    `<path d="${upper}" fill="none" stroke="${INK}" stroke-width="2.3" stroke-linecap="round"/>` +
    `<path d="M-15 1.4 Q-18 .4 -19.6 -1.8" fill="none" stroke="${INK}" stroke-width="1.5" stroke-linecap="round"/>` +
    `<path d="M-17 -1 C-10 ${f(upO - 4.6 - creaseY)} 9 ${f(upI - 5 - creaseY)} 16.5 -1.2" fill="none" stroke="${L.deep}" stroke-width="1.3" opacity=".5" filter="url(#${id}-b1)"/>` +
    feet
  );
}

function eyesFragment(p, L, id) {
  const eye = eyeLocal(p, L, id);
  return `<g transform="translate(72 112)">${eye}</g><g transform="translate(128 112) scale(-1 1)">${eye}</g>`;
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
      (p.round < 0.5 && o > 9 ? `<rect x="${f(-hw * 0.6)}" y="${f(cy + innerBottom * 0.75 - 3.4)}" width="${f(hw * 1.2)}" height="4" rx="2" fill="url(#${id}-teeth)" opacity=".85"/>` : '') +
      `</g>`
    : '';

  const foldLine = (s) =>
    `<path d="M${s * 22} -28 C${s * 31} -18 ${s * (hw + 5)} ${f(cy - 8)} ${s * (hw + 2)} ${f(cy - 1.5)}" fill="none" stroke="${L.deep}" stroke-width="1.7" stroke-linecap="round" opacity="${f(0.14 + fold * 0.34)}" filter="url(#${id}-b2)"/>`;
  const noseWrinkles = p.snarl > 0.05
    ? `<g fill="none" stroke="${L.deep}" stroke-linecap="round" opacity="${f(p.snarl * 0.42)}" stroke-width="1.2" filter="url(#${id}-b1)">` +
      `<path d="M-9 -58 Q0 -62 9 -58"/><path d="M-11 -52 Q0 -56 11 -52"/><path d="M-9 -46 Q0 -50 9 -46"/></g>`
    : '';

  return (
    `<g transform="translate(100 178)">` +
    noseWrinkles + foldLine(-1) + foldLine(1) +
    (o > 0.8 ? `<path d="${interior}" fill="#3e1a1f"/>` : '') +
    (o > 12 ? `<ellipse cx="0" cy="${f(cy + innerBottom * 0.8)}" rx="${f(hw * 0.5)}" ry="${f(o * 0.2)}" fill="#8a4047" opacity=".7"/>` : '') +
    teeth +
    `<path d="${lowerLip}" fill="url(#${id}-lipL)"/>` +
    `<ellipse cx="0" cy="${f(cy + innerBottom + 7.5 * thick)}" rx="${f(hw * 0.38)}" ry="1.9" fill="#fff" opacity=".2" filter="url(#${id}-b1)"/>` +
    `<path d="${upperTop} ${lineBack}" fill="url(#${id}-lipU)"/>` +
    `<path d="${jointLine}" fill="none" stroke="#3d1a1e" stroke-width="${f(1.1 + p.press * 0.9)}" stroke-linecap="round" opacity=".8"/>` +
    `<circle cx="${-hw}" cy="${f(cy)}" r="1.5" fill="#3a181b" opacity=".3"/><circle cx="${hw}" cy="${f(cy)}" r="1.5" fill="#3a181b" opacity=".3"/>` +
    `<path d="M-10 ${f(cy + innerBottom + 18 * thick)} Q0 ${f(cy + innerBottom + 21 * thick)} 10 ${f(cy + innerBottom + 18 * thick)}" fill="none" stroke="${L.deep}" stroke-width="1.4" opacity=".2" filter="url(#${id}-b2)"/>` +
    `</g>`
  );
}

const FRAGMENTS = { brows: browsFragment, eyes: eyesFragment, mouth: mouthFragment };

/* ---------- Cabeza, pelo y cuerpo ---------- */
const HEAD = 'M100 32 C140 32 167 58 167 102 C167 132 160 154 148 178 C138 198 122 213 100 214 C78 213 62 198 52 178 C40 154 33 132 33 102 C33 58 60 32 100 32 Z';

function nose(L, id) {
  return (
    `<g fill="none" stroke-linecap="round">` +
    `<path d="M92 108 C91 126 89 140 87 149" stroke="${L.deep}" stroke-width="4.5" opacity=".18" filter="url(#${id}-b2)"/>` +
    `<path d="M105 108 C106 126 108 140 110 149" stroke="#fff" stroke-width="4" opacity=".14" filter="url(#${id}-b2)"/>` +
    `<path d="M86 148 C83 153 89 158 94 156" stroke="${L.deep}" stroke-width="1.4" opacity=".4"/>` +
    `<path d="M114 148 C117 153 111 158 106 156" stroke="${L.deep}" stroke-width="1.4" opacity=".4"/>` +
    `</g>` +
    `<ellipse cx="94" cy="154.5" rx="3.4" ry="1.8" fill="#2a1511" opacity=".5"/><ellipse cx="106" cy="154.5" rx="3.4" ry="1.8" fill="#2a1511" opacity=".5"/>` +
    `<ellipse cx="100" cy="160" rx="11" ry="3" fill="${L.deep}" opacity=".2" filter="url(#${id}-b2)"/>` +
    `<ellipse cx="100" cy="148" rx="4.5" ry="3.2" fill="#fff" opacity=".18" filter="url(#${id}-b1)"/>` +
    `<path d="M96 162 L95.5 170 M104 162 L104.5 170" stroke="${L.deep}" stroke-width="1.2" opacity=".14" fill="none" filter="url(#${id}-b1)"/>`
  );
}

function strands(L, seed, n, [x0, y0, x1, y1], clipId, id) {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * (x1 - x0);
    const y = y0 + r() * (y1 - y0);
    d += `M${f(x)} ${f(y)} q${f((r() - 0.5) * 18)} ${f(-8 - r() * 10)} ${f((r() - 0.5) * 30)} ${f(-14 - r() * 12)} `;
  }
  return `<g clip-path="url(#${clipId})"><path d="${d}" fill="none" stroke="${L.hairLight}" stroke-width=".7" opacity=".32" stroke-linecap="round"/></g>`;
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
  const withClip = (d, extra = '') => `<clipPath id="${clipId}"><path d="${d}"/></clipPath><path d="${d}" fill="${fill}"/>${strands(L, L.actor, 26, [40, 40, 160, 74], clipId, id)}${extra}`;
  switch (L.style) {
    case 'side':
      return withClip(
        'M32 104 C24 52 62 24 106 27 C150 30 172 56 168 104 C166 84 158 70 138 62 C112 54 78 56 56 76 C44 84 38 94 32 104 Z',
        `<path d="M72 50 Q102 38 130 56" fill="none" stroke="${L.hairLight}" stroke-width="1.2" opacity=".4"/>`,
      );
    case 'curly': {
      let curls = '';
      for (let a = 0; a <= 180; a += 15) {
        const r = (a * Math.PI) / 180;
        curls += `<circle cx="${f(100 - 66 * Math.cos(r))}" cy="${f(78 - 50 * Math.sin(r))}" r="14" fill="${fill}"/>`;
        curls += `<circle cx="${f(100 - 46 * Math.cos(r))}" cy="${f(74 - 36 * Math.sin(r))}" r="13" fill="${fill}"/>`;
      }
      return curls + `<path d="M36 100 C32 66 56 52 100 50 C144 52 168 66 164 100 C160 78 148 66 100 64 C52 66 40 78 36 100 Z" fill="${fill}"/>`;
    }
    case 'long':
      // Una sola pieza (cap + cortinas laterales): con piezas separadas quedaban escalones de piel en las sienes.
      return withClip(
        'M28 104 C20 48 58 24 100 24 C142 24 180 48 172 104 C174 150 176 200 170 238 L134 238 C144 200 152 154 152 118 C150 86 134 62 100 58 C66 62 50 86 48 118 C48 154 56 200 66 238 L30 238 C24 200 26 150 28 104 Z',
        `<path d="M100 26 L100 58" stroke="${L.deep}" stroke-width="1" opacity=".3"/>`,
      );
    default: // crop
      return withClip('M33 100 C30 54 60 30 100 29 C140 30 170 54 167 100 C163 80 156 66 142 60 C120 54 80 54 58 60 C44 66 37 80 33 100 Z');
  }
}

function beard(L, id) {
  if (!L.beard) return '';
  const d = 'M44 135 C50 150 70 156 84 158 C92 154 108 154 116 158 C130 156 150 150 156 135 C160 180 140 214 100 216 C60 214 40 180 44 135 Z';
  return `<path d="${d}" fill="${mix(L.hair, '#000000', 0.2)}" opacity="${L.beard}" filter="url(#${id}-b2)"/>`;
}

/** Cuello, hombros y camiseta. */
function body(L, id) {
  return (
    `<clipPath id="${id}-neck"><path d="M72 188 C72 214 70 228 64 240 L136 240 C130 228 128 214 128 188 Z"/></clipPath>` +
    `<path d="M72 188 C72 214 70 228 64 240 L136 240 C130 228 128 214 128 188 Z" fill="url(#${id}-skin)"/>` +
    `<g clip-path="url(#${id}-neck)"><ellipse cx="100" cy="214" rx="36" ry="12" fill="${L.deep}" opacity=".5" filter="url(#${id}-b3)"/></g>` +
    `<path d="M0 240 L0 228 C34 222 62 218 80 222 Q100 238 120 222 C138 218 166 222 200 228 L200 240 Z" fill="url(#${id}-shirt)"/>`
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
  const id = `f${++uid}`;
  const L = lookFor(actor);
  const s = { ...BASE_SPECS.neutro, ...spec };
  const p = Object.fromEntries(REGIONS.map((r) => [r, paramsFor(r, s[r], intensity)]));
  const jaw = L.jaw;
  return (
    `<svg class="face-svg" viewBox="0 0 ${VIEWBOX.w} ${VIEWBOX.h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">` +
    defs(id, L) +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-bg)"/>` +
    hairBack(L, id) +
    body(L, id) +
    `<g transform="translate(100 0) scale(${jaw} 1) translate(-100 0)">` +
    (L.style === 'long'
      ? '' // el pelo largo tapa las orejas
      : `<ellipse cx="32" cy="114" rx="9" ry="17" fill="${L.shade}"/><ellipse cx="168" cy="114" rx="9" ry="17" fill="${L.shade}"/>` +
        `<ellipse cx="31" cy="114" rx="4" ry="9" fill="${L.deep}" opacity=".35"/><ellipse cx="169" cy="114" rx="4" ry="9" fill="${L.deep}" opacity=".35"/>`) +
    `<clipPath id="${id}-head"><path d="${HEAD}"/></clipPath>` +
    `<path d="${HEAD}" fill="url(#${id}-skin)"/>` +
    `<g clip-path="url(#${id}-head)">` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-light)"/>` +
    `<rect width="${VIEWBOX.w}" height="${VIEWBOX.h}" fill="url(#${id}-edge)"/>` +
    `<ellipse cx="96" cy="66" rx="40" ry="16" fill="#fff" opacity=".12" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="62" cy="146" rx="16" ry="11" fill="#d9707a" opacity="${f(0.07 + Math.max(0, -p.mouth.corner) * 0.02)}" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="138" cy="146" rx="16" ry="11" fill="#d9707a" opacity="${f(0.07 + Math.max(0, -p.mouth.corner) * 0.02)}" filter="url(#${id}-b3)"/>` +
    `<ellipse cx="100" cy="205" rx="16" ry="7" fill="#fff" opacity=".1" filter="url(#${id}-b2)"/>` +
    `</g>` +
    `</g>` +
    nose(L, id) +
    beard(L, id) +
    eyesFragment(p.eyes, L, id) +
    browsFragment(p.brows, L, id) +
    mouthFragment(p.mouth, L, id) +
    hairFront(L, id) +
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
  const id = `f${++uid}`;
  const L = lookFor(actor);
  const [x, y, w, h] = PREVIEW_BOX[region];
  const p = paramsFor(region, variant, 1);
  return (
    `<svg class="piece-svg" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">` +
    defs(id, L) +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${L.skin}"/>` +
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#${id}-light)"/>` +
    (region === 'mouth' ? nose(L, id) : '') +
    FRAGMENTS[region](p, L, id) +
    `</svg>`
  );
}

/**
 * Único punto de entrada para imágenes de estímulo.
 * @param {string} kind  clave de FACE_SPECS (= prefijo del archivo real: `ira`, `neutro`, `alegria-genuina`…)
 * @param {number} actor 1-12; define la identidad en SVG y el sufijo del archivo real (`ira_03.jpg`)
 * @param {{label?:string, intensity?:number}} opts intensity solo afecta al SVG (con fotos se
 *   resuelve en la rejilla mediante opacidad; ver createFaceGrid).
 */
export function stimulus(kind, actor = 1, { label = 'Rostro', intensity = 1 } = {}) {
  if (CONFIG.useRealAssets) {
    return `<img class="face-img" src="${CONFIG.assetsDir}/${kind}_${pad(actor)}.jpg" alt="${label}" draggable="false">`;
  }
  return faceSvg(FACE_SPECS[kind], { actor, label, intensity });
}

/** Rostro con regiones tomadas de emociones distintas (escape room). */
export function blendSvg({ upper, lower }, { actor = 1, label = 'Rostro', intensity = 1 } = {}) {
  return faceSvg(
    { brows: BASE_SPECS[upper].brows, eyes: BASE_SPECS[upper].eyes, mouth: BASE_SPECS[lower].mouth },
    { actor, label, intensity },
  );
}
