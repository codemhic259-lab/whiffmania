/**
 * Tournament tier lists: which characters are winning at major offline events.
 *
 * Built from the committed start.gg history of every profiled player
 * (data/startgg-cache/<playerId>.json):
 *   - events: [eventId, titleShort, placement, entrants, date, online, name, slug]
 *   - sets:   [setId, titleShort, won, opponent, year, picks?] where picks are the
 *             player's characters in that set as [[name, games], …] when start.gg has them
 *
 * A top-8 finish counts when the event is offline, has MIN_ENTRANTS+ entrants and ended
 * within the last WINDOW_DAYS. It is credited to the character the player used most in
 * that year's character-tagged sets (falling back to the year before). Tiers come from each
 * character's share of all credited top-8 finishes, so the rules are simple to state and
 * check. This measures results, not strength in a vacuum: a character with one great
 * player ranks on that player's results, which the page makes visible.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CACHE_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'startgg-cache');

export const WINDOW_DAYS = 365;
export const MIN_ENTRANTS = 64;
/** Tier → minimum share of all credited top-8 finishes. */
export const TIERS = [
  ['S', 0.1],
  ['A', 0.05],
  ['B', 0.025],
  ['C', 0],
];

/** Every cached player history (skips the README and anything unreadable). */
export function readCaches(dir = CACHE_DIR) {
  let files;
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  } catch {
    return [];
  }
  return files.flatMap((f) => {
    try {
      return [JSON.parse(readFileSync(join(dir, f), 'utf8'))];
    } catch {
      return [];
    }
  });
}

const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

/** The character a player used most in `title` in `year` (or the year before), or null. */
export function mainCharacter(cache, title, year) {
  const totals = new Map();
  for (const want of [year, year - 1]) {
    for (const s of cache.sets ?? []) {
      if (s[1] !== title || s[4] !== want) continue;
      for (const [name, games] of s[5] ?? []) totals.set(name, (totals.get(name) ?? 0) + games);
    }
    if (totals.size) break;
  }
  if (!totals.size) return null;
  return [...totals].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}

const tierFor = (share) => TIERS.find(([, min]) => share >= min)[0];

/**
 * @param {Array} caches  readCaches() output
 * @param {string} title  start.gg title code of the game's current version ("T8")
 * @param {{ now?: number, windowDays?: number, minEntrants?: number }} [opts]
 */
export function tierList(
  caches,
  title,
  { now = Date.now(), windowDays = WINDOW_DAYS, minEntrants = MIN_ENTRANTS } = {},
) {
  const since = isoDay(now - windowDays * DAY_MS);
  const until = isoDay(now);
  const byChar = new Map();
  const events = new Set();
  const credited = new Set();
  let total = 0;
  let uncredited = 0;
  for (const cache of caches) {
    for (const [eventId, t, place, entrants, date, online] of cache.events ?? []) {
      if (t !== title || online || !(entrants >= minEntrants) || !(place <= 8)) continue;
      if (!date || date < since || date > until) continue;
      const name = mainCharacter(cache, title, Number(date.slice(0, 4)));
      if (!name) {
        uncredited += 1;
        continue;
      }
      const row = byChar.get(name) ?? { name, top8: 0, wins: 0, players: new Map() };
      row.top8 += 1;
      if (place === 1) row.wins += 1;
      const who = row.players.get(cache.playerId) ?? {
        playerId: String(cache.playerId),
        name: cache.name,
        top8: 0,
        wins: 0,
      };
      who.top8 += 1;
      if (place === 1) who.wins += 1;
      row.players.set(cache.playerId, who);
      byChar.set(name, row);
      events.add(eventId);
      credited.add(cache.playerId);
      total += 1;
    }
  }
  const rows = [...byChar.values()]
    .map((r) => {
      const share = total ? r.top8 / total : 0;
      return {
        name: r.name,
        top8: r.top8,
        wins: r.wins,
        share,
        tier: tierFor(share),
        players: [...r.players.values()].sort(
          (a, b) => b.top8 - a.top8 || b.wins - a.wins || a.name.localeCompare(b.name),
        ),
      };
    })
    .sort((a, b) => b.top8 - a.top8 || b.wins - a.wins || a.name.localeCompare(b.name));
  return {
    title,
    since,
    until,
    minEntrants,
    total,
    uncredited,
    events: events.size,
    players: credited.size,
    rows,
  };
}

/** The start.gg title code of a game's current version (first in games.json). */
export const currentTitle = (game) => game?.startggTitles?.[0]?.short ?? null;
