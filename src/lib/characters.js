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
export function characterStats(index, gameId) {
  const byChar = new Map();
  let players = 0;
  let games = 0;
  for (const p of index?.list ?? []) {
    if (!p.notable) continue;
    // Whole-career picks (players.careers.json) when we have them, else recent sets.
    const forGame = (list) => (list ?? []).filter((c) => c.game === gameId && c.games > 0);
    const career = forGame(p.career?.characters);
    const picks = career.length ? career : forGame(p.startgg?.characters);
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
    .sort(
      (a, b) =>
        b.games - a.games || b.players.length - a.players.length || a.name.localeCompare(b.name),
    );
  return { players, games, rows };
}

/** "12.4%" → whole percent, or one decimal under 10%. */
export const formatShare = (n) => (n >= 10 ? `${Math.round(n)}%` : `${n.toFixed(1)}%`);
