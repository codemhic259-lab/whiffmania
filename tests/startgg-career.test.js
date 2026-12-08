import { describe, expect, it } from 'vitest';
import {
  compactSet,
  compactStanding,
  mergeRows,
  serialiseCache,
  summariseCareer,
  titleIndex,
} from '../scripts/startgg/career.js';
import games from '../src/data/games.json';
import { careerFinishes, careerFinishesSection, VISIBLE_FINISHES } from '../build/career-html.js';
import { buildPlayerIndex } from '../src/lib/players.js';

const titles = titleIndex(games);

describe('titleIndex', () => {
  it('maps current and older start.gg titles to site games', () => {
    expect(titles.match('TEKKEN 8')).toMatchObject({ short: 'T8', game: 'tekken-8' });
    expect(titles.match('Tekken 7')).toMatchObject({ short: 'T7', game: 'tekken-8' });
    expect(titles.match('Street Fighter V: Champion Edition')).toMatchObject({ short: 'SFV' });
    expect(titles.match('Guilty Gear -Strive-')).toMatchObject({ game: 'guilty-gear-strive' });
    expect(titles.match('Super Smash Bros. Ultimate')).toBeNull();
  });
  it('lists every game with its current version first', () => {
    for (const g of games) {
      const own = titles.order.filter((t) => t.game === g.id);
      expect(own.length).toBeGreaterThan(0);
    }
    expect(titles.order[0].short).toBe('T8');
    expect(new Set(titles.order.map((t) => t.short)).size).toBe(titles.order.length);
  });
});

const slot = (entrantId, playerId, tag, score) => ({
  entrant: { id: entrantId, participants: [{ player: { id: playerId, gamerTag: tag } }] },
  standing: { stats: { score: { value: score } } },
});
const setNode = (over = {}) => ({
  id: 10,
  winnerId: 'a',
  event: { startAt: Date.UTC(2019, 5, 1) / 1000, videogame: { displayName: 'Tekken 7' } },
  slots: [slot('a', '1', 'Me', 3), slot('b', '2', 'Knee', 1)],
  ...over,
});

describe('compactSet', () => {
  it('compacts a won set in a tracked title', () => {
    expect(compactSet(setNode(), '1', titles)).toEqual({ row: ['10', 'T7', 1, 'Knee', 2019] });
  });
  it('records a loss from the other side', () => {
    expect(compactSet(setNode(), '2', titles).row).toEqual(['10', 'T7', 0, 'Me', 2019]);
  });
  it('reports untracked titles and skips DQs, unfinished and non-singles sets', () => {
    const smash = setNode({ event: { videogame: { displayName: 'Smash Ultimate' } } });
    expect(compactSet(smash, '1', titles)).toEqual({ unmatched: 'Smash Ultimate' });
    const dq = setNode({ slots: [slot('a', '1', 'Me', 0), slot('b', '2', 'Knee', -1)] });
    expect(compactSet(dq, '1', titles)).toBeNull();
    expect(compactSet(setNode({ winnerId: null }), '1', titles)).toBeNull();
    const doubles = setNode({
      slots: [
        slot('a', '1', 'Me', 3),
        { entrant: { id: 'b', participants: [{ player: { id: 2 } }, { player: { id: 3 } }] } },
      ],
    });
    expect(compactSet(doubles, '1', titles)).toBeNull();
    expect(compactSet(setNode(), '99', titles)).toBeNull(); // player not in the set
  });
});

describe('compactStanding', () => {
  it('compacts a result with its event details', () => {
    const r = compactStanding(
      {
        placement: 1,
        entrant: {
          event: {
            id: 5,
            name: 'Tekken 8',
            slug: 'tournament/evo/event/t8',
            numEntrants: 2000,
            startAt: Date.UTC(2025, 7, 1) / 1000,
            isOnline: false,
            videogame: { displayName: 'TEKKEN 8' },
            tournament: { name: 'Evo 2025' },
          },
        },
      },
      titles,
    );
    expect(r.row).toEqual([
      '5',
      'T8',
      1,
      2000,
      '2025-08-01',
      0,
      'Evo 2025',
      'tournament/evo/event/t8',
    ]);
  });
  it('skips incomplete standings', () => {
    expect(compactStanding({ placement: null, entrant: { event: { id: 1 } } }, titles)).toBeNull();
    expect(compactStanding(null, titles)).toBeNull();
  });
});

