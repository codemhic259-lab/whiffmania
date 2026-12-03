import { h, mount, emptyState } from '../lib/dom.js';
import { formatDate, formatRelative } from '../lib/format.js';
import { gameData, gameTag } from './game-tag.js';
import { applyGameFilter } from './games.js';
import { storyCover } from './covers.js';
import { newsThumbPaths } from '../lib/thumbs.js';

/**
 * The story's generated thumbnail (build/thumbnails.js). If the image is missing (dev
 * server, or a story added after the last build), the drawn cover takes its place.
 */
function newsThumb(article, games, featured, eager) {
  const p = newsThumbPaths(article);
  const wrap = h(
    'div',
    { class: ['news-thumb', featured && 'news-thumb-lg'], 'aria-hidden': 'true' },
    h('img', {
      src: featured ? p.webp : p.webpSmall,
      srcset: `${p.webpSmall} 640w, ${p.webp} 1200w`,
      sizes: featured ? '(max-width: 860px) 100vw, 760px' : '(max-width: 640px) 100vw, 400px',
      width: 1200,
      height: 630,
      alt: '',
      loading: eager ? 'eager' : 'lazy',
      decoding: 'async',
      on: { error: () => wrap.replaceWith(storyCover(article, games, { featured })) },
    }),
  );
  return wrap;
}

const ALL = 'All';
const MAX_QUERY = 80;
const SEARCH_DEBOUNCE_MS = 150;

/**
 * News list. On the News page, category chips and search (found in `root` via
 * [data-news-filters] / [data-news-search]) make it interactive; elsewhere `limit`
 * shows a short, static list. Every story links to its original source.
 * @param {HTMLElement} container
 * @param {Array} articles
 * @param {{ limit?: number, root?: ParentNode }} [options]
 */
export function renderNews(container, articles, { limit, root = document, games = [] } = {}) {
  const filters = root.querySelector('[data-news-filters]');
  const search = root.querySelector('[data-news-search]');
  const state = { category: ALL, query: '' };

  if (filters) {
    const categories = [ALL, ...new Set(articles.map((a) => a.category))];
    const chips = categories.map((cat) =>
      h(
        'button',
        {
          type: 'button',
          class: 'chip',
          'aria-pressed': String(cat === ALL),
          on: {
            click: () => {
              state.category = cat;
              chips.forEach((c) => c.setAttribute('aria-pressed', String(c.textContent === cat)));
              update();
            },
          },
        },
        cat,
      ),
    );
    mount(filters, chips);
  }

  if (search) {
    let timer;
    search.addEventListener('input', () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        state.query = search.value.slice(0, MAX_QUERY).trim().toLowerCase();
        update();
      }, SEARCH_DEBOUNCE_MS);
    });
  }

  function update() {
    const visible = articles
      .filter(
        (a) =>
          (state.category === ALL || a.category === state.category) &&
          (!state.query ||
            a.title.toLowerCase().includes(state.query) ||
            a.summary.toLowerCase().includes(state.query)),
      )
      .slice(0, limit ?? Infinity);

    if (!visible.length) {
      mount(container, emptyState('No stories match your filters yet.'));
      return;
    }

    // The featured story leads only in the unfiltered view.
    const unfiltered = state.category === ALL && !state.query;
    const lead = unfiltered ? (visible.find((a) => a.featured) ?? visible[0]) : null;
    const rest = visible.filter((a) => a !== lead);

    mount(
      container,
      h(
        'div',
        { class: 'news-layout' },
        // Only the News page has the lead story near the top; elsewhere (the home page)
        // it is far down, so its image waits until the reader scrolls close.
        lead && articleCard(lead, games, true, !limit),
        rest.length > 0 &&
          h(
            'div',
            { class: 'news-grid' },
            rest.map((a) => articleCard(a, games)),
          ),
      ),
    );
    applyGameFilter(root);
  }

  update();
}

function articleCard(article, games, featured = false, eager = false) {
  return h(
    'article',
    {
      class: ['card', 'news-card', featured && 'news-card-featured'],
      id: article.id,
      dataset: gameData(article),
    },
    newsThumb(article, games, featured, eager),
    h(
      'div',
      { class: 'news-meta' },
      h(
        'span',
        { class: 'tag', dataset: { tone: article.category.toLowerCase() } },
        article.category,
      ),
      gameTag(article, games),
      h(
        'time',
        { datetime: article.publishedAt, title: formatDate(article.publishedAt) },
        formatRelative(article.publishedAt),
      ),
    ),
    h(
      'h3',
      { class: featured ? 'news-title news-title-lg' : 'news-title' },
      h('a', { href: article.source?.url, class: 'stretched-link' }, article.title),
    ),
    h('p', { class: 'news-summary' }, article.summary),
    h(
      'p',
      { class: 'news-byline' },
      h('span', { class: 'source-name' }, article.source?.name ?? 'Unknown source'),
      h('span', { 'aria-hidden': 'true' }, ' · '),
      `${article.readMinutes} min read`,
      h('span', { class: 'ext', 'aria-hidden': 'true' }, ' ↗'),
    ),
  );
}
