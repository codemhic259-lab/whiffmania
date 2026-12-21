import { describe, expect, it } from 'vitest';
import { h2hPairs, leadText, pairHistories, pairPath, pairSlug, winRate } from '../src/lib/h2h.js';
import { h2hBodyHtml, h2hFaq, h2hListHtml, h2hSummary } from '../build/h2h-html.js';
import { H2H_PAIRS, PAGES } from '../build/pages.js';
import games from '../src/data/games.json';

const player = (slug, name, h2h = [], extra = {}) => ({
  slug,
  name,
  notable: true,
  games: ['tekken-8'],
  career: { h2h, record: { wins: 10, losses: 5 }, titles: 2, events: 9, top8: 4 },
  ...extra,
});

function index(list) {
  return { list, find: (n) => list.find((p) => p.name === n) ?? null };
}

describe('head-to-head pairs', () => {
  const atif = player('atif', 'Atif', [{ opponent: 'Arslan Ash', wins: 9, losses: 11 }]);
  const arslan = player('arslan-ash', 'Arslan Ash', [
    { opponent: 'Atif', wins: 10, losses: 9 }, // older, smaller count
    { opponent: 'Knee', wins: 3, losses: 1 },
  ]);
  const knee = player('knee', 'Knee', [{ opponent: 'Arslan Ash', wins: 1, losses: 3 }]);
  const pairs = h2hPairs(index([atif, arslan, knee]));

  it('stores each pair once, alphabetically, from the larger count', () => {
    expect(pairs).toHaveLength(1); // Knee pair has only 4 sets
    const [p] = pairs;
    expect(p.slug).toBe('arslan-ash-vs-atif');
    expect([p.a.slug, p.b.slug]).toEqual(['arslan-ash', 'atif']);
    expect([p.aWins, p.bWins, p.sets]).toEqual([11, 9, 20]);
  });

  it('can lower the minimum, and skips players without a profile', () => {
    expect(h2hPairs(index([atif, arslan, knee]), { minSets: 4 })).toHaveLength(2);
    const ghost = { ...knee, notable: false };
    expect(h2hPairs(index([atif, arslan, ghost]), { minSets: 1 })).toHaveLength(1);
  });

  it('describes the lead, ties and win rates', () => {
    expect(pairSlug('b', 'a')).toBe('a-vs-b');
    expect(pairPath('atif', 'arslan-ash')).toBe('/head-to-head/arslan-ash-vs-atif/');
    expect(leadText(pairs[0])).toBe('Arslan Ash leads Atif 11–9');
    expect(leadText({ ...pairs[0], aWins: 5, bWins: 5 })).toBe(
      'Arslan Ash and Atif are level at 5–5',
    );
    expect(winRate({ wins: 3, losses: 1 })).toBe(75);
    expect(winRate(null)).toBeNull();
  });

  it('builds an answer-first summary, FAQ and escaped HTML', () => {
    const [p] = pairs;
    expect(h2hSummary(p, games)).toBe(
      'Arslan Ash leads Atif 11–9 in their 20 sets on start.gg. Both compete in Tekken 8.',
    );
    const faq = h2hFaq(p, games);
    expect(faq[0].answer).toContain('Arslan Ash leads Atif 11–9');
    expect(faq.map((f) => f.id)).toContain('faq-h2h-games');
    const evil = { ...p, a: { ...p.a, name: '<script>x</script>', team: '<b>' } };
    const html = h2hBodyHtml(evil, games, [evil]);
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<b>');
    expect(html).toContain('href="/players/atif/"');
  });
});

describe('published head-to-head pages', () => {
  it('exist for real rivalries with enough sets', () => {
    expect(H2H_PAIRS.length).toBeGreaterThan(20);
    const paths = new Set(PAGES.map((p) => p.path));
    for (const pair of H2H_PAIRS) {
      expect(pair.sets).toBeGreaterThanOrEqual(5);
      expect(pair.aWins + pair.bWins).toBe(pair.sets);
      expect(pair.a.slug < pair.b.slug).toBe(true);
      expect(paths.has(`/head-to-head/${pair.slug}/`), pair.slug).toBe(true);
      expect(paths.has(`/players/${pair.a.slug}/`)).toBe(true);
      expect(paths.has(`/players/${pair.b.slug}/`)).toBe(true);
    }
  });

  it('have unique titles and descriptions of a sensible length', () => {
    const pages = PAGES.filter((p) => p.kind === 'h2h');
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.title.length).toBeLessThanOrEqual(80);
      expect(p.description.length).toBeGreaterThan(40);
    }
  });

  it('are listed on the players page, most-played first', () => {
    const html = h2hListHtml(H2H_PAIRS);
    expect(html).toContain(`href="/head-to-head/${H2H_PAIRS[0].slug}/"`);
    expect(html.match(/class="h2h-link"/g)).toHaveLength(Math.min(24, H2H_PAIRS.length));
  });
});

