import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tierList, currentTitle, TIERS } from '../build/tier-list.js';
import {
  guideLinksHtml,
  loadNewFighters,
  loadTierGuides,
  newFightersHtml,
  tierFaq,
  tierSummary,
  tierListBodyHtml,
} from '../build/tier-list-html.js';
import { PAGES, TIER_LISTS, GAMES } from '../build/pages.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
// [eventId, title, placement, entrants, date, online, name, slug]
const ev = (id, place, { entrants = 128, date = '2026-06-01', online = 0, title = 'T8' } = {}) => [
  id,
  title,
  place,
  entrants,
  date,
  online,
  `Event ${id}`,
  `tournament/e${id}`,
];
// [setId, title, won, opponent, year, picks]
const set = (year, picks, title = 'T8') => ['s', title, 1, 'x', year, picks];

const caches = [
  {
    playerId: 1,
    name: 'Alpha',
    sets: [
      set(2026, [['Dragunov', 3]]),
      set(2026, [
        ['Dragunov', 2],
        ['Bob', 1],
      ]),
    ],
    events: [
      ev('a1', 1),
      ev('a2', 3),
      ev('online', 1, { online: 1 }),
      ev('small', 1, { entrants: 40 }),
      ev('ninth', 9),
      ev('old', 1, { date: '2025-11-01' }),
      ev('sf6', 1, { title: 'SF6' }),
    ],
  },
  {
    playerId: 2,
    name: 'Bravo',
    // Only 2025 picks: a 2026 finish falls back to the year before.
    sets: [set(2025, [['Zafina', 5]])],
    events: [ev('b1', 2)],
  },
  { playerId: 3, name: 'Charlie', sets: [set(2026, [['Dragunov', 4]])], events: [ev('c1', 5)] },
  { playerId: 4, name: 'Delta', sets: [], events: [ev('d1', 2)] },
];

describe('tournament tier list', () => {
  const list = tierList(caches, 'T8', { now: NOW });

  it('counts only offline top 8s at 64+ entrant events in the last 12 months', () => {
    // a1, a2, b1, c1 count; online, small, 9th, too old and other-game finishes don't.
    expect(list.total).toBe(4);
    expect(list.events).toBe(4);
    expect(list.since).toBe('2025-12-01');
  });

  it("credits each finish to the player's most-used character that year", () => {
    const drag = list.rows.find((r) => r.name === 'Dragunov');
    expect(drag).toMatchObject({ top8: 3, wins: 1 });
    expect(drag.players.map((p) => [p.name, p.top8])).toEqual([
      ['Alpha', 2],
      ['Charlie', 1],
    ]);
    expect(list.rows.find((r) => r.name === 'Zafina').top8).toBe(1);
  });

  it('skips finishes with no character data rather than guessing', () => {
    expect(list.uncredited).toBe(1);
    expect(list.players).toBe(3);
  });

  it('ranks by top 8s and tiers by share of all top 8s', () => {
    expect(list.rows.map((r) => r.name)).toEqual(['Dragunov', 'Zafina']);
    // 3/4 and 1/4 are both above the S threshold.
    expect(list.rows.every((r) => r.tier === 'S')).toBe(true);
    expect(TIERS.map(([t]) => t)).toEqual(['S', 'A', 'B', 'C']);
  });

  it('describes the method and the leader in plain words', () => {
    const game = { id: 'tekken-8', name: 'Tekken 8', short: 'T8' };
    expect(tierSummary(list, game)).toContain('4 top-8 finishes');
    const faq = tierFaq(list, game);
    expect(faq[0].answer).toContain('Dragunov has the most top-8 finishes (3, 75.0%');
    const html = tierListBodyHtml(list, game, {
      characterPath: (n) => (n === 'Dragunov' ? '/characters/tekken-8/dragunov/' : null),
      playerPath: (id) => (id === '1' ? '/players/alpha/' : null),
    });
    expect(html).toContain('href="/characters/tekken-8/dragunov/"');
    expect(html).toContain('href="/players/alpha/"');
    // Zafina's finishes all come from one player, and the page says so.
    expect(html).toMatch(/Zafina[\s\S]*?1 player/);
  });

  it('adds a Guide link next to characters that have a guide', () => {
    const game = { id: 'tekken-8', name: 'Tekken 8', short: 'T8' };
    const html = tierListBodyHtml(list, game, {
      characterPath: () => null,
      playerPath: () => null,
      guidePath: (n) => (n === 'Dragunov' ? '/blog/dragunov-guide/' : null),
    });
    expect(html).toContain(
      '<a class="tier-guide" href="/blog/dragunov-guide/" aria-label="Dragunov guide">Guide</a>',
    );
    expect(html.match(/class="tier-guide"/g)).toHaveLength(1);
  });

  it('has an empty state instead of an empty table', () => {
    const empty = tierList([], 'T8', { now: NOW });
    expect(empty.rows).toEqual([]);
    expect(tierListBodyHtml(empty, { name: 'Tekken 8' }, {})).toContain('Not enough recent');
  });
});

