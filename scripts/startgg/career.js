/**
 * Pure transforms for whole-career start.gg history (no I/O, unit-tested).
 *
 * Raw API nodes are compacted into a per-player cache (data/startgg-cache/<id>.json) that
 * only grows: each run fetches what changed since the last one and merges it in. The site
 * reads a small summary of that cache (src/data/players.careers.json).
 *
 * Game titles come from games.json → startggTitles: each site game lists the start.gg
 * titles that count towards it, including older versions (Tekken 7 for Tekken 8, …).
 */
import { playerKey } from '../../src/lib/players.js';

const str = (v) => (typeof v === 'string' ? v.trim() : '');
const norm = (name) => playerKey(name);
const dateOf = (unix) =>
  Number.isFinite(unix) && unix > 0 ? new Date(unix * 1000).toISOString().slice(0, 10) : null;

/**
 * start.gg title name → { short, name, game } from games.json.
 * @param {Array<{ id: string, startggTitles?: Array<{ short: string, name: string, match: string[] }> }>} games
 */
export function titleIndex(games) {
  const byName = new Map();
  const order = [];
  for (const g of games ?? []) {
    for (const t of g.startggTitles ?? []) {
      const title = { short: t.short, name: t.name, game: g.id };
      order.push(title);
      for (const m of [t.name, ...(t.match ?? [])]) byName.set(norm(m), title);
    }
  }
  return {
    /** Title for a start.gg videogame display name, or null if the site doesn't track it. */
    match: (name) => byName.get(norm(name)) ?? null,
    /** Every tracked title, in site order (current version first within each game). */
    order,
  };
}

const scoreOf = (slot) => slot?.standing?.stats?.score?.value;
const hasPlayer = (slot, playerId) =>
  (slot?.entrant?.participants ?? []).some((p) => String(p?.player?.id) === String(playerId));

/** The player's character picks in a set's games, as [[name, games], …] (most first). */
function picksOf(node, entrantId) {
  const counts = new Map();
  for (const g of node.games ?? []) {
    for (const sel of g?.selections ?? []) {
      if (String(sel?.entrant?.id) !== String(entrantId)) continue;
      const name = str(sel?.character?.name);
      if (name) counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]);
}

/**
 * One set → [setId, titleShort, won (1|0), opponentTag, year, picks?, eventId?], or why it
 * was skipped. `picks` ([[character, games], …]) is present only when start.gg recorded
 * the player's characters (organisers usually enter them for streamed and top-cut sets);
 * it is null when there are no picks but an event id follows. `eventId` matches the
 * first column of the player's event rows (compactStanding), which name the tournament.
 * @returns {{ row: Array } | { unmatched: string } | null}
 */
export function compactSet(node, playerId, titles) {
  if (!node?.id || node.winnerId === null || node.winnerId === undefined) return null;
  const slots = node.slots ?? [];
  if (slots.length !== 2) return null;
  const mine = slots.find((s) => hasPlayer(s, playerId));
  const theirs = slots.find((s) => s !== mine);
  if (!mine?.entrant?.id || !theirs?.entrant) return null;
  if ((theirs.entrant.participants ?? []).length !== 1) return null; // singles only
  // Disqualifications / forfeits (score -1) are not real sets.
  if ([scoreOf(mine), scoreOf(theirs)].some((v) => typeof v === 'number' && v < 0)) return null;
  const gameName = str(node.event?.videogame?.displayName);
  const title = titles.match(gameName);
  if (!title) return gameName ? { unmatched: gameName } : null;
  const year = dateOf(node.event?.startAt)?.slice(0, 4) ?? null;
  const picks = picksOf(node, mine.entrant.id);
  const eventId = node.event?.id ? String(node.event.id) : null;
  return {
    row: [
      String(node.id),
      title.short,
      String(node.winnerId) === String(mine.entrant.id) ? 1 : 0,
      str(theirs.entrant.participants[0]?.player?.gamerTag),
      year ? Number(year) : null,
      ...(picks.length || eventId ? [picks.length ? picks : null] : []),
      ...(eventId ? [eventId] : []),
    ],
  };
}

/**
 * One standing → [eventId, titleShort, placement, entrants, date, online (1|0), tournament, slug].
 * @returns {{ row: Array } | { unmatched: string } | null}
 */
export function compactStanding(standing, titles) {
  const e = standing?.entrant?.event;
  if (!e?.id || !Number.isInteger(standing.placement)) return null;
  const gameName = str(e.videogame?.displayName);
  const title = titles.match(gameName);
  if (!title) return gameName ? { unmatched: gameName } : null;
  return {
    row: [
      String(e.id),
      title.short,
      standing.placement,
      Number.isInteger(e.numEntrants) ? e.numEntrants : null,
      dateOf(e.startAt),
      e.isOnline ? 1 : 0,
      str(e.tournament?.name) || str(e.name),
      str(e.slug),
    ],
  };
}

