import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it } from 'vitest';
import { normalize, search } from '../src/lib/search.js';
import { buildSearchIndex } from '../build/search-index.js';
import { renderSearch, resetSearchIndex } from '../src/sections/search.js';
import { SECTIONS } from '../src/sections/index.js';

const INDEX = [
  { t: 'Atif', d: 'Tekken 8 player.', u: '/players/atif/', k: 'Player', g: 'tekken-8' },
  {
    t: 'Atif sweeps Meo-IL twice to win Thaiger Uppercut 2026',
    d: 'Falcons player wins.',
    u: '/news/#n-tgu-2026',
    k: 'News',
    at: '2026-11-15T13:42:00Z',
  },
  {
    t: 'Capcom Cup 13',
    d: 'The Street Fighter 6 world championship in Tokyo.',
    u: '/events/capcom-cup-13/',
    k: 'Event guide',
    w: 'Street Fighter 6 SF6',
  },
  { t: 'Évo France recap', d: 'Nice.', u: '/blog/evo/', k: 'Blog' },
];

describe('search ranking', () => {
  it('normalises accents, case and punctuation', () => {
    expect(normalize('  Évo France!  M. Zubair ')).toBe('evo france m zubair');
  });

  it('puts an exact player name above stories that mention it', () => {
    const results = search(INDEX, 'atif');
    expect(results.map((r) => r.u)).toEqual(['/players/atif/', '/news/#n-tgu-2026']);
  });

  it('needs every word, matching word starts across title, extra words and description', () => {
    expect(search(INDEX, 'capcom tok').map((r) => r.t)).toEqual(['Capcom Cup 13']);
    expect(search(INDEX, 'sf6').map((r) => r.t)).toEqual(['Capcom Cup 13']);
    expect(search(INDEX, 'capcom paris')).toEqual([]);
    expect(search(INDEX, 'evo').map((r) => r.t)).toEqual(['Évo France recap']);
  });

  it('returns nothing for an empty query', () => {
    expect(search(INDEX, '   ')).toEqual([]);
  });
});

describe('search index', () => {
  const index = buildSearchIndex();

  it('covers games, players, posts, event guides and news, with site paths only', () => {
    const kinds = new Set(index.map((e) => e.k));
    for (const k of ['Game', 'Player', 'Blog', 'Event guide', 'News', 'Page']) {
      expect(kinds.has(k), k).toBe(true);
    }
    for (const e of index) {
      expect(e.u.startsWith('/'), e.u).toBe(true);
      expect(e.t, e.u).toBeTruthy();
    }
    expect(index.some((e) => e.u === '/search/' || e.u === '/')).toBe(false);
  });

  it('finds the new event guides and a player by name', () => {
    expect(search(index, 'capcom cup')[0].u).toBe('/events/capcom-cup-13/');
    expect(search(index, 'tekken world tour global finals')[0].u).toBe(
      '/events/tekken-world-tour-2026-global-finals/',
    );
    expect(search(index, 'arslan ash')[0].u).toBe('/players/arslan-ash/');
  });

  it('finds articles by the players they mention', () => {
    const urls = search(index, 'punk').map((e) => e.u);
    expect(urls[0]).toBe('/players/punk/');
    expect(urls).toContain('/events/capcom-cup-13/');
  });

  it('stays small enough to load on a phone', () => {
    // Phones download it gzipped (about 26 KB at 450 entries in Dec 2026), so budget that.
    expect(gzipSync(JSON.stringify(index)).length).toBeLessThan(60_000);
  });
});

describe('search page', () => {
  afterEach(() => {
    resetSearchIndex();
    document.body.replaceChildren();
  });

  const setup = (search = '') => {
    const form = document.createElement('form');
    form.dataset.searchForm = '';
    const input = document.createElement('input');
    input.name = 'q';
    form.append(input);
    const container = document.createElement('div');
    document.body.append(form, container);
    const fetchFn = async () => ({ ok: true, json: async () => INDEX });
    const location = { search, pathname: '/search/' };
    return { container, fetchFn, location };
  };
  const tick = () => new Promise((r) => setTimeout(r, 0));

  it('is a live section that never loads player data', () => {
    expect(SECTIONS.search.live).toBe(true);
    expect(SECTIONS.search.players).toBe(false);
  });

  it('shows results for the ?q= query, with titles as links', async () => {
    const { container, fetchFn, location } = setup('?q=atif');
    renderSearch(container, { fetchFn, location });
    await tick();
    await tick();
    const links = [...container.querySelectorAll('.search-title')];
    expect(links.map((a) => a.getAttribute('href'))).toEqual([
      '/players/atif/',
      '/news/#n-tgu-2026',
    ]);
    expect(container.querySelector('[role="status"]').textContent).toContain('2 results');
    expect(document.querySelector('input').value).toBe('atif');
  });

  it('shows a prompt without a query and a message when nothing matches', async () => {
    const { container, fetchFn, location } = setup();
    renderSearch(container, { fetchFn, location });
    await tick();
    expect(container.textContent).toContain('Search news, blog posts');
    const input = document.querySelector('input');
    input.value = 'zzzz';
    document.querySelector('form').dispatchEvent(new Event('submit', { cancelable: true }));
    await tick();
    await tick();
    expect(container.textContent).toContain('No results for “zzzz”');
  });

  it('says so when the index cannot load', async () => {
    const { container, location } = setup('?q=atif');
    renderSearch(container, { fetchFn: async () => ({ ok: false, status: 500 }), location });
    await tick();
    await tick();
    expect(container.textContent).toContain('Search is unavailable');
  });
});
