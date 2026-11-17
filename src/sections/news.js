import { h, mount, emptyState } from '../lib/dom.js';
import { formatDate, formatRelative } from '../lib/format.js';

const ALL = 'All';
const MAX_QUERY = 80;
const SEARCH_DEBOUNCE_MS = 150;

/**
 * Renders the news section with category chips and debounced search.
 * Each story links out to its original source.
 * @param {{ container: HTMLElement, filters: HTMLElement, search: HTMLInputElement }} els
 * @param {Array} articles
 */
export function renderNews({ container, filters, search }, articles) {
  const categories = [ALL, ...new Set(articles.map((a) => a.category))];
  const state = { category: ALL, query: '' };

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

  let timer;
  search.addEventListener('input', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      state.query = search.value.slice(0, MAX_QUERY).trim().toLowerCase();
      update();
    }, SEARCH_DEBOUNCE_MS);
  });

  function update() {
    const visible = articles.filter(
      (a) =>
        (state.category === ALL || a.category === state.category) &&
        (!state.query ||
          a.title.toLowerCase().includes(state.query) ||
          a.summary.toLowerCase().includes(state.query)),
    );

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
        lead && articleCard(lead, true),
        rest.length > 0 &&
          h(
            'div',
            { class: 'news-grid' },
            rest.map((a) => articleCard(a)),
          ),
      ),
    );
  }

  update();
}

function articleCard(article, featured = false) {
  return h(
    'article',
    { class: ['card', 'news-card', featured && 'news-card-featured'] },
    h(
      'div',
      { class: 'news-meta' },
      h(
        'span',
        { class: 'tag', dataset: { tone: article.category.toLowerCase() } },
        article.category,
      ),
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
      { class: 'news-byline muted small' },
      `Source: ${article.source?.name ?? 'Unknown'} · ${article.readMinutes} min read ↗`,
    ),
  );
}