/** Merge rows keyed by their first column (id); newer rows replace older ones. */
export function mergeRows(oldRows = [], newRows = []) {
  const byId = new Map(oldRows.map((r) => [r[0], r]));
  for (const r of newRows) byId.set(r[0], r);
  return [...byId.values()];
}

/**
 * Summarise one player's cached history for the site.
 * @param {{ sets: Array, events: Array }} history  compact rows (see compactSet / compactStanding)
 * @param {{ order: Array<{ short: string, name: string, game: string }> }} titles  titleIndex()
 * @param {Set<string>} notableKeys  playerKey()s of players with profiles (for head-to-head)
 */
export function summariseCareer(
  history,
  titles,
  notableKeys = new Set(),
  { highlights = 40 } = {},
) {
  const sets = history?.sets ?? [];
  const events = history?.events ?? [];

  const blank = () => ({ wins: 0, losses: 0, events: 0, titles: 0, top8: 0 });
  const byShort = new Map();
  const at = (short) => {
    if (!byShort.has(short)) byShort.set(short, blank());
    return byShort.get(short);
  };
  const byYear = new Map();
  const h2h = new Map();
  // Character picks in each game's current title only (Tekken 8, not Tekken 7).
  const currentShort = new Map();
  for (const t of titles.order) if (!currentShort.has(t.game)) currentShort.set(t.game, t.short);
  const gameOfShort = new Map([...currentShort].map(([game, short]) => [short, game]));
  const chars = new Map();
  let wins = 0;
  let losses = 0;

  for (const [, short, won, opp, year, picks] of sets) {
    const game = gameOfShort.get(short);
    for (const [name, n] of game ? (picks ?? []) : []) {
      const key = `${game}|${name}`;
      const row = chars.get(key) ?? { name, games: 0, game };
      row.games += n;
      chars.set(key, row);
    }
    const t = at(short);
    if (won) {
      wins += 1;
      t.wins += 1;
    } else {
      losses += 1;
      t.losses += 1;
    }
    if (year) {
      const y = byYear.get(year) ?? { year, wins: 0, losses: 0 };
      if (won) y.wins += 1;
      else y.losses += 1;
      byYear.set(year, y);
    }
    const key = playerKey(opp);
    if (opp && notableKeys.has(key)) {
      const row = h2h.get(key) ?? { opponent: opp, wins: 0, losses: 0 };
      if (won) row.wins += 1;
      else row.losses += 1;
      h2h.set(key, row);
    }
  }

  let titlesWon = 0;
  let top8 = 0;
  let since = null;
  for (const [, short, placement, , date] of events) {
    const t = at(short);
    t.events += 1;
    if (placement === 1) {
      t.titles += 1;
      titlesWon += 1;
    }
    if (placement <= 8) {
      t.top8 += 1;
      top8 += 1;
    }
    if (date && (!since || date < since)) since = date;
  }
  if (!since && byYear.size) since = String(Math.min(...byYear.keys()));

  const meta = new Map(titles.order.map((t) => [t.short, t]));
  const rank = new Map(titles.order.map((t, i) => [t.short, i]));
  const byTitle = [...byShort.entries()]
    .filter(([short]) => meta.has(short))
    .sort((a, b) => rank.get(a[0]) - rank.get(b[0]))
    .map(([short, t]) => ({ short, name: meta.get(short).name, game: meta.get(short).game, ...t }));

  const top = events
    .filter((e) => e[2] <= 8 && meta.has(e[1]))
    .sort((a, b) => String(b[4]).localeCompare(String(a[4])) || a[2] - b[2])
    .slice(0, highlights)
    .map(([, short, placement, entrants, date, online, tournament, slug]) => ({
      short,
      game: meta.get(short).game,
      tournament,
      date,
      placement,
      entrants,
      online: online === 1,
      url: slug ? `https://www.start.gg/${slug}` : null,
    }));

  return {
    since,
    record: wins + losses > 0 ? { wins, losses } : null,
    events: events.length,
    titles: titlesWon,
    top8,
    byTitle,
    byYear: [...byYear.values()].sort((a, b) => a.year - b.year),
    highlights: top,
    h2h: [...h2h.values()]
      .sort(
        (a, b) => b.wins + b.losses - (a.wins + a.losses) || a.opponent.localeCompare(b.opponent),
      )
      .slice(0, 15),
    // Most-picked characters per current title (top 10 each), for the game hubs.
    characters: [...chars.values()]
      .sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))
      .filter((c, i, all) => all.slice(0, i).filter((x) => x.game === c.game).length < 10),
  };
}

/** One row per line keeps git diffs small as the history grows. */
export function serialiseCache(c) {
  const rows = (list) =>
    list.length ? `[\n${list.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]` : '[]';
  const head = { ...c };
  delete head.sets;
  delete head.events;
  const top = JSON.stringify(head, null, 2).slice(0, -2);
  return `${top},\n  "sets": ${rows(c.sets)},\n  "events": ${rows(c.events)}\n}\n`;
}
