/**
 * Copies the flag SVGs for every country used in src/data/players.json from the
 * flag-icons package (MIT) into public/flags/, so only the flags we use are deployed.
 * Run after adding a player country:  npm run flags
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const players = JSON.parse(readFileSync(join(root, 'src/data/players.json'), 'utf8'));
const codes = [...new Set(players.map((p) => p.country).filter(Boolean))].map((c) =>
  c.toLowerCase(),
);
const src = join(root, 'node_modules/flag-icons/flags/4x3');
const out = join(root, 'public/flags');

mkdirSync(out, { recursive: true });
for (const f of readdirSync(out)) {
  if (!codes.includes(f.replace('.svg', ''))) rmSync(join(out, f));
}
for (const code of codes) {
  if (!/^[a-z]{2}$/.test(code)) throw new Error(`Invalid country code: ${code}`);
  copyFileSync(join(src, `${code}.svg`), join(out, `${code}.svg`));
}
console.log(`[flags] ${codes.length} flags in public/flags: ${codes.join(', ')}`);