describe('mergeRows', () => {
  it('dedupes by id with newer rows winning', () => {
    expect(
      mergeRows(
        [
          ['1', 'a'],
          ['2', 'b'],
        ],
        [
          ['2', 'B'],
          ['3', 'c'],
        ],
      ),
    ).toEqual([
      ['1', 'a'],
      ['2', 'B'],
      ['3', 'c'],
    ]);
  });
});

describe('summariseCareer', () => {
  const history = {
    sets: [
      ['1', 'T7', 1, 'Knee', 2019],
      ['2', 'T7', 0, 'Knee', 2019],
      ['3', 'T8', 1, 'Nobody', 2024],
      ['4', 'T8', 1, 'Knee', 2024],
    ],
    events: [
      ['e1', 'T7', 1, 300, '2019-03-02', 0, 'Big Major', 'tournament/a/event/t7'],
      ['e2', 'T8', 5, 64, '2024-05-01', 1, 'Online Cup', 'tournament/b/event/t8'],
      ['e3', 'T8', 33, 500, '2024-08-01', 0, 'Huge Open', ''],
    ],
  };
  const c = summariseCareer(history, titles, new Set(['knee']));

  it('totals the career', () => {
    expect(c).toMatchObject({
      since: '2019-03-02',
      record: { wins: 3, losses: 1 },
      events: 3,
      titles: 1,
      top8: 2,
    });
  });
  it('breaks it down by title in site order', () => {
    expect(c.byTitle.map((t) => [t.short, t.wins, t.losses, t.events, t.titles, t.top8])).toEqual([
      ['T8', 2, 0, 2, 0, 1],
      ['T7', 1, 1, 1, 1, 1],
    ]);
    expect(c.byTitle[1]).toMatchObject({ name: 'Tekken 7', game: 'tekken-8' });
  });
  it('groups sets by year and keeps head-to-head for profiled players only', () => {
    expect(c.byYear).toEqual([
      { year: 2019, wins: 1, losses: 1 },
      { year: 2024, wins: 2, losses: 0 },
    ]);
    expect(c.h2h).toEqual([{ opponent: 'Knee', wins: 2, losses: 1 }]);
  });
  it('lists top-8 finishes newest first with links', () => {
    expect(c.highlights.map((h) => h.tournament)).toEqual(['Online Cup', 'Big Major']);
    expect(c.highlights[1]).toMatchObject({
      placement: 1,
      online: false,
      url: 'https://www.start.gg/tournament/a/event/t7',
    });
  });
  it('handles an empty history', () => {
    expect(summariseCareer({}, titles)).toMatchObject({
      since: null,
      record: null,
      events: 0,
      byTitle: [],
      highlights: [],
    });
  });
});

describe('player index with career data', () => {
  const base = {
    rankings: {
      'tekken-8': {
        title: 'TWT',
        standings: [{ rank: 1, player: 'Arslan Ash', points: 100 }],
      },
    },
  };
  it('attaches the career when the dataset is loaded', () => {
    const index = buildPlayerIndex({
      ...base,
      playersCareers: [{ key: 'arslanash', name: 'Arslan Ash', titles: 9 }],
    });
    expect(index.find('Arslan Ash').career.titles).toBe(9);
    expect(buildPlayerIndex(base).find('Arslan Ash').career).toBeNull();
  });
});

describe('serialiseCache', () => {
  it('writes valid JSON with one row per line', () => {
    const cache = {
      version: 1,
      playerId: '1',
      cursor: 5,
      sets: [['1', 'T8', 1, 'A "B"', 2024]],
      events: [],
    };
    const text = serialiseCache(cache);
    expect(JSON.parse(text)).toEqual(cache);
    expect(text).toContain(`\n    ${JSON.stringify(cache.sets[0])}\n`);
  });
});

