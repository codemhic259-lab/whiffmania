/**
 * The /search/ page: searches /search-index.json as you type. The query lives in the URL
 * (?q=…), so results can be shared and the header search form works without this script
 * loading first.
 */
import { h, mount } from '../lib/dom.js';
import { search } from '../lib/search.js';

let indexPromise = null;
const loadIndex = (fetchFn) => {
  indexPromise ??= fetchFn('/search-index.json').then((r) => {
    if (!r.ok) throw new Error(`search index: HTTP ${r.status}`);
    return r.json();
  });
  return indexPromise;
};

/** For tests: forget the loaded index. */
export const resetSearchIndex = () => {
  indexPromise = null;
};

function resultItem(entry, games) {
  const game = games.find((g) => g.id === entry.g);
  return h(
    'li',
    { class: 'card search-result' },
    h(
      'p',
      { class: 'search-kind muted small' },
      entry.k,
      game ? h('span', { class: 'search-game' }, ` · ${game.short}`) : null,
    ),
    h('a', { class: 'search-title', href: entry.u }, entry.t),
    entry.d ? h('p', { class: 'search-desc muted' }, entry.d) : null,
  );
}

export function renderSearch(
  container,
  { games = [], fetchFn = (url) => fetch(url), location = window.location } = {},
) {
  const doc = container.ownerDocument;
  const form = doc.querySelector('[data-search-form]');
  const input = form?.querySelector('input[name="q"]');
  const status = h('p', { class: 'search-status muted', role: 'status' });
  const list = h('ol', { class: 'search-results' });
  mount(container, status, list);
  if (!input) return () => {};

  let timer = null;
  const show = async (query, { updateUrl = true } = {}) => {
    const q = query.trim();
    if (updateUrl && typeof history !== 'undefined') {
      const url = q ? `?q=${encodeURIComponent(q)}` : location.pathname;
      history.replaceState(null, '', url);
    }
    if (!q) {
      status.textContent = 'Search news, blog posts, event guides, players and games.';
      list.replaceChildren();
      return;
    }
    let index;
    try {
      index = await loadIndex(fetchFn);
    } catch {
      status.textContent = 'Search is unavailable right now. Please try again later.';
      return;
    }
    if (input.value.trim() !== q) return; // a newer query is on its way
    const results = search(index, q);
    status.textContent = results.length
      ? `${results.length === 30 ? 'Top 30' : results.length} result${results.length === 1 ? '' : 's'} for “${q}”`
      : `No results for “${q}”. Try a player, event or game name.`;
    list.replaceChildren(...results.map((r) => resultItem(r, games)));
  };

  const onInput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => show(input.value), 150);
  };
  const onSubmit = (e) => {
    e.preventDefault();
    clearTimeout(timer);
    show(input.value);
  };
  input.addEventListener('input', onInput);
  form.addEventListener('submit', onSubmit);

  const initial = new URLSearchParams(location.search).get('q') ?? '';
  if (initial && !input.value) input.value = initial;
  show(input.value, { updateUrl: false });

  return () => {
    clearTimeout(timer);
    input.removeEventListener('input', onInput);
    form.removeEventListener('submit', onSubmit);
  };
}
