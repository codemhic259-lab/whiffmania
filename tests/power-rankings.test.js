import { describe, expect, it } from 'vitest';
import {
  eventWeight,
  isPremier,
  placePoints,
  powerRankings,
  MAX_WEIGHT,
  PREMIER_WEIGHT,
} from '../build/power-rankings.js';
import { powerFaq, powerSummary, powerBodyHtml } from '../build/power-rankings-html.js';
import { GAMES, PAGES, POWER_RANKINGS } from '../build/pages.js';

const NOW = Date.parse('2026-12-01T12:00:00Z');
// [eventId, title, placement, entrants, date, online, name, slug]
const ev = (
  place,
  name,
  { entrants = 256, date = '2026-11-01', online = 0, title = 'T8' } = {},
) => [
  name,
  title,
  place,
  entrants,
  date,
  online,
  name,
  `tournament/${name.toLowerCase().replace(/\W+/g, '-')}`,
];
const set = (char) => ['s', 'T8', 1, 'x', 2026, [[char, 3]]];

describe('power ranking rules', () => {
  it('gives placement points that fall off with placing', () => {
    expect([1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49].map(placePoints)).toEqual([
      100, 75, 55, 45, 35, 25, 15, 10, 6, 3, 1, 0,
    ]);
  });

  it('weights by field size (capped) and lifts championship events', () => {
    expect(eventWeight(64, false)).toBe(1);
    expect(eventWeight(256, false)).toBe(2);
    expect(eventWeight(10000, false)).toBe(MAX_WEIGHT);
    expect(eventWeight(32, true)).toBe(PREMIER_WEIGHT);
    expect(isPremier('SNK World Championship 2026')).toBe(true);
    expect(isPremier('Capcom Cup 13')).toBe(true);
    expect(isPremier('TEKKEN World Tour 2026 Global Finals')).toBe(true);
    expect(isPremier('Evo France 2026')).toBe(false);
  });
});

describe('power rankings', () => {
  const caches = [
    {
      playerId: 1,
      name: 'Alpha',
      sets: [set('Dragunov')],
      events: [
        ev(1, 'Big Major', { entrants: 1024 }), // 100 × 4 = 400
        ev(1, 'Online Cup', { online: 1 }),
        ev(1, 'Tiny Local', { entrants: 20 }),
        ev(1, 'Old Major', { date: '2026-08-01' }),
      ],
    },
    {
      playerId: 2,
      name: 'Bravo',
      sets: [set('Zafina')],
      // start.gg missed Bravo's championship win; the curated bracket supplies it, and its
      // TGU entry is the curated "Thaiger Uppercut" under another name (same place, 1 day).
      events: [ev(2, 'TGU 2026', { entrants: 187, date: '2026-11-15' })],
    },
    {
      playerId: 3,
      name: 'Charlie',
      sets: [set('Jin')],
      // Only counts in the last 7 days, so Charlie is new this week.
      events: [ev(2, 'Weekend Open', { entrants: 64, date: '2026-11-29' })],
    },
  ];
  const curated = [
    {
      id: 'b-wc',
      event: 'World Championship 2026',
      sortDate: '2026-11-28',
      entrants: 32,
      placements: [{ place: '1', player: 'Bravo' }],
    },
    {
      id: 'b-tgu',
      event: 'Thaiger Uppercut 2026',
      sortDate: '2026-11-16',
      placements: [{ place: '2', player: 'Bravo' }],
    },
  ];
  const idForName = (n) => ({ Bravo: '2', Alpha: '1', Charlie: '3' })[n] ?? null;
  const pr = powerRankings(caches, 'T8', { now: NOW, curated, idForName });
  const row = (name) => pr.rows.find((r) => r.name === name);

  it('counts only offline finishes at 32+ entrant events in the last 90 days', () => {
    expect(row('Alpha')).toMatchObject({ points: 400, events: 1, main: 'Dragunov' });
    expect(row('Alpha').best).toMatchObject({ name: 'Big Major', place: 1 });
  });

  it('adds hand-checked results start.gg missed, weighting championships up', () => {
    // World Championship win: 100 × 3 = 300. TGU 2nd counted once, with start.gg's 187
    // entrants: 75 × √(187/64) ≈ 128.2. Total ≈ 428.
    expect(row('Bravo').points).toBe(Math.round(300 + 75 * Math.sqrt(187 / 64)));
    expect(row('Bravo').events).toBe(2);
    expect(row('Bravo').best).toMatchObject({ name: 'World Championship 2026', premier: true });
    expect(row('Bravo').best.url).toBe('/brackets/#b-wc');
  });

  it('ranks by points and tracks movement against a week earlier', () => {
    expect(pr.rows.map((r) => [r.rank, r.name])).toEqual([
      [1, 'Bravo'],
      [2, 'Alpha'],
      [3, 'Charlie'],
    ]);
    // A week ago Bravo only had TGU (128) and Alpha had 400.
    expect(row('Bravo').previous).toBe(2);
    expect(row('Alpha').previous).toBe(1);
    expect(row('Charlie').previous).toBe(null);
  });

  it('writes a neutral summary and FAQ, and links players', () => {
    const game = { id: 'tekken-8', name: 'Tekken 8', short: 'T8' };
    expect(powerSummary(pr, game)).toBe(
      'Bravo tops our Tekken 8 power rankings after winning World Championship 2026, ranked from offline results in the last 90 days. Updated daily.',
    );
    expect(powerFaq(pr, game)[0].answer).toContain('Bravo is number one');
    const html = powerBodyHtml(pr, game, {
      player: (id) => (id === '2' ? { name: 'Bravo', path: '/players/bravo/', team: 'T1' } : null),
      characterPath: () => null,
    });
    expect(html).toContain('href="/players/bravo/"');
    expect(html).toContain('Up 1 this week');
    expect(html).toContain('New this week');
  });
});

