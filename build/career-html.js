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

const DAY_MS = 86_400_000;
const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * The hand-checked bracket placement a start.gg finish is the same result as, or null:
 * same game and place, and either the names overlap within 4 days or the dates are within
 * 2 days with matching entrant counts (start.gg's "TGU 2026" is our "Thaiger Uppercut 2026"). Used so both tables on a
 * player page name the event the same way and nobody counts it twice.
 */
export function curatedMatch(finish, placements = []) {
  const days = (p) => Math.abs(Date.parse(p.sortDate) - Date.parse(finish.date)) / DAY_MS;
  const same = placements.filter(
    (p) => p.game === finish.game && String(p.place) === String(finish.placement) && p.sortDate,
  );
  const named = same.filter(
    (p) =>
      (norm(p.event).includes(norm(finish.tournament)) ||
        norm(finish.tournament).includes(norm(p.event))) &&
      days(p) <= 4,
  );
  // Dates alone could catch a side event that weekend, so the entrant counts must agree too.
  const sized = (p) =>
    Number.isInteger(p.entrants) &&
    Number.isInteger(finish.entrants) &&
    Math.abs(p.entrants - finish.entrants) <= 0.1 * Math.max(p.entrants, finish.entrants);
  return named[0] ?? same.find((p) => days(p) <= 2 && sized(p)) ?? null;
}

/** Every top-8 finish for a player (newest first), or [] when there's no history. */
export function careerFinishes(player, games, readCache = readCacheFile) {
  const id = player?.career?.startggPlayerId;
  if (!id || !/^\d+$/.test(String(id))) return [];
  const cache = readCache(String(id));
  if (!cache) return [];
  const titles = titleIndex(games);
  const names = new Map(titles.order.map((t) => [t.short, t.name]));
  return summariseCareer(cache, titles, new Set(), { highlights: Infinity }).highlights.map((r) => {
    const match = curatedMatch(r, player.placements);
    return {
      ...r,
      titleName: names.get(r.short) ?? r.short,
      ...(match && norm(match.event) !== norm(r.tournament)
        ? { tournament: match.event, startggName: r.tournament }
        : {}),
    };
  });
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
  const alias = r.startggName
    ? `<span class="muted small"> · "${esc(r.startggName)}" on start.gg</span>`
    : '';
  return `<tr class="result-row${r.placement === 1 ? ' is-title' : ''}">
<td class="result-place" data-label="Place">${ordinal(r.placement)}</td>
<td data-label="Tournament">${tournament}${date}${online}${alias}</td>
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
