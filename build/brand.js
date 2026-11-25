/**
 * The Whiffmania logo: a fighting-game player tearing his hair out on the main stage after
 * a loss (K.O. lettering, the winners' confetti, a fan filming it). One source for the
 * header, the favicon, the app icons, the default share image and the share cards.
 *
 * Everything is plain SVG shapes with presentation attributes (no fonts, no style
 * attributes), so it works inline under the strict CSP and renders the same in resvg.
 */

export const TAGLINE = 'We whiffed so you don’t have to';

const C = {
  stage: '#3a1f5c',
  skin: '#f2c19a',
  band: '#e5333d',
  jersey: '#1c5fb8',
  ink: '#0b0d14',
  hair: '#2a1f1a',
};

/** "K.O." drawn as shapes (comic lettering without a font file). */
const KO_SHAPES =
  '<polygon points="2.5,4.5 4.9,4.5 4.9,7.6 7.2,4.5 9.9,4.5 6.8,8.4 10.1,13 7.3,13 4.9,9.6 4.9,13 2.5,13"/>' +
  '<rect x="10.6" y="11.1" width="1.9" height="1.9"/>' +
  '<path fill-rule="evenodd" d="M15.6 4.5h1.4a2.6 2.6 0 0 1 2.6 2.6v3.3a2.6 2.6 0 0 1-2.6 2.6h-1.4a2.6 2.6 0 0 1-2.6-2.6v-3.3a2.6 2.6 0 0 1 2.6-2.6zM16.3 6.9a.9.9 0 0 0-.9.9v1.9a.9.9 0 0 0 1.8 0v-1.9a.9.9 0 0 0-.9-.9z"/>' +
  '<rect x="20.2" y="11.1" width="1.9" height="1.9"/>';

const CONFETTI = [
  [52, 5, 2.2, 1.2, '#ffc53d', 30],
  [57.5, 13, 2.2, 1.2, '#5b9bff', -25],
  [47, 11, 2, 1.1, '#ffffff', 60],
  [55, 22, 2.2, 1.2, '#ff8a1f', 15],
  [60, 30, 2, 1.1, '#ffc53d', -40],
  [3, 24, 2.2, 1.2, '#5b9bff', 35],
  [8.5, 18, 2, 1.1, '#ffffff', -20],
  [1, 30, 2.2, 1.2, '#ff8a1f', 50],
  [26, 4, 2, 1.1, '#5b9bff', -30],
  [37, 5.5, 2.2, 1.2, '#ffc53d', 20],
]
  .map(
    ([x, y, w, h, fill, r]) =>
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" transform="rotate(${r} ${x + w / 2} ${y + h / 2})"/>`,
  )
  .join('');

const FIST = (x) =>
  `<path d="M${x - 4.7} 22.8q0-2.5 2.3-2.5q1.1-1.3 2.2 0q1.1-1.3 2.2 0q1.1-1.3 2.3.2q2 .3 2 2.6v5.4q0 3.1-3.2 3.1h-4.6q-3.2 0-3.2-3.1z" fill="${C.skin}" stroke="${C.ink}" stroke-width="0.9" stroke-linejoin="round"/>`;

/**
 * The full logo as SVG elements in a 64×64 box (wrap in <svg viewBox="0 0 64 64">).
 * @param {string} id  unique id prefix (for the rounded-corner clip path)
 * @param {{ rounded?: boolean }} [options]  rounded=false fills the whole square (maskable icon)
 */