describe('matching hand-checked results to start.gg', () => {
  it('never swallows a side event won the same weekend as the main event', () => {
    // JeonDDing, Evo France 2026: won the 64-player pre-event on 8 Oct and Evo France on
    // 9 Oct. The Evo France bracket must replace only Evo France.
    const caches = [
      {
        playerId: 9,
        name: 'Winner',
        sets: [],
        events: [
          ev(1, 'Pre-EVO FRANCE tournament', { entrants: 64, date: '2026-10-08' }),
          ev(1, 'EVO FRANCE 2026', { entrants: 975, date: '2026-10-09' }),
        ],
      },
    ];
    const curated = [
      {
        id: 'b-evo-france',
        event: 'Evo France 2026',
        sortDate: '2026-10-09',
        placements: [{ place: '1', player: 'Winner' }],
      },
    ];
    const pr = powerRankings(caches, 'T8', { now: NOW, curated, idForName: () => '9' });
    // Pre-event 100 × 1 + Evo France 100 × √(975/64) ≈ 390 (entrants kept from start.gg).
    expect(pr.rows[0]).toMatchObject({ points: Math.round(100 + 100 * Math.sqrt(975 / 64)) });
    expect(pr.rows[0].events).toBe(2);
  });
});

describe('power ranking pages', () => {
  it('has one page per game plus the index', () => {
    expect(POWER_RANKINGS).toHaveLength(GAMES.length);
    for (const g of GAMES) {
      expect(PAGES.some((p) => p.path === `/power-rankings/${g.id}/` && p.kind === 'power')).toBe(
        true,
      );
    }
    expect(PAGES.some((p) => p.path === '/power-rankings/')).toBe(true);
  });

  it('credits GO1 with the SNK World Championship 2026 win', () => {
    const ff = POWER_RANKINGS.find((x) => x.game.id === 'fatal-fury-city-of-the-wolves').pr;
    const go1 = ff.rows.find((r) => /go1/i.test(r.name));
    if (!ff.until || ff.until > '2027-02-27') return; // outside the 90-day window later on
    expect(go1?.best).toMatchObject({ name: 'SNK World Championship 2026', place: 1 });
  });
});

describe('home form guide', () => {
  it('shows each game’s power top 3 and S tier, linking to both pages', async () => {
    const { homeFormHtml } = await import('../build/home-form-html.js');
    const game = { id: 'tekken-8', short: 'T8', name: 'Tekken 8' };
    const pr = {
      rows: [
        { rank: 1, name: 'A', playerId: '1' },
        { rank: 2, name: 'B', playerId: '2' },
        { rank: 3, name: 'C', playerId: '3' },
        { rank: 4, name: 'D', playerId: '4' },
      ],
    };
    const list = {
      rows: [
        { name: 'Dragunov', tier: 'S' },
        { name: 'Zafina', tier: 'A' },
      ],
    };
    const html = homeFormHtml([{ game, pr }], [{ game, list }], (id) =>
      id === '1' ? { name: 'Alpha', path: '/players/alpha/' } : null,
    );
    expect(html).toContain('href="/players/alpha/"');
    expect(html).toContain('href="/power-rankings/tekken-8/"');
    expect(html).toContain('href="/tier-list/tekken-8/"');
    expect(html).toContain('Dragunov');
    expect(html).not.toContain('Zafina');
    expect(html).not.toMatch(/>D</);
  });
});
