/**
 * Power rankings: who is in the best form right now, per game.
 *
 * Every tracked player's finishes at offline events in the last WINDOW_DAYS earn
 *   placement points × event weight
 * where the weight grows with the size of the field (√(entrants ÷ 64), capped at
 * MAX_WEIGHT) and championship events (PREMIER) count as PREMIER_WEIGHT whatever their
 * size, so a 32-player world championship isn't outweighed by an open bracket. Sources:
 *   - the committed start.gg history of each profiled player (data/startgg-cache)
 *   - the site's hand-checked brackets (src/data/brackets.json), which take priority over
 *     start.gg for the same event (start.gg sometimes misses a finish)
 * Movement compares with the ranking as it stood 7 days earlier.
 */
import { mainCharacter } from './tier-list.js';

export const WINDOW_DAYS = 90;
export const MIN_ENTRANTS = 32;
export const MAX_WEIGHT = 4;
export const PREMIER_WEIGHT = 3;
export const SHOWN = 25;

/** Points for a placement: [worst placement that earns them, points]. */
export const PLACE_POINTS = [
  [1, 100],
  [2, 75],
  [3, 55],
  [4, 45],
  [5, 35],
  [7, 25],
  [9, 15],
  [13, 10],
  [17, 6],
  [25, 3],
  [33, 1],
];

/** Championship events: they count as PREMIER_WEIGHT however small the field. */
export const PREMIER = [
  /world championship/i,
  /capcom cup/i,
  /world tour .*finals|global finals/i,
  /arc world tour .*finals/i,
  /esports world cup/i,
];

const DAY_MS = 24 * 60 * 60 * 1000;
const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);
const norm = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export const placePoints = (place) => (PLACE_POINTS.find(([max]) => place <= max) ?? [0, 0])[1];
export const isPremier = (name) => PREMIER.some((re) => re.test(String(name ?? '')));
export const eventWeight = (entrants, premier) =>
  premier ? PREMIER_WEIGHT : Math.min(MAX_WEIGHT, Math.sqrt((entrants ?? 0) / 64));

const daysApart = (a, b) => Math.abs(Date.parse(a.date) - Date.parse(b.date)) / DAY_MS;
const sameName = (a, b) =>
  norm(a.name).includes(norm(b.name)) || norm(b.name).includes(norm(a.name));

/**
 * The one start.gg finish a hand-checked result stands for, or null: a name match within
 * 4 days first, else the biggest event with the same placement within 2 days (start.gg's
 * "TGU 2026" is the curated "Thaiger Uppercut 2026"). Only ever one, so a side event the
 * same weekend (a pre-Evo tournament) is never swallowed by the main one.
 */
function matchingFinish(list, f) {
  const named = list.filter((x) => sameName(x, f) && daysApart(x, f) <= 4);
  const pool = named.length
    ? named
    : list.filter((x) => x.place === f.place && daysApart(x, f) <= 2);
  return pool.sort((a, b) => (b.entrants ?? 0) - (a.entrants ?? 0))[0] ?? null;
}

/** Every counted finish per player id, as of `now`. */
function finishes(caches, title, curated, idForName, now, windowDays) {
  const since = isoDay(now - windowDays * DAY_MS);
  const until = isoDay(now);
  const inWindow = (date) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= since && date <= until;
  const byPlayer = new Map();
  for (const cache of caches) {
    const list = [];
    for (const [, t, place, entrants, date, online, name, slug] of cache.events ?? []) {
      if (t !== title || online || !inWindow(date)) continue;
      const premier = isPremier(name);
      if (!premier && !(entrants >= MIN_ENTRANTS)) continue;
      list.push({
        name,
        place,
        entrants,
        date,
        premier,
        url: slug ? `https://www.start.gg/${slug}` : null,
      });
    }
    byPlayer.set(String(cache.playerId), list);
  }
  // Hand-checked brackets replace start.gg's record of the same event (or fill its gap).
  for (const b of curated) {
    if (!inWindow(b.sortDate)) continue;
    for (const p of b.placements ?? []) {
      const id = idForName(p.player);
      if (!id || !byPlayer.has(id)) continue;
      const f = {
        name: b.event,
        place: Number(p.place),
        entrants: b.entrants ?? null,
        date: b.sortDate,
        premier: isPremier(b.event) || isPremier(b.tier),
        url: `/brackets/#${b.id}`,
      };
      if (!Number.isInteger(f.place)) continue;
      const replaced = matchingFinish(byPlayer.get(id), f);
      // A curated bracket without an entrant count keeps start.gg's; failing that it
      // counts as the smallest field we rank.
      f.entrants ??= replaced?.entrants ?? MIN_ENTRANTS;
      const list = byPlayer.get(id).filter((x) => x !== replaced);
      list.push(f);
      byPlayer.set(id, list);
    }
  }
  return byPlayer;
}

function ranking(caches, title, opts) {
  const { now, windowDays = WINDOW_DAYS, curated = [], idForName = () => null } = opts;
  const byPlayer = finishes(caches, title, curated, idForName, now, windowDays);
  const rows = [];
  for (const cache of caches) {
    const list = byPlayer.get(String(cache.playerId)) ?? [];
    let points = 0;
    let best = null;
    for (const f of list) {
      const p = placePoints(f.place) * eventWeight(f.entrants, f.premier);
      if (!p) continue;
      points += p;
      if (!best || p > best.points) best = { ...f, points: p };
    }
    if (!points) continue;
    rows.push({
      playerId: String(cache.playerId),
      name: cache.name,
      points: Math.round(points),
      events: list.filter((f) => placePoints(f.place)).length,
      best,
      main: mainCharacter(cache, title, new Date(now).getUTCFullYear()),
    });
  }
  return rows.sort((a, b) => b.points - a.points || a.name.localeCompare(b.name));
}

/**
 * @param {Array} caches  readCaches() output
 * @param {string} title  start.gg title code ("T8")
 * @param {{ now?: number, curated?: Array, idForName?: (name: string) => string|null }} [opts]
 */
export function powerRankings(caches, title, opts = {}) {
  const now = opts.now ?? Date.now();
  const rows = ranking(caches, title, { ...opts, now });
  const before = ranking(caches, title, { ...opts, now: now - 7 * DAY_MS });
  const was = new Map(before.map((r, i) => [r.playerId, i + 1]));
  return {
    title,
    since: isoDay(now - (opts.windowDays ?? WINDOW_DAYS) * DAY_MS),
    until: isoDay(now),
    total: rows.length,
    rows: rows.map((r, i) => ({ ...r, rank: i + 1, previous: was.get(r.playerId) ?? null })),
  };
}
