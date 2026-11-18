/**
 * Copies the flag SVGs for every country used by players (curated src/data/players.json
 * plus start.gg profile countries in src/data/players.startgg.json) from the flag-icons
 * package (MIT) into public/flags/, so only the flags we use are deployed.
 * Runs in the Netlify build after the start.gg fetch; locally:  npm run flags
 */
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => JSON.parse(readFileSync(join(root, file), 'utf8'));
const curated = read('src/data/players.json');
const startgg = read('src/data/players.startgg.json').players ?? [];
const src = join(root, 'node_modules/flag-icons/flags/4x3');
const out = join(root, 'public/flags');

const codes = [...new Set([...curated, ...startgg].map((p) => p.country).filter(Boolean))]
  .map((c) => String(c).toLowerCase())
  .filter((code) => {
    if (!/^[a-z]{2}$/.test(code)) throw new Error(`Invalid country code: ${code}`);
    if (existsSync(join(src, `${code}.svg`))) return true;
    console.warn(`[flags] No flag for "${code}", skipped`);
    return false;
  })
  .sort();

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) {
  if (!codes.includes(f.replace('.svg', ''))) rmSync(join(out, f));
}
for (const code of codes) copyFileSync(join(src, `${code}.svg`), join(out, `${code}.svg`));
console.log(`[flags] ${codes.length} flags in public/flags: ${codes.join(', ')}`);
