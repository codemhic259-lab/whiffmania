/**
 * Character usage per game, from the start.gg character picks of profiled players: their
 * whole start.gg career where the careers workflow has fetched it (players.careers.json),
 * otherwise their most recent sets (fetched at build time by scripts/fetch-startgg.mjs).
 *
 * For every character: share of all games played by these players, how many players
 * picked it, and whose main it is (their most-picked character in that game).
 */

/** Smallest sample worth showing: fewer players than this says little about a game. */
export const MIN_PLAYERS = 4;

/**
 * A player counts towards a character they play regularly: their main, or at least this
 * share of their recorded games in that game (so one-off picks don't inflate the count).
 */
export const REGULAR_SHARE = 0.1;

/**
 * Two views of the same picks:
 *   share        share of all games played (heavy players count more)
 *   playerShare  share of players who play it regularly (each player counts once)
 * @param {{ list: Array }} index  player index (buildPlayerIndex)
 * @param {string} gameId
 * @returns {{ players: number, games: number, rows: Array<{ name: string, games: number,
 *   share: number, playerShare: number, players: Array, mains: Array }> }}
 */
/** A player's character picks in one game: whole career when we have it, else recent sets. */
export function picksFor(p, gameId) {
  const forGame = (list) => (list ?? []).filter((c) => c.game === gameId && c.games > 0);
  const career = forGame(p.career?.characters);
  return career.length ? career : forGame(p.startgg?.characters);
}

export function characterStats(index, gameId) {
  const byChar = new Map();
  let players = 0;
  let games = 0;
  for (const p of index?.list ?? []) {
    if (!p.notable) continue;
    const picks = picksFor(p, gameId);
    if (!picks.length) continue;
    players += 1;
    const main = [...picks].sort((a, b) => b.games - a.games || a.name.localeCompare(b.name))[0];
    const total = picks.reduce((n, c) => n + c.games, 0);
    for (const c of picks) {
      const row = byChar.get(c.name) ?? { name: c.name, games: 0, players: [], mains: [] };
      row.games += c.games;
      if (c === main || c.games / total >= REGULAR_SHARE) row.players.push(p);
      if (c === main) row.mains.push(p);
      byChar.set(c.name, row);
      games += c.games;
    }
  }
  const rows = [...byChar.values()]
    .map((r) => ({
      ...r,
      share: games ? (100 * r.games) / games : 0,
      playerShare: players ? (100 * r.players.length) / players : 0,
    }))
    // Pick rank: the character the most players play regularly comes first; total games
    // only break ties, so one very active player can't make a character #1.
    .sort(
      (a, b) =>
        b.players.length - a.players.length || b.games - a.games || a.name.localeCompare(b.name),
    );
  return { players, games, rows };
}

/**
 * A character gets its own page (/characters/<game>/<character>/), in a game with enough
 * players to compare, when it is one of the game's CHARACTER_PAGE_TOP most-picked
 * characters (so the top picks are never missing) or at least CHARACTER_PAGE_MIN
 * profiled players play it regularly.
 */
export const CHARACTER_PAGE_MIN = 2;
export const CHARACTER_PAGE_TOP = 10;

export const characterSlug = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/♯/g, '-sharp')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const characterPath = (gameId, name) => `/characters/${gameId}/${characterSlug(name)}/`;

/** Whether a characterStats() row (in a game with `stats.players` players) has a page. */
export const hasCharacterPage = (row, stats) => {
  if ((stats?.players ?? 0) < MIN_PLAYERS || !row?.players?.length) return false;
  const rank = (stats.rows ?? []).indexOf(row) + 1;
  return (rank > 0 && rank <= CHARACTER_PAGE_TOP) || row.players.length >= CHARACTER_PAGE_MIN;
};

/**
 * Every character page: [{ gameId, name, slug, path, rank, row, stats, players }], where
 * `players` lists who plays it regularly with their games on it and share of their games.
 */
export function characterPages(index, gameIds = []) {
  const pages = [];
  for (const gameId of gameIds) {
    const stats = characterStats(index, gameId);
    stats.rows.forEach((row, i) => {
      if (!hasCharacterPage(row, stats)) return;
      const players = row.players
        .map((p) => {
          const picks = picksFor(p, gameId);
          const total = picks.reduce((n, c) => n + c.games, 0);
          const games = picks.find((c) => c.name === row.name)?.games ?? 0;
          return {
            player: p,
            games,
            share: total ? (100 * games) / total : 0,
            main: row.mains.includes(p),
          };
        })
        .sort((a, b) => b.games - a.games || a.player.name.localeCompare(b.player.name));
      pages.push({
        gameId,
        name: row.name,
        slug: characterSlug(row.name),
        path: characterPath(gameId, row.name),
        rank: i + 1,
        row,
        stats,
        players,
      });
    });
  }
  return pages;
}

/** "12.4%" → whole percent, or one decimal under 10%. */
export const formatShare = (n) => (n >= 10 ? `${Math.round(n)}%` : `${n.toFixed(1)}%`);