export function brandMarkInner(id = 'wm', { rounded = true } = {}) {
  const clip = `${id}-clip`;
  const radius = rounded ? 15 : 0;
  return `<defs><clipPath id="${clip}"><rect width="64" height="64" rx="${radius}"/></clipPath></defs>
<g clip-path="url(#${clip})">
<rect width="64" height="64" fill="${C.stage}"/>
<ellipse cx="32" cy="40" rx="26" ry="22" fill="#ffffff" opacity="0.07"/>
<path d="M-2 0H12L33 64H9Z" fill="#d9ccff" opacity="0.16"/>
<path d="M66 0H52L31 64H55Z" fill="#d9ccff" opacity="0.16"/>
<g transform="rotate(-12 2.5 13)"><g fill="#12141b" stroke="#12141b" stroke-width="2.6" stroke-linejoin="round">${KO_SHAPES}</g><g fill="#ffc53d">${KO_SHAPES}</g></g>
${CONFETTI}
<g fill="#1a0f2a"><circle cx="1.5" cy="55.5" r="3.6"/><circle cx="8" cy="57" r="3.4"/><circle cx="56" cy="57" r="3.4"/><circle cx="62.5" cy="55.5" r="3.6"/><rect y="58" width="64" height="6"/></g>
<path d="M58.6 54.5l1.2-6.5" stroke="#1a0f2a" stroke-width="1.6" stroke-linecap="round"/>
<rect x="59" y="46.4" width="1.8" height="2.6" rx="0.4" fill="#cfe3ff" transform="rotate(10 60 47.7)"/>
<path d="M12 58Q3 46 6 37Q9 27 18.5 23.5M52 58Q61 46 58 37Q55 27 45.5 23.5" fill="none" stroke="${C.ink}" stroke-width="6.4" stroke-linecap="round"/>
<path d="M12 58Q3 46 6 37Q9 27 18.5 23.5M52 58Q61 46 58 37Q55 27 45.5 23.5" fill="none" stroke="${C.skin}" stroke-width="4.6" stroke-linecap="round"/>
<path d="M58.8 47Q59.8 41 58.4 36.6" fill="none" stroke="#000000" stroke-width="1.4" stroke-linecap="round" opacity="0.12"/>
<path d="M13.5 61Q8 56 6.6 50.5M50.5 61Q56 56 57.4 50.5" fill="none" stroke="${C.ink}" stroke-width="9.2" stroke-linecap="round"/>
<path d="M13.5 61Q8 56 6.6 50.5M50.5 61Q56 56 57.4 50.5" fill="none" stroke="${C.jersey}" stroke-width="7.4" stroke-linecap="round"/>
<path d="M5 64C7 55 17 51.5 24 50.5H40C47 51.5 57 55 59 64Z" fill="${C.jersey}" stroke="${C.ink}" stroke-width="1"/>
<path d="M40 50.5C47 51.5 57 55 59 64H50C50 58 46 53 40 50.5Z" fill="#000000" opacity="0.14"/>
<path d="M8.6 56.6l4.6-2.6M55.4 56.6l-4.6-2.6" stroke="#ffffff" stroke-width="1.1" stroke-linecap="round" opacity="0.85"/>
<rect x="27.6" y="44" width="8.8" height="8" fill="#d99d74"/>
<path d="M26 50.5 32 57 38 50.5" fill="none" stroke="#ffffff" stroke-width="1.8" stroke-linejoin="round"/>
<path d="M19.6 33C19.6 24 25 21.5 32 21.5C39 21.5 44.4 24 44.4 33C44.4 41 41 47.5 35.5 49.2C33.2 49.9 30.8 49.9 28.5 49.2C23 47.5 19.6 41 19.6 33Z" fill="${C.skin}" stroke="${C.ink}" stroke-width="1"/>
<path d="M44.4 33C44.4 41 41 47.5 35.5 49.2C39.4 45.4 41.4 40 41.6 33.6Z" fill="#000000" opacity="0.1"/>
<path d="M19.4 32.6 15 21 21 24.5 20 13 26.5 20.5 29.5 10.5 33 19 39 11 39.5 20.5 46.5 14 43.8 24.5 49 22 44.6 32.6Q32 23.6 19.4 32.6Z" fill="${C.hair}" stroke="${C.ink}" stroke-width="1" stroke-linejoin="round"/>
<path d="M24 21.5l-1.6-4.6M29.4 19.2l.2-5M35.6 18.6l1.6-4.4" stroke="#5a4636" stroke-width="0.8" stroke-linecap="round"/>
<path d="M19.6 28.8Q32 24.2 44.4 28.8V31.8Q32 27.2 19.6 31.8Z" fill="${C.band}" stroke="${C.ink}" stroke-width="0.9" stroke-linejoin="round"/>
<path d="M21 29.6Q32 25.8 43 29.6" fill="none" stroke="#ffffff" stroke-width="0.5" opacity="0.45"/>
<path d="M30.4 15.4q1.3 1.3 0 2.6M34.4 15.4q-1.3 1.3 0 2.6M31.1 14.7q1.3 1.3 2.6 0M31.1 18.7q1.3-1.3 2.6 0" fill="none" stroke="#ff4d4d" stroke-width="1" stroke-linecap="round"/>
<path d="M21.6 14.6l-2.6-6.2M24 13.2l-.4-7.2M26.4 13.6l1.9-6.2M42.4 14.6l2.6-6.2M40 13.2l.4-7.2M37.6 13.6l-1.9-6.2" stroke="${C.hair}" stroke-width="1.6" stroke-linecap="round"/>
<path d="M7.5 10q1.7-1.9 3.6-.6M54.4 9.2q1.9-1.3 3.4.4M21.4 8.2q1.3-1.7 3-.8" fill="none" stroke="${C.hair}" stroke-width="0.8" stroke-linecap="round"/>
<g transform="translate(5.5 -7) rotate(30 16 25.5)">${FIST(16)}<path d="M13.6 20.6v2.8M15.8 20.4v3M18 20.6v2.8M11.8 26.4q3.6-.8 6 1.2" fill="none" stroke="${C.ink}" stroke-width="0.6" stroke-linecap="round"/></g>
<g transform="translate(-5.5 -7) rotate(-30 48 25.5)">${FIST(47.4)}<path d="M46 20.6v2.8M48.2 20.4v3M50.4 20.6v2.8M52.2 26.4q-3.6-.8-6 1.2" fill="none" stroke="${C.ink}" stroke-width="0.6" stroke-linecap="round"/></g>
<path d="M22.3 31.4L30.3 34.3L29.7 35.6L22 32.9ZM41.7 31.4L33.7 34.3L34.3 35.6L42 32.9Z" fill="${C.ink}"/>
<path d="M31.2 32.6v1.7M32.8 32.6v1.7" stroke="${C.ink}" stroke-width="0.5" stroke-linecap="round" opacity="0.5"/>
<path d="M24 37l4.6 1.6-4.6 1.7M40 37l-4.6 1.6 4.6 1.7" fill="none" stroke="${C.ink}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M22.6 38.2l-1 .3M22.8 39.6l-1 .5M41.4 38.2l1 .3M41.2 39.6l1 .5" stroke="${C.ink}" stroke-width="0.5" stroke-linecap="round" opacity="0.6"/>
<path d="M32.3 38.6q1.5 2.4-.4 3.2h-1" fill="none" stroke="${C.ink}" stroke-width="0.7" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M25.8 43.6Q32 41.8 38.2 43.6L37.1 47.6Q32 46.4 26.9 47.6Z" fill="#ffffff" stroke="${C.ink}" stroke-width="1" stroke-linejoin="round"/>
<path d="M26.4 45.6Q32 44.2 37.6 45.6M29.2 43v4.1M32 42.6v4M34.8 43v4.1" fill="none" stroke="${C.ink}" stroke-width="0.5"/>
<rect x="37.9" y="40.3" width="5.4" height="2.3" rx="1" fill="#f7e1c4" stroke="${C.ink}" stroke-width="0.5" transform="rotate(-18 40.6 41.4)"/>
</g>`;
}

