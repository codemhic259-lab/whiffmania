/**
 * Section registry shared by the browser (src/main.js) and the build-time prerenderer
 * (build/prerender.js), so both produce identical markup.
 *
 * Pages declare sections in HTML:  <div data-section="news" data-limit="4"></div>
 * Game pages set <body data-game="tekken-8">; all data is then scoped to that game.
 * A container with data-hide-empty hides its parent <section> when it renders nothing.
 */
import { renderNews } from './news.js';
import { renderRankings, renderPodium } from './rankings.js';
import { renderShowdowns } from './showdowns.js';
import { renderMatches } from './matches.js';
import { renderInterviews } from './interviews.js';
import { renderBrackets } from './brackets.js';
import { renderFaq } from './faq.js';
import { refreshHeroStats, renderHeroStats, renderUpdated } from './chrome.js';
import { renderCircuits, renderGameCards, renderGameFilter } from './games.js';
import {
  renderPlayerLeagues,
  renderPlayerQualifications,
  renderPlayerProfile,
  renderPlayerResults,
  renderPlayerStandings,
  renderPlayersDirectory,
} from './players.js';
import { PLAYER_NEEDS, PROFILE_NEEDS, buildPlayerIndex } from '../lib/players.js';
import { renderPlayerForm, renderPlayerRecentResults } from './player-startgg.js';
import { renderPlayerCareer } from './player-career.js';
import {
  renderCharacterStats,
  renderPlayerTimeline,
  renderPointsChart,
  renderTop8Chart,
} from './chart-sections.js';
import { CONTENT_NEEDS, faqFor, summaryFor } from '../lib/content.js';
import { emptyState, mount } from '../lib/dom.js';
import { storyCover } from './covers.js';
import { renderTrailer } from './trailer.js';
import { renderSearch } from './search.js';
import { renderLiveBanner } from './live-banner.js';
import { scopeToGame } from '../services/prepare.js';

/** Keep only the listed ids, in list order (no ids = everything). */
/** Whether a section must be re-rendered in the browser even when prerendered. */
export const isLiveSection = (name, root = document) => {
  const live = SECTIONS[name]?.live;
  return typeof live === 'function' ? live(root) : Boolean(live);
};

const onlyIds = (list = [], ids) => (ids ? list.filter((x) => ids.includes(x.id)) : list);

const contentNeeds = (page) => CONTENT_NEEDS[page] ?? ['games'];

/** Render a leaderboard section only when the (scoped) data has one. */
const withRankings = (fn) => (el, d, o) => (d.rankings?.standings ? fn(el, d, o) : mount(el));

/**
 * Sections marked `players: false` never link player names, so rendering only them skips
 * loading and indexing player data.
 *
 * Sections marked `live` need the browser: buttons, timers, relative dates or a jump
 * menu. Everything else is final in the prerendered HTML, so the browser skips it when
 * it already has content (see src/main.js).
 */
