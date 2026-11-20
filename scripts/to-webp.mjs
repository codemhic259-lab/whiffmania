/**
 * Convert images to WebP for the site:  npm run images -- public/players/photos/x.jpg …
 *
 * Writes x.webp next to each input (quality 80, metadata stripped) and prints the sizes.
 * Pages should reference the .webp. Keep the original only where WebP isn't accepted:
 * blog photos keep their .jpg as the social share image (some apps, e.g. LinkedIn, don't
 * show WebP previews); app icons and og-image.png stay PNG.
 */
import { stat } from 'node:fs/promises';
import sharp from 'sharp';

export const SMALL_WIDTH = 800;
const files = process.argv.slice(2);
if (!files.length) {
  console.error('Usage: npm run images -- <image.jpg|png> [...]');
  process.exit(1);
}

for (const file of files) {
  if (!/\.(jpe?g|png)$/i.test(file)) {
    console.error(`skip ${file} (not a JPEG or PNG)`);
    continue;
  }
  const out = file.replace(/\.(jpe?g|png)$/i, '.webp');
  const info = await sharp(file).webp({ quality: 80, effort: 6 }).toFile(out);
  const before = (await stat(file)).size;
  console.log(
    `${out}  ${info.width}x${info.height}  ${Math.round(before / 1024)} KB → ${Math.round(info.size / 1024)} KB`,
  );
  // Wide photos also get an 800px copy for phones and cards (used through srcset).
  if (info.width > SMALL_WIDTH) {
    const small = out.replace(/\.webp$/, `-${SMALL_WIDTH}w.webp`);
    const s = await sharp(file)
      .resize({ width: SMALL_WIDTH })
      .webp({ quality: 78, effort: 6 })
      .toFile(small);
    console.log(`${small}  ${s.width}x${s.height}  ${Math.round(s.size / 1024)} KB`);
  }
}
