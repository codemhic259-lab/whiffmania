/**
 * Regenerates the logo files in public/ from build/brand.js:
 *   favicon.svg, icons/icon-192.png, icons/icon-512.png, icons/icon-maskable-512.png,
 *   icons/apple-touch-icon.png and the default share image og-image.png.
 * Run after changing the logo: `node scripts/make-brand-assets.mjs`, then commit the files.
 */
import { writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { TAGLINE, brandMarkInner, brandMarkSmallInner, svgDoc } from '../build/brand.js';
import { FONT_FILES } from '../build/share-cards.js';

const STAGE = '#3a1f5c';

async function png(svg, width, file) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: width },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Inter' },
  });
  const out = await sharp(resvg.render().asPng()).png({ compressionLevel: 9 }).toBuffer();
  writeFileSync(file, out);
  console.log(`${file}: ${out.length} bytes`);
}

// Favicon: the simplified mark reads at 16 px.
writeFileSync('public/favicon.svg', `${svgDoc(brandMarkSmallInner('fav'))}\n`);

// App icons. "any" icons keep the rounded tile; iOS and maskable icons are full squares
// (the OS applies its own mask), the maskable one with the art inside the 80% safe zone.
await png(svgDoc(brandMarkInner('i')), 192, 'public/icons/icon-192.png');
await png(svgDoc(brandMarkInner('i')), 512, 'public/icons/icon-512.png');
await png(
  svgDoc(brandMarkInner('a', { rounded: false })),
  180,
  'public/icons/apple-touch-icon.png',
);
await png(
  svgDoc(
    `<rect width="64" height="64" fill="${STAGE}"/><g transform="translate(6.4 6.4) scale(0.8)">${brandMarkInner('m', { rounded: false })}</g>`,
  ),
  512,
  'public/icons/icon-maskable-512.png',
);

// Default share image (1200×630).
const bar = ['#d1202b', '#c27803', '#1c5fb8', '#7c3aed']
  .map((c, i) => `<rect x="${i * 300}" y="616" width="300" height="14" fill="${c}"/>`)
  .join('');
const og = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#ffffff"/>
  <svg x="80" y="135" width="340" height="340" viewBox="0 0 64 64">${brandMarkInner('og')}</svg>
  <text x="480" y="318" font-family="Anton" font-size="118" letter-spacing="2"><tspan fill="#12141b">WHIFF</tspan><tspan fill="#d1202b">MANIA</tspan></text>
  <text x="484" y="372" font-family="Inter" font-weight="600" font-size="23" letter-spacing="4" fill="#566072">${TAGLINE.toUpperCase().replace('’', '&#8217;')}</text>
  <text x="484" y="440" font-family="Inter" font-size="24" fill="#12141b">Tekken 8 · Street Fighter 6 · Fatal Fury · Guilty Gear Strive</text>
  ${bar}
</svg>`;
await png(og, 1200, 'public/og-image.png');