export const SECTIONS = {
  summary: {
    needs: contentNeeds,
    render: (el, data, o) => {
      el.textContent = summaryFor(o.page, data);
    },
  },
  faq: { needs: contentNeeds, render: (el, data, o) => renderFaq(el, faqFor(o.page, data)) },
  'hero-stats': {
    live: refreshHeroStats, // updates countdowns in place; re-renders only if an event has started
    players: false, // never links player names
    needs: () => ['meta', 'games', 'rankings', 'showdowns', 'brackets'],
    render: (el, data) => renderHeroStats(el, data),
  },
  updated: {
    // Filled in by the browser only: the time changes with every data refresh, and in the
    // HTML it changed every page (so every deploy re-uploaded the whole site).
    live: true,
    prerender: false,
    players: false,
    needs: () => ['meta'],
    render: (el, data) => renderUpdated(el, data),
  },
  'game-filter': {
    live: true,
    players: false, // never links player names
    needs: () => ['games'],
    render: (el, d) => renderGameFilter(el, d.games),
  },
  'game-cards': {
    needs: () => ['games', 'rankings', 'showdowns', 'brackets'],
    render: (el, d) => renderGameCards(el, d),
  },
  circuits: {
    needs: () => ['games', 'rankings'],
    render: (el, d, o) => renderCircuits(el, d, o),
  },
  news: {
    live: true,
    players: false, // never links player names
    needs: () => ['games', 'news'],
    render: (el, d, o) => renderNews(el, d.news, o),
  },
  podium: {
    needs: () => ['rankings'],
    render: withRankings((el, d, o) => renderPodium(el, d.rankings, o)),
  },
  rankings: {
    needs: () => ['rankings'],
    render: withRankings((el, d, o) => renderRankings(el, d.rankings, o)),
  },
  showdowns: {
    live: true,
    players: false, // never links player names
    needs: () => ['games', 'showdowns'],
    render: (el, d, o) => renderShowdowns(el, onlyIds(d.showdowns, o.ids), o),
  },
  matches: {
    needs: () => ['games', 'matches'],
    render: (el, d, o) => renderMatches(el, d.matches, o),
  },
  interviews: {
    live: true,
    needs: () => ['games', 'interviews'],
    render: (el, d, o) => renderInterviews(el, d.interviews, o),
  },
  brackets: {
    needs: () => ['games', 'brackets'],
    render: (el, d, o) => renderBrackets(el, onlyIds(d.brackets, o.ids), o),
  },

  // Generated cover for static content such as blog posts:
  // <div data-section="story-cover" data-cover-id="…" data-cover-game="tekken-8"></div>
  trailer: {
    live: true,
    players: false, // never links player names
    needs: () => ['games'],
    render: (el, d) => renderTrailer(el, d.game),
  },
  search: {
    live: true,
    players: false, // fetches its own index
    needs: () => ['games'],
    render: (el, d) => renderSearch(el, { games: d.games ?? [] }),
  },
  // <div data-section="live-banner" data-hide-empty></div> in the header: shown only
  // while a world finals is on, worked out in the browser.
  'live-banner': {
    live: true,
    players: false,
    needs: () => ['games', 'showdowns'],
    render: (el, d) =>
      renderLiveBanner(el, {
        showdowns: d.allShowdowns ?? d.showdowns,
        games: d.allGames ?? d.games,
      }),
  },
  'story-cover': {
    needs: () => ['games'],
    render: (el, d) =>
      mount(
        el,
        storyCover(
          { id: el.dataset.coverId ?? 'cover', category: 'blog', game: el.dataset.coverGame },
          d.games ?? [],
          { featured: 'featured' in el.dataset },
        ),
      ),
  },

  // Charts
  'points-chart': {
    needs: () => ['rankings'],
    render: withRankings((el, d, o) => renderPointsChart(el, d.rankings, o)),
  },
  'top8-chart': {
    needs: () => ['brackets'],
    render: (el, d, o) => renderTop8Chart(el, d.brackets, o),
  },
  // Character usage from profiled players' start.gg picks (needs the full start.gg data).
  'character-stats': {
    // Whole-career picks come from the careers dataset; recent picks from start.gg data.
    needs: () => [...PROFILE_NEEDS, 'playersCareers'],
    render: (el, d, o) => renderCharacterStats(el, d.game?.id, o),
  },
  'player-timeline': {
    needs: () => PLAYER_NEEDS,
    render: (el, d) => renderPlayerTimeline(el, d.player),
  },

  // Players
  'players-directory': {
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderPlayersDirectory(el, o.players, o),
  },
  'player-profile': {
    needs: () => PROFILE_NEEDS,
    render: (el, d, o) => renderPlayerProfile(el, d.player, o),
  },
  'player-standings': {
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderPlayerStandings(el, d.player, o),
  },
  'player-leagues': {
    needs: () => PLAYER_NEEDS,
    render: (el, d) => renderPlayerLeagues(el, d.player),
  },
  'player-qualifications': {
    needs: () => PLAYER_NEEDS,
    render: (el, d) => renderPlayerQualifications(el, d.player),
  },
  'player-results': {
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderPlayerResults(el, d.player, o),
  },
  'player-form': {
    needs: () => PROFILE_NEEDS,
    render: (el, d, o) => renderPlayerForm(el, d.player, o),
  },
  'player-recent': {
    needs: () => PROFILE_NEEDS,
    render: (el, d, o) => renderPlayerRecentResults(el, d.player, o),
  },
  'player-career': {
    needs: () => [...PROFILE_NEEDS, 'playersCareers'],
    render: (el, d, o) => renderPlayerCareer(el, d.player, o),
  },
  'player-matches': {
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderMatches(el, d.player?.matches ?? [], o),
  },
  'player-quotes': {
    live: true,
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderInterviews(el, d.player?.quotes ?? [], o),
  },
  'player-news': {
    needs: () => PLAYER_NEEDS,
    render: (el, d, o) => renderNews(el, d.player?.news ?? [], o),
  },
};