/** The simplified logo for tiny sizes (16–32 px favicon): face, hair, fists, grimace. */
export function brandMarkSmallInner(id = 'wms') {
  const clip = `${id}-clip`;
  return `<defs><clipPath id="${clip}"><rect width="64" height="64" rx="15"/></clipPath></defs>
<g clip-path="url(#${clip})">
<rect width="64" height="64" fill="${C.stage}"/>
<path d="M5 64C7 55 17 51 24 50H40C47 51 57 55 59 64Z" fill="${C.jersey}"/>
<path d="M18 34C18 24 24 21 32 21C40 21 46 24 46 34C46 44 40 52 32 52C24 52 18 44 18 34Z" fill="${C.skin}"/>
<path d="M18 34 14 16 24 22 32 8 40 22 50 16 46 34Q32 24 18 34Z" fill="${C.hair}"/>
<path d="M12 60Q2 46 8 34Q12 26 18 22M52 60Q62 46 56 34Q52 26 46 22" fill="none" stroke="${C.skin}" stroke-width="6" stroke-linecap="round"/>
<rect x="13" y="9" width="13" height="13" rx="5" fill="${C.skin}" transform="rotate(30 19.5 15.5)"/>
<rect x="38" y="9" width="13" height="13" rx="5" fill="${C.skin}" transform="rotate(-30 44.5 15.5)"/>
<path d="M21 34l8 3.5M43 34l-8 3.5" stroke="${C.ink}" stroke-width="3.5" stroke-linecap="round"/>
<rect x="24" y="43" width="16" height="6" rx="2.5" fill="#ffffff"/>
</g>`;
}

/** A standalone SVG document. */
export const svgDoc = (inner, size = 64) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">${inner}</svg>`;

/** The header logo (inline, decorative: the link carries the accessible name). */
export const headerMark = () =>
  `<svg class="brand-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">${brandMarkInner('hdr')}</svg>`;