describe('head-to-head set history', () => {
  const atif = player('atif', 'Atif', [], { career: { startggPlayerId: 2 } });
  const arslan = player('arslan-ash', 'Arslan Ash', [], { career: { startggPlayerId: 1 } });
  const idx = index([atif, arslan]);
  const pair = { slug: 'arslan-ash-vs-atif', a: arslan, b: atif, aWins: 3, bWins: 2, sets: 5 };
  const caches = [
    {
      playerId: '1',
      sets: [
        ['s1', 'T8', 1, 'Atif', 2026, [['Nina', 3]]],
        ['s2', 'T8', 0, 'Atif', 2026],
        [
          's3',
          'T8',
          1,
          'Atif',
          2025,
          [
            ['Nina', 2],
            ['Anna', 2],
          ],
        ],
        ['s4', 'T7', 1, 'Atif', 2023],
        ['s5', 'T7', 0, 'Atif', 2023],
        ['s6', 'T8', 1, 'Someone else', 2026],
      ],
    },
    // Atif's own copy is older (fewer sets), so Arslan Ash's side is used.
    { playerId: '2', sets: [['s1', 'T8', 0, 'Arslan Ash', 2026, [['Bryan', 2]]]] },
  ];
  const h = pairHistories(caches, idx, [pair]).get(pair.slug);

  it('groups sets by year and game from the fuller side, newest first', () => {
    expect(h.sets).toBe(5);
    expect(h.years).toEqual([
      { year: 2026, game: 'T8', aWins: 1, bWins: 1 },
      { year: 2025, game: 'T8', aWins: 1, bWins: 0 },
      { year: 2023, game: 'T7', aWins: 1, bWins: 1 },
    ]);
  });

  it('counts each player’s own character picks', () => {
    expect(h.picks.a).toEqual([
      { name: 'Nina', games: 5 },
      { name: 'Anna', games: 2 },
    ]);
    expect(h.picks.b).toEqual([{ name: 'Bryan', games: 2 }]);
  });

  it('shows the years, picks and a "last played" answer on the page', () => {
    const withHistory = { ...pair, history: h };
    const html = h2hBodyHtml(withHistory, games, []);
    expect(html).toContain('Year by year');
    expect(html).toMatch(
      /<th scope="row">2023<\/th><td>Tekken 7<\/td><td>1<\/td><td>1<\/td><td>level 1–1<\/td>/,
    );
    expect(html).toContain('Nina (5 games)');
    const last = h2hFaq(withHistory, games).find((f) => f.id === 'faq-h2h-last');
    expect(last.answer).toBe(
      'Their most recent sets on start.gg were in 2026, in Tekken 8: 2 sets, level 1–1.',
    );
    expect(h2hBodyHtml(pair, games, [])).not.toContain('Year by year');
    expect(h2hFaq(pair, games).some((f) => f.id === 'faq-h2h-last')).toBe(false);
  });
});

describe('head-to-head meetings by event', () => {
  const atif = player('atif', 'Atif', [], { career: { startggPlayerId: 2 } });
  const arslan = player('arslan-ash', 'Arslan Ash', [], { career: { startggPlayerId: 1 } });
  const pair = { slug: 'arslan-ash-vs-atif', a: arslan, b: atif, aWins: 2, bWins: 2, sets: 4 };
  const caches = [
    {
      playerId: '1',
      sets: [
        ['s1', 'T8', 1, 'Atif', 2026, null, 'e2'],
        ['s2', 'T8', 0, 'Atif', 2026, null, 'e2'],
        ['s3', 'T8', 1, 'Atif', 2025, null, 'e1'],
        ['s4', 'T7', 0, 'Atif', 2023],
      ],
      events: [
        ['e1', 'T8', 1, 300, '2025-08-01', 0, 'Evo 2025', 'tournament/evo/event/t8'],
        ['e2', 'T8', 2, 120, '2026-11-14', 0, 'Thaiger Uppercut 2026', ''],
      ],
    },
  ];
  const h = pairHistories(caches, index([atif, arslan]), [pair]).get(pair.slug);

  it('groups sets with a known event, newest first', () => {
    expect(h.meetings).toEqual([
      {
        tournament: 'Thaiger Uppercut 2026',
        date: '2026-11-14',
        url: null,
        game: 'T8',
        aWins: 1,
        bWins: 1,
      },
      {
        tournament: 'Evo 2025',
        date: '2025-08-01',
        url: 'https://www.start.gg/tournament/evo/event/t8',
        game: 'T8',
        aWins: 1,
        bWins: 0,
      },
    ]);
    expect(h.years.reduce((n, r) => n + r.aWins + r.bWins, 0)).toBe(4);
  });

  it('lists them on the page and says how many sets are not listed', () => {
    const html = h2hBodyHtml({ ...pair, history: h }, games, []);
    expect(html).toContain('Where they met');
    expect(html).toContain('href="https://www.start.gg/tournament/evo/event/t8"');
    expect(html).toMatch(/Thaiger Uppercut 2026.*level 1–1/);
    expect(html).toContain('1 other set counts in the table above but isn’t listed here.');
  });
});

describe('head-to-head pages in search engines', () => {
  it('offers only rivalries with at least H2H_INDEX_MIN_SETS sets to search engines', async () => {
    const { H2H_INDEX_MIN_SETS } = await import('../src/lib/h2h.js');
    const { indexablePages } = await import('../build/pages.js');
    const h2h = PAGES.filter((p) => p.kind === 'h2h');
    expect(h2h.length).toBe(H2H_PAIRS.length);
    for (const p of h2h) expect(Boolean(p.noindex)).toBe(p.pair.sets < H2H_INDEX_MIN_SETS);
    const indexed = new Set(indexablePages().map((p) => p.path));
    for (const p of h2h) expect(indexed.has(p.path)).toBe(p.pair.sets >= H2H_INDEX_MIN_SETS);
  });

  it('keeps every head-to-head page in the on-site search', async () => {
    const { buildSearchIndex } = await import('../build/search-index.js');
    const index = JSON.stringify(buildSearchIndex());
    for (const p of H2H_PAIRS) expect(index).toContain(`/head-to-head/${p.slug}/`);
  });
});