/** Options for a section container, from its data-* attributes. */
function optionsFor(el, page, root, games, players) {
  const num = (v) => (v === undefined || v === '' ? undefined : Number(v));
  // data-ids="a,b" limits a list section to those items (e.g. one event's showdowns).
  const ids = el.dataset.ids
    ? el.dataset.ids
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    : null;
  return {
    page,
    root,
    games,
    players,
    ids,
    limit: num(el.dataset.limit),
    from: num(el.dataset.from),
  };
}

/**
 * Render every [data-section] inside `root`.
 * @param {ParentNode} root
 * @param {(names: string[]) => Promise<Record<string, any>>} loadAll
 * @param {{ page: string, game?: string, player?: string, containers?: Element[],
 *   onError?: (name: string, err: unknown) => void }} ctx  `containers` limits the render
 *   to those section elements (the browser renders below-the-fold sections later).
 * @returns {Promise<Array<() => void>>} cleanup functions (timers)
 */
/**
 * The player index is rebuilt only when its input datasets change. Datasets are loaded
 * once and memoised, so sections rendered in later batches reuse the same index.
 */
const INDEX_INPUTS = [...PROFILE_NEEDS, 'playersCareers'];
const EMPTY_INDEX = buildPlayerIndex({});
let lastIndex = null;
function cachedPlayerIndex(loaded) {
  const inputs = INDEX_INPUTS.map((name) => loaded[name]);
  if (lastIndex && inputs.every((v, i) => v === lastIndex.inputs[i])) return lastIndex.index;
  const index = buildPlayerIndex(loaded);
  lastIndex = { inputs, index };
  return index;
}

/** Let the browser handle input between sections (avoids one long blocking task). */
const yieldToMain = () =>
  globalThis.scheduler?.yield?.() ?? new Promise((resolve) => setTimeout(resolve, 0));

export async function renderSections(
  root,
  loadAll,
  { page, game, player, containers: only, yieldBetween = false, onError },
) {
  const containers = (only ?? [...root.querySelectorAll('[data-section]')]).filter(
    (el) => SECTIONS[el.dataset.section],
  );
  // Player data (for linking names to profiles) is only loaded when a section uses it.
  const usesPlayers = containers.some((el) => SECTIONS[el.dataset.section].players !== false);
  const needs = [
    ...new Set([
      ...(usesPlayers ? PLAYER_NEEDS : []),
      ...containers.flatMap((el) => SECTIONS[el.dataset.section].needs(page)),
    ]),
  ];

  // Load each dataset independently so one failure only affects the sections using it.
  const loaded = {};
  const failed = new Set();
  await Promise.all(
    needs.map((name) =>
      loadAll([name])
        .then((d) => Object.assign(loaded, d))
        .catch((err) => {
          failed.add(name);
          onError?.(`data:${name}`, err);
        }),
    ),
  );
  const players = usesPlayers ? cachedPlayerIndex(loaded) : EMPTY_INDEX;
  const data = scopeToGame(loaded, game);
  // Site-wide sections (the live banner) see every game's events, even on a game hub.
  data.allShowdowns = loaded.showdowns ?? [];
  data.allGames = loaded.games ?? [];
  data.player = player ? (players.bySlug.get(player) ?? null) : null;
  data.playerIndex = players;

  const cleanups = [];
  for (const [i, el] of containers.entries()) {
    if (yieldBetween && i > 0) await yieldToMain();
    const name = el.dataset.section;
    const section = SECTIONS[name];
    try {
      if (section.needs(page).some((n) => failed.has(n))) throw new Error('data unavailable');
      const cleanup = section.render(
        el,
        data,
        optionsFor(el, page, root, data.games ?? [], players),
      );
      if (typeof cleanup === 'function') cleanups.push(cleanup);
      if ('hideEmpty' in el.dataset) {
        const wrapper = el.closest('section') ?? el;
        wrapper.hidden = !el.childElementCount || !!el.querySelector(':scope > .empty-state');
      }
    } catch (err) {
      onError?.(name, err);
      mount(el, emptyState('This section is temporarily unavailable.'));
    }
  }
  return cleanups;
}
