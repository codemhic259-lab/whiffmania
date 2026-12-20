/**
 * Blog thumbnails: one 1200×630 image per post without a photo, used as the post's cover,
 * its card image on the blog and home page, and its social share image.
 *
 * Each game has its own look (colours, background lettering, energy lines). Posts with
 * official fan-kit art (build/fan-art.js) show the character on the right with the kit's
 * copyright notice; the others show the Whiffmania mascot. The fan-kit file itself is only
 * resized and placed, never altered.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { brandMarkInner } from './brand.js';
import { FONT_FILES, wrap } from './share-cards.js';

const KIT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fankit');
export const THUMB_WIDTH = 1200;
export const THUMB_HEIGHT = 630;
export const THUMB_SMALL = 640;
/** Extra widths, so cards (~400px) and the wide featured image (~760px) don't fetch a bigger file than they show. */
export const THUMB_EXTRA = [400, 800];

/** Per-game look. `mark` is the big background lettering. */
export const THEMES = {
  'tekken-8': { bg: '#16070b', accent: '#e5333d', glow: '#ff7a2f', label: 'Tekken 8', mark: 'T8' },
  'street-fighter-6': {
    bg: '#171005',
    accent: '#f5a524',
    glow: '#ff4fa3',
    label: 'Street Fighter 6',
    mark: 'SF6',
  },
  'fatal-fury-city-of-the-wolves': {
    bg: '#06101f',
    accent: '#3d8bff',
    glow: '#ffb347',
    label: 'Fatal Fury',
    mark: 'FF',
  },
  'guilty-gear-strive': {
    bg: '#12071d',
    accent: '#a26bff',
    glow: '#e5333d',
    label: 'Guilty Gear -Strive-',
    mark: 'GG',
  },
};
const FALLBACK = {
  bg: '#12141b',
  accent: '#d1202b',
  glow: '#ffc53d',
  label: 'Fighting games',
  mark: 'FGC',
};

const xml = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Title size and lines: Anton is narrow, roughly 0.47 em per capital. */
function titleLayout(title, maxWidth) {
  const upper = String(title ?? '').toUpperCase();
  for (const size of [92, 80, 70, 62, 54]) {
    const lines = wrap(upper, Math.floor(maxWidth / (size * 0.47)), 4);
    // The last line and its accent bar must stay clear of the logo at y = 530.
    const lastBaseline = 196 + size * 0.82 + (lines.length - 1) * size * 1.02;
    const fits = lastBaseline <= 468 && !lines.at(-1).endsWith('…');
    if (fits) return { size, lines };
  }
  return { size: 54, lines: wrap(upper, Math.floor(maxWidth / (54 * 0.47)), 4) };
}

/** Speed lines fanning out behind the right-hand figure (same every render). */
function speedLines(color) {
  const lines = [];
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 44;
    const len = 160 + ((i * 97) % 220);
    const x = 1200 - len - ((i * 53) % 120);
    lines.push(
      `<rect x="${x}" y="${y}" width="${len}" height="${2 + (i % 3)}" rx="1.5" fill="${color}" opacity="${0.12 + (i % 4) * 0.05}" transform="rotate(-18 ${x + len / 2} ${y})"/>`,
    );
  }
  return lines.join('');
}

/** Thumbnail motifs for posts without fan-kit art. */
export const THUMB_KINDS = [
  'mascot',
  'results',
  'gear',
  'release',
  'wolf',
  'guitar',
  'fist',
  'spray',
];

/**
 * Fatal Fury has no publisher art (SNK declined permission), so its posts default to an
 * original howling-wolf motif ("City of the Wolves") instead of the mascot. The other games
 * get their own original motifs too (Tekken: a fist in flames, Street Fighter 6: a spray
 * can, Guilty Gear: a guitar), used whenever a post has no official art.
 */
const DEFAULT_KIND = {
  'tekken-8': 'fist',
  'street-fighter-6': 'spray',
  'fatal-fury-city-of-the-wolves': 'wolf',
  'guilty-gear-strive': 'guitar',
};

