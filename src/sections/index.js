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
import { renderHeroStats, renderUpdated } from './chrome.js';
import { renderCircuits, renderGameCards, renderGameFilter } from './games.js';
import { CONTENT_NEEDS, faqFor, summaryFor } from '../lib/content.js';
import { emptyState, mount } from '../lib/dom.js';
import { scopeToGame } from '../services/prepare.js';

const contentNeeds = (page) => CONTENT_NEEDS[page] ?? ['games'];

/** Render a leaderboard section only when the (scoped) data has one. */
const withRankings = (fn) => (el, d, o) => (d.rankings?.standings ? fn(el, d, o) : mount(el));

export const SECTIONS = {
  summary: {
    needs: contentNeeds,
    render: (el, data, o) => {
      el.textContent = summaryFor(o.page, data);
    },
  },
  faq: { needs: contentNeeds, render: (el, data, o) => renderFaq(el, faqFor(o.page, data)) },
  'hero-stats': {
    needs: () => ['meta', 'games', 'rankings', 'showdowns', 'brackets'],
    render: (el, data) => renderHeroStats(el, data),
  },
  updated: { needs: () => ['meta'], render: (el, data) => renderUpdated(el, data) },
  'game-filter': { needs: () => ['games'], render: (el, d) => renderGameFilter(el, d.games) },
  'game-cards': {
    needs: () => ['games', 'rankings', 'showdowns', 'brackets'],
    render: (el, d) => renderGameCards(el, d),
  },
  circuits: {
    needs: () => ['games', 'rankings'],
    render: (el, d, o) => renderCircuits(el, d, o),
  },
  news: { needs: () => ['games', 'news'], render: (el, d, o) => renderNews(el, d.news, o) },
  podium: {
    needs: () => ['rankings'],
    render: withRankings((el, d) => renderPodium(el, d.rankings)),
  },
  rankings: {
    needs: () => ['rankings'],
    render: withRankings((el, d, o) => renderRankings(el, d.rankings, o)),
  },
  showdowns: {
    needs: () => ['games', 'showdowns'],
    render: (el, d, o) => renderShowdowns(el, d.showdowns, o),
  },
  matches: {
    needs: () => ['games', 'matches'],
    render: (el, d, o) => renderMatches(el, d.matches, o),
  },
  interviews: {
    needs: () => ['games', 'interviews'],
    render: (el, d, o) => renderInterviews(el, d.interviews, o),
  },
  brackets: {
    needs: () => ['games', 'brackets'],
    render: (el, d, o) => renderBrackets(el, d.brackets, o),
  },
};

/** Options for a section container, from its data-* attributes. */
function optionsFor(el, page, root, games) {
  const num = (v) => (v === undefined || v === '' ? undefined : Number(v));
  return { page, root, games, limit: num(el.dataset.limit), from: num(el.dataset.from) };
}

/**
 * Render every [data-section] inside `root`.
 * @param {ParentNode} root
 * @param {(names: string[]) => Promise<Record<string, any>>} loadAll
 * @param {{ page: string, game?: string, onError?: (name: string, err: unknown) => void }} ctx
 * @returns {Promise<Array<() => void>>} cleanup functions (timers)
 */
export async function renderSections(root, loadAll, { page, game, onError }) {
  const containers = [...root.querySelectorAll('[data-section]')].filter(
    (el) => SECTIONS[el.dataset.section],
  );
  const needs = [
    ...new Set(['games', ...containers.flatMap((el) => SECTIONS[el.dataset.section].needs(page))]),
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
  const data = scopeToGame(loaded, game);

  const cleanups = [];
  for (const el of containers) {
    const name = el.dataset.section;
    const section = SECTIONS[name];
    try {
      if (section.needs(page).some((n) => failed.has(n))) throw new Error('data unavailable');
      const cleanup = section.render(el, data, optionsFor(el, page, root, data.games ?? []));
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
