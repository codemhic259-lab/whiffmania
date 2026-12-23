/**
 * A short, dated promo line (src/data/promo.json: { text, path, until }) shown under every
 * blog post and on the tier lists until `until`. The site rebuilds every day, so the line
 * disappears by itself once that date passes. Leave the file out, or let `until` pass, to
 * show nothing.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { escapeHtml as esc } from './blog.js';

export function loadPromo(
  file = join(dirname(fileURLToPath(import.meta.url)), '../src/data/promo.json'),
) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
}

/** The promo line, or '' when there is none, it has expired, or this page is its target. */
export function promoHtml(promo, { self = '', now = Date.now() } = {}) {
  if (!promo?.text || !promo?.path || !promo?.until) return '';
  if (now >= Date.parse(promo.until) || self === promo.path) return '';
  return `<p class="source-line post-promo"><a class="text-link" href="${esc(promo.path)}">${esc(promo.text)} →</a></p>`;
}
