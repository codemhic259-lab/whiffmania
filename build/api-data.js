/**
 * Small JSON files for agents and the MCP server (cloudflare-mcp/), written into the site at
 * build time: /api/power-rankings.json and /api/tier-lists.json. Same data as the pages,
 * with absolute URLs, so an agent can answer from them and link back.
 */
import { GAMES, POWER_RANKINGS, TIER_LISTS, playerByStartggId } from './pages.js';

const abs = (base, path) => (path?.startsWith('http') ? path : `${base}${path ?? ''}`);
const gameInfo = (g) => ({ id: g.id, name: g.name, short: g.short });

export function powerRankingsJson(base, limit = 25) {
  return {
    about:
      'Players ranked by offline results in the last 90 days: placement points x event weight. Method: ' +
      `${base}/power-rankings/`,
    games: POWER_RANKINGS.map(({ game, pr }) => ({
      game: gameInfo(game),
      page: `${base}/power-rankings/${game.id}/`,
      since: pr.since,
      until: pr.until,
      ranked: pr.total,
      rows: pr.rows.slice(0, limit).map((r) => {
        const p = playerByStartggId(r.playerId);
        return {
          rank: r.rank,
          rankWeekAgo: r.previous,
          player: p?.name ?? r.name,
          profile: p ? `${base}/players/${p.slug}/` : null,
          team: p?.team ?? null,
          main: r.main ?? null,
          points: r.points,
          events: r.events,
          best: {
            place: r.best.place,
            event: r.best.name,
            date: r.best.date,
            url: abs(base, r.best.url),
          },
        };
      }),
    })),
  };
}

export function tierListsJson(base) {
  return {
    about:
      'Characters ranked by top-8 finishes at offline events with 64+ entrants in the last 12 months; tiers by share of all counted top 8s. Method: ' +
      `${base}/tier-list/`,
    games: TIER_LISTS.map(({ game, list }) => ({
      game: gameInfo(game),
      page: `${base}/tier-list/${game.id}/`,
      since: list.since,
      until: list.until,
      top8Finishes: list.total,
      rows: list.rows.map((r) => ({
        character: r.name,
        tier: r.tier,
        top8: r.top8,
        wins: r.wins,
        share: Math.round(r.share * 1000) / 10,
        players: r.players.map((p) => playerByStartggId(p.playerId)?.name ?? p.name),
      })),
    })),
  };
}

export const gamesJson = (base) => ({
  games: GAMES.map((g) => ({ ...gameInfo(g), hub: `${base}/games/${g.id}/` })),
});