describe('career top-8 finishes (build-time HTML)', () => {
  const player = { name: 'Me', career: { startggPlayerId: '42' } };
  const events = Array.from({ length: VISIBLE_FINISHES + 5 }, (_, i) => [
    `e${i}`,
    'T8',
    (i % 8) + 1,
    100,
    `2026-01-${String((i % 28) + 1).padStart(2, '0')}`,
    0,
    i === 0 ? '<script>x</script>' : `Event ${i}`,
    `tournament/t${i}/event/t8`,
  ]);
  const cache = { sets: [], events: [...events, ['far', 'T8', 33, 9, '2026-01-01', 0, 'Out', '']] };
  const read = (id) => (id === '42' ? cache : null);

  it('lists every top-8, newest first, and leaves out worse placings', () => {
    const list = careerFinishes(player, games, read);
    expect(list).toHaveLength(events.length);
    expect(list.every((f) => f.placement <= 8)).toBe(true);
    expect(list[0].date >= list.at(-1).date).toBe(true);
    expect(list[0].titleName).toBe('Tekken 8');
  });

  it('shows the newest finishes and puts the rest behind a toggle', () => {
    const html = careerFinishesSection(player, games, read);
    expect(html).toContain('<details class="older-finishes">');
    expect(html).toContain('Show 5 older finishes');
    expect(html).toContain('href="https://www.start.gg/tournament/t1/event/t8"');
  });

  it('escapes event names', () => {
    const html = careerFinishesSection(player, games, read);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('renders nothing without a start.gg history', () => {
    expect(careerFinishesSection({ name: 'X' }, games, read)).toBe('');
    expect(
      careerFinishesSection({ name: 'X', career: { startggPlayerId: '7' } }, games, read),
    ).toBe('');
    expect(careerFinishesSection({ career: { startggPlayerId: '../x' } }, games, read)).toBe('');
  });
});

describe('career character picks', () => {
  const slot = (entrantId, playerId, tag) => ({
    entrant: { id: entrantId, participants: [{ player: { id: playerId, gamerTag: tag } }] },
  });
  const pick = (entrant, name) => ({ entrant: { id: entrant }, character: { name } });

  it('stores the player’s own picks on the set row, most played first', () => {
    const { row } = compactSet(
      {
        id: 9,
        winnerId: 'a',
        event: { startAt: 1_770_000_000, videogame: { displayName: 'Tekken 8' } },
        slots: [slot('a', 'me', 'Me'), slot('b', 'x', 'Rival')],
        games: [
          { selections: [pick('a', 'King'), pick('b', 'Law')] },
          { selections: [pick('a', 'Bob')] },
          { selections: [pick('a', 'King')] },
        ],
      },
      'me',
      titles,
    );
    expect(row[5]).toEqual([
      ['King', 2],
      ['Bob', 1],
    ]);
  });

  it('adds the event id, with null picks when start.gg has none', () => {
    const { row } = compactSet(
      {
        id: 11,
        winnerId: 'a',
        event: { id: 555, startAt: 1_770_000_000, videogame: { displayName: 'Tekken 8' } },
        slots: [slot('a', 'me', 'Me'), slot('b', 'x', 'Rival')],
      },
      'me',
      titles,
    );
    expect(row.slice(5)).toEqual([null, '555']);
  });

  it('leaves the picks out when start.gg has none', () => {
    const { row } = compactSet(
      {
        id: 10,
        winnerId: 'a',
        event: { startAt: 1_770_000_000, videogame: { displayName: 'Tekken 8' } },
        slots: [slot('a', 'me', 'Me'), slot('b', 'x', 'Rival')],
      },
      'me',
      titles,
    );
    expect(row).toHaveLength(5);
  });

  it('counts picks per current title only', () => {
    const summary = summariseCareer(
      {
        sets: [
          ['1', 'T8', 1, 'A', 2026, [['King', 3]]],
          [
            '2',
            'T8',
            0,
            'B',
            2026,
            [
              ['King', 1],
              ['Bob', 2],
            ],
          ],
          ['3', 'T7', 1, 'C', 2019, [['Lucky Chloe', 5]]], // older title: not counted
          ['4', 'SF6', 1, 'D', 2026, [['Terry', 2]]],
          ['5', 'T8', 1, 'E', 2026],
        ],
        events: [],
      },
      titles,
    );
    expect(summary.characters).toEqual([
      { name: 'King', games: 4, game: 'tekken-8' },
      { name: 'Bob', games: 2, game: 'tekken-8' },
      { name: 'Terry', games: 2, game: 'street-fighter-6' },
    ]);
  });
});