describe('new fighters line', () => {
  const list = { rows: [{ name: 'Dragunov' }] };
  const reina = {
    name: 'Reina',
    from: 'Tekken 8',
    released: '2026-12-17',
    path: '/blog/reina/',
  };
  const at = (iso) => Date.parse(`${iso}T12:00:00Z`);

  it('is hidden before the release date', () => {
    expect(newFightersHtml([reina], list, at('2026-12-16'))).toBe('');
  });

  it('shows the fighter from release day with a link and the date', () => {
    const html = newFightersHtml([reina], list, at('2026-12-17'));
    expect(html).toContain('Not ranked yet: <a class="text-link" href="/blog/reina/">Reina</a>');
    expect(html).toContain('(from Tekken 8), released 17 December 2026');
  });

  it('is hidden after 90 days or once the fighter is ranked', () => {
    expect(newFightersHtml([reina], list, at('2027-03-17'))).toBe('');
    expect(newFightersHtml([reina], { rows: [{ name: 'reina' }] }, at('2026-12-20'))).toBe('');
  });

  it('reads the data file as games keyed by id', () => {
    expect(typeof loadNewFighters()).toBe('object');
  });
});

describe('tier list guide links', () => {
  it('lists the links under the tiers, or nothing', () => {
    const game = { name: 'Fatal Fury: City of the Wolves' };
    expect(guideLinksHtml(game, [])).toBe('');
    expect(guideLinksHtml(game, [{ text: 'Roster', path: '/blog/roster/' }])).toBe(
      '<p class="source-line">More on Fatal Fury: City of the Wolves: <a class="text-link" href="/blog/roster/">Roster</a></p>',
    );
  });

  it('only points at posts that exist', () => {
    const slugs = new Set(readdirSync('content/blog').map((f) => f.replace(/\.md$/, '')));
    for (const g of Object.values(loadTierGuides())) {
      const paths = [
        ...(g.links ?? []).map((l) => l.path),
        ...Object.values(g.characters ?? {}),
        ...Object.values(g.guides ?? {}),
      ];
      for (const path of paths) expect(slugs.has(path.replace(/^\/blog\/|\/$/g, ''))).toBe(true);
    }
  });
});

describe('tier list pages', () => {
  it('has one page per game plus the index, using each game’s current title', () => {
    expect(GAMES.map(currentTitle)).toEqual(['T8', 'SF6', 'CotW', 'GGST']);
    expect(TIER_LISTS).toHaveLength(GAMES.length);
    for (const g of GAMES) {
      expect(PAGES.some((p) => p.path === `/tier-list/${g.id}/` && p.kind === 'tier')).toBe(true);
    }
    expect(PAGES.some((p) => p.path === '/tier-list/')).toBe(true);
  });
});

describe('tier list titles', () => {
  it('names the month and uses the searched spelling', async () => {
    const { tierTitle } = await import('../build/pages.js');
    const until = '2026-12-07';
    expect(tierTitle({ name: 'Tekken 8', short: 'T8' }, { until })).toBe(
      'Tekken 8 Tier List (December 2026) | Whiffmania',
    );
    expect(tierTitle({ name: 'Guilty Gear -Strive-', short: 'GGST' }, { until })).toBe(
      'Guilty Gear Strive Tier List (December 2026) | Whiffmania',
    );
    expect(tierTitle({ name: 'Tekken 8', short: 'T8' }, {})).toBe(
      'Tekken 8 Tier List: Tournament Results | Whiffmania',
    );
    expect(tierTitle({ name: 'Fatal Fury: City of the Wolves', short: 'FF CotW' }, { until })).toBe(
      'Fatal Fury City of the Wolves Tier List (December 2026)',
    );
  });
});

describe('character page titles', () => {
  it('use "best <character> players", the searched game name and the year', async () => {
    const { characterTitle } = await import('../build/pages.js');
    expect(characterTitle({ name: 'Lee' }, { name: 'Tekken 8' }, 2026)).toBe(
      'Best Lee Players in Tekken 8 (2026) & Pick Rate | Whiffmania',
    );
    expect(characterTitle({ name: 'Sol' }, { name: 'Guilty Gear -Strive-' }, 2026)).toBe(
      'Best Sol Players in Guilty Gear Strive (2026) | Whiffmania',
    );
    expect(
      characterTitle({ name: 'Mr. Karate' }, { name: 'Fatal Fury: City of the Wolves' }, 2026),
    ).toBe('Best Mr. Karate Players in Fatal Fury (2026) | Whiffmania');
  });
});

describe('gear picks under tier lists', () => {
  it('links each pick to Amazon with the tag, sponsored rel and the Associates notice', async () => {
    const { gearPicksHtml } = await import('../build/tier-list-html.js');
    // The test environment swaps in its own URL class, so read the data file directly.
    const picks = (await import('../src/data/gear-picks.json')).default;
    expect(picks.length).toBeGreaterThan(0);
    const html = gearPicksHtml(picks, { amazonTag: 'whiffmania-20' });
    for (const p of picks) expect(html).toContain(p.name);
    expect(html.match(/tag=whiffmania-20/g)).toHaveLength(picks.length);
    expect(html.match(/rel="sponsored nofollow noopener"/g)).toHaveLength(picks.length);
    expect(html).toContain('As an Amazon Associate');
  });

  it('shows nothing without an Amazon tag', async () => {
    const { gearPicksHtml } = await import('../build/tier-list-html.js');
    const picks = (await import('../src/data/gear-picks.json')).default;
    expect(gearPicksHtml(picks, { amazonTag: '' })).toBe('');
  });
});
