import { describe, expect, it } from 'vitest';
import { h2hPairs, leadText, pairPath, pairSlug, winRate } from '../src/lib/h2h.js';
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
