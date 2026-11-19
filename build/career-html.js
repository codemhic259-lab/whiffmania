/**
 * "Career top-8 finishes" for player profiles, rendered to static HTML at build time from
 * the committed start.gg history (data/startgg-cache/<playerId>.json).
 *
 * Built here, not in the browser, because a busy player has hundreds of top-8s: the full
 * list is part of the page (good for search and readers) without shipping it as data to
 * every visitor. The newest ones show first; the rest sit in a <details> toggle, which
 * needs no JavaScript.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { summariseCareer, titleIndex } from '../scripts/startgg/career.js';
import { escapeHtml as esc } from './blog.js';

const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'startgg-cache');
export const VISIBLE_FINISHES = 20;

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});

const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  return `${n}${s[(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10] ?? 'th'}`;
};

/** Every top-8 finish for a player (newest first), or [] when there's no history. */
export function careerFinishes(player, games, readCache = readCacheFile) {
  const id = player?.career?.startggPlayerId;
  if (!id || !/^\d+$/.test(String(id))) return [];
  const cache = readCache(String(id));
  if (!cache) return [];
  const titles = titleIndex(games);
  const names = new Map(titles.order.map((t) => [t.short, t.name]));
  return summariseCareer(cache, titles, new Set(), { highlights: Infinity }).highlights.map(
    (r) => ({ ...r, titleName: names.get(r.short) ?? r.short }),
  );
}

function readCacheFile(id) {
  try {
    return JSON.parse(readFileSync(join(CACHE_DIR, `${id}.json`), 'utf8'));
  } catch {
    return null;
  }
}

const row = (r) => {
  const tournament = r.url
    ? `<a class="text-link" href="${esc(r.url)}" rel="noopener">${esc(r.tournament || 'Event')}</a>`
    : esc(r.tournament || 'Event');
  const date = r.date
    ? `<span class="muted small"> · <time datetime="${esc(r.date)}">${dateFmt.format(new Date(r.date))}</time></span>`
    : '';
  const online = r.online ? '<span class="muted small"> · Online</span>' : '';
  return `<tr class="result-row${r.placement === 1 ? ' is-title' : ''}">
<td class="result-place" data-label="Place">${ordinal(r.placement)}</td>
<td data-label="Tournament">${tournament}${date}${online}</td>
<td data-label="Game"><span class="game-tag" title="${esc(r.titleName)}" data-game-tag="${esc(r.game)}">${esc(r.short)}</span></td>
<td data-label="Entrants" class="muted">${Number.isInteger(r.entrants) ? `${r.entrants.toLocaleString('en-US')} entrants` : '—'}</td>
</tr>`;
};

const table = (rows, caption) => `<div class="card table-card">
<table class="results-table">
<caption class="visually-hidden">${esc(caption)}</caption>
<thead><tr><th scope="col">Place</th><th scope="col">Tournament</th><th scope="col">Game</th><th scope="col">Entrants</th></tr></thead>
<tbody>${rows.map(row).join('')}</tbody>
</table>
</div>`;

/** The whole section, or '' when the player has no start.gg top-8s. */
export function careerFinishesSection(player, games, readCache) {
  const finishes = careerFinishes(player, games, readCache);
  if (!finishes.length) return '';
  const recent = finishes.slice(0, VISIBLE_FINISHES);
  const older = finishes.slice(VISIBLE_FINISHES);
  const titles = finishes.filter((f) => f.placement === 1).length;
  return `<section class="section" aria-labelledby="career-results-title">
        <div class="container">
          <header class="section-head">
            <h2 id="career-results-title">Career top-8 finishes</h2>
          </header>
          <p class="career-intro muted">${finishes.length.toLocaleString('en-US')} top-8 finishes on start.gg, ${titles.toLocaleString('en-US')} of them wins, newest first.</p>
          ${table(recent, `${player.name}: latest top-8 finishes on start.gg`)}
          ${
            older.length
              ? `<details class="older-finishes">
            <summary class="btn btn-ghost">Show ${older.length.toLocaleString('en-US')} older finishes</summary>
            ${table(older, `${player.name}: older top-8 finishes on start.gg`)}
          </details>`
              : ''
          }
        </div>
      </section>`;
}
