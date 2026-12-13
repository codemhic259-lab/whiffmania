import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepare } from '../src/services/prepare.js';

// Built with node:path, not `new URL(path, import.meta.url)`: Vite rewrites that pattern
// into a web asset URL when code runs in browser mode (e.g. the test environment).
const DATA_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data');
const read = (file) => JSON.parse(readFileSync(join(DATA_DIR, file), 'utf8'));

function readRankings() {
  return Object.fromEntries(
    readdirSync(join(DATA_DIR, 'rankings'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => [f.replace('.json', ''), read(`rankings/${f}`)]),
  );
}

/**
 * Loads every dataset from src/data with the same preparation the browser uses, so the
 * build-time HTML matches what the client renders. Read fresh on each call so dev
 * changes and the pre-build start.gg fetch are always picked up.
 */
export function loadBuildData() {
  return {
    meta: prepare.meta(read('meta.json')),
    games: prepare.games(read('games.json')),
    news: prepare.news(read('news.json')),
    rankings: prepare.rankings(readRankings()),
    showdowns: prepare.showdowns(read('showdowns.json')),
    matches: prepare.matches(read('matches.json')),
    interviews: prepare.interviews(read('interviews.json')),
    faq: prepare.faq(read('faq.json')),
    players: prepare.players(read('players.json')),
    playersStartgg: prepare.playersStartgg(read('players.startgg.json')),
    playersStartggLite: prepare.playersStartggLite(read('players.startgg-lite.json')),
    playersCareers: prepare.playersCareers(read('players.careers.json')),
    leagues: prepare.leagues(read('leagues.json')),
    qualifiers: prepare.qualifiers(read('qualifiers.json')),
    brackets: prepare.brackets({
      generated: read('brackets.startgg.json'),
      manual: read('brackets.json'),
    }),
  };
}

/** Team leagues shown on game hubs (build time only). */
export const loadLeagues = () => read('leagues.json');
export const loadSeries = () => read('series.json');

/** Game list for build-time code that runs before data loading (page registry). */
export const loadGames = () => read('games.json');