/** The motif a post gets: its `thumb` front matter, else a guess from the title. */
export function thumbKind(post) {
  if (THUMB_KINDS.includes(post.thumb)) return post.thumb;
  const t = String(post.title ?? '').toLowerCase();
  if (/\b(results?|wins?|beats|champion|crowned|top 8)\b/.test(t)) return 'results';
  if (/\b(sticks?|controllers?|leverless|settings|pad|hitbox)\b/.test(t)) return 'gear';
  if (/\b(release|dlc|launch|out now|is out|early access|season)\b/.test(t)) return 'release';
  return DEFAULT_KIND[post.game] ?? 'mascot';
}

/** A jagged burst polygon around (cx, cy). */
function burstPoints(cx, cy, outer, inner, n = 14) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (i / (n * 2)) * Math.PI * 2 - Math.PI / 2;
    const r = i % 2 ? inner : outer - ((i * 37) % 5) * 6;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const INK = '#0b0d14';

/** Original right-hand illustrations (no publisher art). */
const MOTIFS = {
  mascot: (t) =>
    `<g transform="rotate(7 935 330)"><circle cx="935" cy="330" r="214" fill="${t.accent}" opacity="0.25"/><svg x="745" y="140" width="380" height="380" viewBox="0 0 64 64">${brandMarkInner('thumb')}</svg></g>`,
  results: (t) => `<g transform="translate(935 300) rotate(-6)">
    <polygon points="${burstPoints(0, 0, 250, 170, 16)}" fill="${t.accent}" opacity="0.35"/>
    <path d="M-110 -120C-200 -120-200 20-70 30M110 -120C200 -120 200 20 70 30" fill="none" stroke="${INK}" stroke-width="36" stroke-linecap="round"/>
    <path d="M-110 -120C-200 -120-200 20-70 30M110 -120C200 -120 200 20 70 30" fill="none" stroke="#ffc53d" stroke-width="22" stroke-linecap="round"/>
    <path d="M-120 -160H120V-70C120 20 60 78 0 84C-60 78-120 20-120 -70Z" fill="#ffc53d" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <path d="M-80 -135V-70C-80 -10-50 30-18 48" fill="none" stroke="#fff3b0" stroke-width="16" stroke-linecap="round" opacity="0.8"/>
    <polygon points="${burstPoints(0, -52, 46, 20, 5)}" fill="#ffffff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
    <rect x="-26" y="84" width="52" height="58" fill="#e0a92e" stroke="${INK}" stroke-width="7"/>
    <rect x="-110" y="140" width="220" height="58" rx="12" fill="#2a1f1a" stroke="${INK}" stroke-width="7"/>
    <rect x="-64" y="156" width="128" height="26" rx="5" fill="#ffc53d"/>
    <g fill="#ffffff"><rect x="-210" y="-190" width="14" height="8" transform="rotate(30 -203 -186)"/><rect x="190" y="-170" width="14" height="8" fill="${t.accent}" transform="rotate(-25 197 -166)"/><rect x="200" y="60" width="12" height="7" transform="rotate(50 206 63)"/><rect x="-230" y="80" width="12" height="7" fill="#ffc53d" transform="rotate(-40 -224 83)"/></g>
  </g>`,
  gear: (t) => `<g transform="translate(935 360) rotate(-8)">
    <ellipse cx="0" cy="175" rx="250" ry="26" fill="#000000" opacity="0.35"/>
    <rect x="-225" y="-40" width="450" height="190" rx="34" fill="#20232e" stroke="${INK}" stroke-width="7"/>
    <rect x="-207" y="-26" width="414" height="104" rx="24" fill="${t.accent}"/>
    <rect x="-207" y="-26" width="414" height="22" rx="11" fill="#ffffff" opacity="0.18"/>
    <ellipse cx="-120" cy="22" rx="46" ry="16" fill="${INK}"/>
    <rect x="-128" y="-140" width="16" height="160" rx="6" fill="#c9ccd6" stroke="${INK}" stroke-width="5"/>
    <circle cx="-120" cy="-160" r="52" fill="#e5333d" stroke="${INK}" stroke-width="7"/>
    <circle cx="-138" cy="-178" r="14" fill="#ffffff" opacity="0.7"/>
    ${[0, 1, 2, 3]
      .map(
        (i) =>
          `<circle cx="${10 + i * 52}" cy="${-2 - (i === 0 ? 10 : 0)}" r="20" fill="${['#ffc53d', '#5b9bff', '#ffffff', '#ff6b74'][i]}" stroke="${INK}" stroke-width="5"/><circle cx="${10 + i * 52}" cy="${46 - (i === 0 ? 10 : 0)}" r="20" fill="${['#ff6b74', '#ffffff', '#5b9bff', '#ffc53d'][i]}" stroke="${INK}" stroke-width="5"/>`,
      )
      .join('')}
    <rect x="-190" y="100" width="380" height="34" rx="10" fill="#12141b"/>
  </g>`,
  release: (t) => `<g transform="translate(935 315) rotate(-8)">
    <polygon points="${burstPoints(10, 10, 230, 160, 16)}" fill="${INK}"/>
    <polygon points="${burstPoints(0, 0, 230, 160, 16)}" fill="#ffc53d" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
    <polygon points="${burstPoints(0, 0, 150, 112, 16)}" fill="${t.accent}"/>
    <text x="0" y="48" text-anchor="middle" font-family="Anton" font-size="150" letter-spacing="2" fill="#ffffff" stroke="${INK}" stroke-width="10" stroke-linejoin="round" paint-order="stroke">NEW!</text>
  </g>`,
  // An original angular electric guitar struck by lightning (Guilty Gear's rock theme),
  // drawn here, no publisher art: used when the fan kit is off (e.g. once the site earns money).
  guitar: (t) => `<g transform="translate(950 350)">
    <circle cx="0" cy="-10" r="225" fill="${t.accent}" opacity="0.55"/>
    <circle cx="0" cy="-10" r="225" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.3"/>
    <polygon points="${burstPoints(0, -10, 205, 150, 12)}" fill="${t.glow}" opacity="0.35"/>
    <g transform="rotate(32) scale(0.92)">
      <polygon points="-26,-300 26,-300 44,-372 6,-352 -36,-396" fill="#20232e" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
      <g fill="#c9ccd6" stroke="${INK}" stroke-width="3"><circle cx="-36" cy="-330" r="7"/><circle cx="36" cy="-330" r="7"/><circle cx="-30" cy="-360" r="7"/><circle cx="38" cy="-362" r="7"/></g>
      <rect x="-17" y="-306" width="34" height="300" rx="5" fill="#3a2a22" stroke="${INK}" stroke-width="7"/>
      ${[0, 1, 2, 3, 4, 5, 6]
        .map(
          (i) =>
            `<rect x="-15" y="${-280 + i * 38}" width="30" height="4" fill="#c9ccd6" opacity="0.8"/>`,
        )
        .join('')}
      <polygon points="0,-30 110,-80 176,30 96,78 150,196 0,140 -150,196 -96,78 -176,30 -110,-80" fill="${t.glow}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
      <polygon points="0,-12 92,-56 140,28 74,66 0,40" fill="#ffffff" opacity="0.16"/>
      <rect x="-46" y="20" width="92" height="26" rx="6" fill="${INK}"/>
      <rect x="-46" y="66" width="92" height="26" rx="6" fill="${INK}"/>
      <rect x="-40" y="112" width="80" height="14" rx="4" fill="#c9ccd6" stroke="${INK}" stroke-width="4"/>
      <g stroke="#f4f4f8" stroke-width="1.6" opacity="0.85">${[-9, -5, -1.5, 1.5, 5, 9]
        .map((x) => `<line x1="${x}" y1="-300" x2="${x * 2.2}" y2="118"/>`)
        .join('')}</g>
      <circle cx="120" cy="120" r="13" fill="#c9ccd6" stroke="${INK}" stroke-width="4"/>
    </g>
    <polygon points="-210,-215 -86,-112 -122,-92 -16,-4 -52,10 70,128 -10,-2 26,-16 -92,-104 -56,-122" fill="#ffffff" stroke="${INK}" stroke-width="6" stroke-linejoin="round"/>
    <polygon points="-196,-200 -92,-114 -112,-104 -36,-36" fill="${t.accent}" opacity="0.45"/>
    <g fill="#ffffff" opacity="0.8"><rect x="200" y="-200" width="10" height="10" transform="rotate(45 205 -195)"/><rect x="-232" y="90" width="8" height="8" transform="rotate(45 -228 94)"/><rect x="214" y="120" width="7" height="7" transform="rotate(45 217 123)"/></g>
  </g>`,
  // An original taped fist bursting out of flames (Tekken's Heat and "Iron Fist"), no
  // publisher art.
  fist: (t) => `<g transform="translate(945 335)">
    <polygon points="${burstPoints(0, 0, 250, 175, 14)}" fill="${t.accent}" opacity="0.4"/>
    <path d="M-250 330L-170 190C-230 90-170 0-120 -40C-130 30-90 50-70 30C-110 -60-40 -150 10 -190C0 -120 40 -90 60 -110C60 -170 110 -210 150 -220C120 -150 200 -90 190 0C230 -20 240 -70 230 -100C290 0 250 140 170 190L260 330Z" fill="${t.glow}" opacity="0.9"/>
    <path d="M-180 330L-110 190C-150 120-110 60-80 30C-80 80-50 90-30 70C-50 10 0 -60 30 -90C30 -40 60 -20 80 -40C90 -80 120 -110 140 -120C130 -60 180 -10 160 60C180 50 190 30 190 10C220 80 190 160 130 190L200 330Z" fill="#ffc53d"/>
    <g transform="rotate(-12)">
      <rect x="-70" y="70" width="140" height="150" rx="18" fill="#e9c7a6" stroke="${INK}" stroke-width="8"/>
      ${[0, 1, 2]
        .map(
          (i) =>
            `<rect x="-72" y="${96 + i * 40}" width="144" height="24" fill="#f4f4f8" stroke="${INK}" stroke-width="5"/>`,
        )
        .join('')}
      <rect x="-118" y="-120" width="236" height="200" rx="54" fill="#e9c7a6" stroke="${INK}" stroke-width="8"/>
      ${[0, 1, 2, 3]
        .map(
          (i) =>
            `<rect x="${-112 + i * 56}" y="-150" width="56" height="96" rx="26" fill="#e9c7a6" stroke="${INK}" stroke-width="7"/>`,
        )
        .join('')}
      <path d="M-118 -10C-150 -40-150 -96-104 -100L-30 -96C0 -94 6 -56-24 -50L-70 -44" fill="#e9c7a6" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/>
      <rect x="-104" y="-150" width="208" height="30" fill="#f4f4f8" stroke="${INK}" stroke-width="5" opacity="0.95"/>
      <path d="M-80 20Q0 40 80 20" fill="none" stroke="${INK}" stroke-width="5" opacity="0.35"/>
    </g>
    <g fill="#ffffff" opacity="0.8"><rect x="-240" y="-170" width="10" height="10" transform="rotate(45 -235 -165)"/><rect x="220" y="-210" width="8" height="8" transform="rotate(45 224 -206)"/><rect x="238" y="110" width="7" height="7" transform="rotate(45 241 113)"/></g>
  </g>`,
  // An original spray can with paint splashes (Street Fighter 6's street-art look), no
  // publisher art.
  spray: (t) => `<g transform="translate(940 325)">
    <path d="M-230 -40C-250 -150-120 -240 0 -220C140 -250 250 -140 230 -10C260 110 140 230 10 200C-120 240-250 120-230 -40Z" fill="${t.glow}" opacity="0.85"/>
    <path d="M-170 60C-200 -60-80 -170 40 -150C160 -150 200 -40 170 50C150 140 40 170-40 150C-120 160-150 120-170 60Z" fill="${t.accent}"/>
    ${[
      [-150, 140, 70],
      [-60, 165, 110],
      [60, 160, 80],
      [140, 120, 60],
    ]
      .map(
        ([x, y, h]) =>
          `<rect x="${x - 9}" y="${y - 20}" width="18" height="${h}" rx="9" fill="${t.accent}"/><circle cx="${x}" cy="${y + h - 20}" r="13" fill="${t.accent}"/>`,
      )
      .join('')}
    <g fill="#ffffff"><circle cx="-200" cy="-150" r="10"/><circle cx="210" cy="-170" r="7"/><circle cx="-220" cy="60" r="6"/><circle cx="200" cy="80" r="9"/></g>
    <g transform="rotate(18)">
      <rect x="-58" y="-150" width="116" height="270" rx="22" fill="#20232e" stroke="${INK}" stroke-width="8"/>
      <rect x="-58" y="-60" width="116" height="110" fill="#ffffff" stroke="${INK}" stroke-width="6"/>
      <path d="M-40 -6L-10 -40L10 -14L40 -44" fill="none" stroke="${t.glow}" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M-40 26L40 26" stroke="${t.accent}" stroke-width="10" stroke-linecap="round"/>
      <path d="M-58 -150Q0 -200 58 -150" fill="#c9ccd6" stroke="${INK}" stroke-width="7"/>
      <rect x="-18" y="-206" width="36" height="34" rx="6" fill="#c9ccd6" stroke="${INK}" stroke-width="6"/>
      <rect x="-40" y="-140" width="14" height="250" rx="7" fill="#ffffff" opacity="0.14"/>
    </g>
    <g fill="#ffffff" opacity="0.85">${[0, 1, 2, 3, 4, 5]
      .map((i) => `<circle cx="${-120 - i * 18}" cy="${-150 - (i % 3) * 14}" r="${4 + (i % 3)}"/>`)
      .join('')}</g>
  </g>`,
  // An original low-poly wolf howling at a full moon (no publisher art).
  wolf: (t) => `<g transform="translate(935 330)">
    <circle cx="40" cy="-70" r="215" fill="${t.glow}" opacity="0.9"/>
    <circle cx="40" cy="-70" r="215" fill="none" stroke="#ffffff" stroke-width="3" opacity="0.35"/>
    <circle cx="-30" cy="-140" r="34" fill="#ffffff" opacity="0.14"/>
    <circle cx="110" cy="10" r="22" fill="#ffffff" opacity="0.12"/>
    <polygon points="-150,300 -168,160 -152,40 -118,-40 -104,-82 -122,-205 -58,-124 -34,-222 -8,-132 22,-150 112,-226 144,-240 138,-214 84,-186 72,-172 118,-166 62,-134 36,-114 18,-72 42,-62 16,-24 48,-4 20,38 54,70 42,150 60,300" fill="${INK}" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
    <polygon points="-104,-82 -122,-205 -58,-124" fill="${t.accent}" opacity="0.55"/>
    <polygon points="-58,-124 -34,-222 -8,-132" fill="${t.accent}" opacity="0.7"/>
    <polygon points="-8,-132 22,-150 112,-226 144,-240 138,-214 84,-186 36,-114" fill="${t.accent}" opacity="0.3"/>
    <polygon points="-152,40 -118,-40 -104,-82 -58,-124 36,-114 18,-72" fill="#ffffff" opacity="0.07"/>
    <polygon points="-168,160 -152,40 18,-72 42,-62 16,-24 48,-4 20,38" fill="${t.accent}" opacity="0.16"/>
    <polygon points="4,-150 34,-160 18,-140" fill="#ffffff"/>
    <g fill="#ffffff" opacity="0.8"><rect x="-230" y="-160" width="10" height="10" transform="rotate(45 -225 -155)"/><rect x="210" y="-230" width="8" height="8" transform="rotate(45 214 -226)"/><rect x="230" y="70" width="7" height="7" transform="rotate(45 233 73)"/></g>
  </g>`,
};

