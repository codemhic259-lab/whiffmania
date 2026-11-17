/**
 * Section registry shared by the browser (src/main.js) and the build-time prerenderer
 * (build/prerender.js), so both produce identical markup.
 *
 * Pages declare sections in HTML:  <div data-section="news" data-limit="4"></div>
 * Each entry lists the datasets it needs and how to render into its container.
 */
import { renderNews } from './news.js';
import { renderRankings, renderPodium } from './rankings.js';
import { renderShowdowns } from './showdowns.js';
import { renderMatches } from './matches.js';
import { renderInterviews } from './interviews.js';
import { renderBrackets } from './brackets.js';
import { renderFaq } from './faq.js';
import { renderHeroStats, renderUpdated } from './chrome.js';
import { CONTENT_NEEDS, faqFor, summaryFor } from '../lib/content.js';
import { emptyState, mount } from '../lib/dom.js';

const contentNeeds = (page) => CONTENT_NEEDS[page] ?? [];

export const SECTIONS = {
  summary: {
    needs: contentNeeds,
    render: (el, data, o) => {
      el.textContent = summaryFor(o.page, data);
    },
  },
  faq: { needs: contentNeeds, render: (el, data, o) => renderFaq(el, faqFor(o.page, data)) },
  'hero-stats': {
    needs: () => ['meta', 'rankings', 'showdowns', 'brackets'],
    render: (el, data) => renderHeroStats(el, data),
  },
  updated: { needs: () => ['meta'], render: (el, data) => renderUpdated(el, data) },
  news: { needs: () => ['news'], render: (el, d, o) => renderNews(el, d.news, o) },
  podium: { needs: () => ['rankings'], render: (el, d) => renderPodium(el, d.rankings) },
  rankings: { needs: () => ['rankings'], render: (el, d, o) => renderRankings(el, d.rankings, o) },
  showdowns: {
    needs: () => ['showdowns'],
    render: (el, d, o) => renderShowdowns(el, d.showdowns, o),
  },
  matches: { needs: () => ['matches'], render: (el, d, o) => renderMatches(el, d.matches, o) },
  interviews: {
    needs: () => ['interviews'],
    render: (el, d, o) => renderInterviews(el, d.interviews, o),
  },
  brackets: { needs: () => ['brackets'], render: (el, d, o) => renderBrackets(el, d.brackets, o) },
};

/** Options for a section container, from its data-* attributes. */
function optionsFor(el, page, root) {
  const num = (v) => (v === undefined || v === '' ? undefined : Number(v));
  return { page, root, limit: num(el.dataset.limit), from: num(el.dataset.from) };
}

/**
 * Render every [data-section] inside `root`.
 * @param {ParentNode} root
 * @param {(names: string[]) => Promise<Record<string, any>>} loadAll
 * @param {{ page: string, onError?: (name: string, err: unknown) => void }} ctx
 * @returns {Promise<Array<() => void>>} cleanup functions (timers)
 */
export async function renderSections(root, loadAll, { page, onError }) {
  const containers = [...root.querySelectorAll('[data-section]')].filter(
    (el) => SECTIONS[el.dataset.section],
  );
  const needs = [...new Set(containers.flatMap((el) => SECTIONS[el.dataset.section].needs(page)))];

  // Load each dataset independently so one failure only affects the sections using it.
  const data = {};
  const failed = new Set();
  await Promise.all(
    needs.map((name) =>
      loadAll([name])
        .then((d) => Object.assign(data, d))
        .catch((err) => {
          failed.add(name);
          onError?.(`data:${name}`, err);
        }),
    ),
  );

  const cleanups = [];
  for (const el of containers) {
    const name = el.dataset.section;
    const section = SECTIONS[name];
    try {
      if (section.needs(page).some((n) => failed.has(n))) throw new Error('data unavailable');
      const cleanup = section.render(el, data, optionsFor(el, page, root));
      if (typeof cleanup === 'function') cleanups.push(cleanup);
    } catch (err) {
      onError?.(name, err);
      mount(el, emptyState('This section is temporarily unavailable.'));
    }
  }
  return cleanups;
}