/**
 * The thumbnail as SVG.
 * @param {{ title: string, game: string }} post
 * @param {{ artHref?: string, artNotice?: string }} [opts]  artHref: a data: URI of the PNG
 */
export function thumbnailSvg(post, { artHref, artNotice, artFit = 'full' } = {}) {
  const t = THEMES[post.game] ?? FALLBACK;
  const { size, lines } = titleLayout(post.title, 600);
  const titleTop = 196 + size * 0.82;
  const barY = titleTop + (lines.length - 1) * size * 1.02 + 34;
  const label = t.label.toUpperCase();
  const pillW = Math.round(label.length * 14.5 + 56);

  // full: full-body cut-out; bust: waist-up cut-out, standing on the bottom edge;
  // scene: a rectangular picture, shown as a tilted framed print.
  const ART_FIGURES = {
    full: () =>
      `<image href="${artHref}" x="560" y="-70" width="760" height="760" preserveAspectRatio="xMidYMid meet"/>`,
    tall: () =>
      `<image href="${artHref}" x="620" y="14" width="640" height="660" preserveAspectRatio="xMidYMin meet"/>`,
    bust: () =>
      `<image href="${artHref}" x="700" y="0" width="480" height="630" preserveAspectRatio="xMidYMax meet"/>`,
    scene: () => `<g transform="rotate(4 940 300)">
    <clipPath id="scene-clip"><rect x="760" y="50" width="360" height="456" rx="18"/></clipPath>
    <rect x="748" y="38" width="384" height="480" rx="26" fill="#ffffff"/>
    <image href="${artHref}" x="760" y="50" width="360" height="456" preserveAspectRatio="xMidYMid slice" clip-path="url(#scene-clip)"/>
  </g>`,
  };
  const figure = artHref ? (ART_FIGURES[artFit] ?? ART_FIGURES.full)() : MOTIFS[thumbKind(post)](t);

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${THUMB_WIDTH}" height="${THUMB_HEIGHT}" viewBox="0 0 ${THUMB_WIDTH} ${THUMB_HEIGHT}">
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="${t.glow}" stop-opacity="0.75"/><stop offset="0.55" stop-color="${t.accent}" stop-opacity="0.35"/><stop offset="1" stop-color="${t.accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="scrim" x1="0" x2="1" y1="0" y2="0"><stop offset="0" stop-color="${t.bg}" stop-opacity="0.96"/><stop offset="0.55" stop-color="${t.bg}" stop-opacity="0.82"/><stop offset="1" stop-color="${t.bg}" stop-opacity="0"/></linearGradient>
    <pattern id="dots" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.6" fill="#ffffff" opacity="0.09"/></pattern>
  </defs>
  <rect width="100%" height="100%" fill="${t.bg}"/>
  <polygon points="640,0 1200,0 1200,630 470,630" fill="${t.accent}" opacity="0.16"/>
  <polygon points="760,0 800,0 630,630 590,630" fill="${t.accent}" opacity="0.35"/>
  <circle cx="940" cy="330" r="420" fill="url(#glow)"/>
  <text x="1190" y="610" text-anchor="end" font-family="Anton" font-size="330" fill="none" stroke="#ffffff" stroke-width="2.5" opacity="0.1">${xml(t.mark)}</text>
  ${speedLines('#ffffff')}
  ${figure}
  <rect width="760" height="630" fill="url(#scrim)"/>
  <rect width="560" height="630" fill="url(#dots)"/>
  <rect x="60" y="78" width="${pillW}" height="44" rx="22" fill="${t.accent}"/>
  <text x="88" y="108" font-family="Inter" font-weight="700" font-size="20" letter-spacing="3" fill="#ffffff">${xml(label)}</text>
  ${lines
    .map(
      (l, i) =>
        `<text x="60" y="${Math.round(titleTop + i * size * 1.02)}" font-family="Anton" font-size="${size}" letter-spacing="1" fill="#ffffff">${xml(l)}</text>`,
    )
    .join('\n  ')}
  <rect x="62" y="${Math.round(barY)}" width="120" height="8" rx="4" fill="${t.accent}"/>
  ${
    artHref || thumbKind(post) !== 'mascot'
      ? `<svg x="60" y="530" width="56" height="56" viewBox="0 0 64 64">${brandMarkInner('thumbmark')}</svg>
  <text x="130" y="572" font-family="Anton" font-size="40" letter-spacing="1"><tspan fill="#ffffff">WHIFF</tspan><tspan fill="${t.accent}">MANIA</tspan></text>`
      : `<text x="60" y="572" font-family="Anton" font-size="40" letter-spacing="1"><tspan fill="#ffffff">WHIFF</tspan><tspan fill="${t.accent}">MANIA</tspan></text>`
  }
  ${artNotice ? `<rect x="${Math.round(1192 - artNotice.length * 10.4)}" y="590" width="${Math.round(artNotice.length * 10.4 + 8)}" height="30" rx="6" fill="${t.bg}" opacity="0.72"/><text x="1180" y="612" text-anchor="end" font-family="Inter" font-weight="600" font-size="17" fill="#ffffff" opacity="0.9">${xml(artNotice)}</text>` : ''}
  <rect y="${THUMB_HEIGHT - 10}" width="${THUMB_WIDTH}" height="10" fill="${t.accent}"/>
</svg>`;
}

/** The fan-kit PNG, resized, as a data: URI for the SVG. */
/** A character page portrait: the render itself, transparent, at most 820px tall. */
export function renderPortrait(file) {
  // Trim the empty transparent margin some kits add, so every character fills the frame.
  return sharp(readFileSync(join(KIT_DIR, file)))
    .trim({ threshold: 1 })
    .resize(820, 820, { fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 84, alphaQuality: 92 })
    .toBuffer();
}

const artCache = new Map();
function artDataUri(file) {
  // Each character appears on many thumbnails: resize it once per build.
  if (!artCache.has(file)) {
    artCache.set(
      file,
      sharp(readFileSync(join(KIT_DIR, file)))
        .resize(900, 900, { fit: 'inside' })
        .png({ compressionLevel: 1 })
        .toBuffer()
        .then((png) => `data:image/png;base64,${png.toString('base64')}`),
    );
  }
  return artCache.get(file);
}

/**
 * Render a post's thumbnail: { jpg } for sharing, { webp, webpSmall, webp400, webp800 } for the site.
 * @param {{ title: string, game: string, art?: { file: string, kit: { notice: string } } | null }} post
 */
export async function renderThumbnail(post, { jpg = true, webp = true } = {}) {
  const opts = post.art
    ? {
        artHref: await artDataUri(post.art.file),
        artNotice: post.art.kit.notice,
        artFit: post.art.fit,
      }
    : {};
  const png = new Resvg(thumbnailSvg(post, opts), {
    fitTo: { mode: 'width', value: THUMB_WIDTH },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Inter' },
  })
    .render()
    .asPng();
  const image = sharp(png);
  return {
    jpg: jpg ? await image.clone().jpeg({ quality: 84, mozjpeg: true }).toBuffer() : null,
    webp: webp ? await image.clone().webp({ quality: 80 }).toBuffer() : null,
    webpSmall: webp
      ? await image.clone().resize(THUMB_SMALL).webp({ quality: 78 }).toBuffer()
      : null,
    webp400: webp ? await image.clone().resize(400).webp({ quality: 78 }).toBuffer() : null,
    webp800: webp ? await image.clone().resize(800).webp({ quality: 78 }).toBuffer() : null,
  };
}

export { postThumbPaths } from './thumb-paths.js';
