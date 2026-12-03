import { describe, expect, it } from 'vitest';
import { countryGroups, countrySlug, countrySummary, MIN_PLAYERS } from '../build/countries.js';
import { COUNTRIES, PAGES } from '../build/pages.js';

const GAMES = [
  { id: 'tekken-8', name: 'Tekken 8', short: 'T8', startggTitles: [{ short: 'T8' }] },
  {
    id: 'street-fighter-6',
    name: 'Street Fighter 6',
    short: 'SF6',
    startggTitles: [{ short: 'SF6' }],
  },
];
const player = (name, country, titles, top8, id, games = ['tekken-8']) => ({
  name,
  slug: name.toLowerCase(),
  country,
  games,
  career: {
    startggPlayerId: id,
    byTitle: [
      { short: 'T8', titles, top8 },
      { short: 'T7', titles: 99, top8: 99 },
    ],
  },
});

describe('country pages', () => {
  const players = [
    player('A', 'PK', 1, 5, '1'),
    player('B', 'PK', 9, 20, '2'),
    player('C', 'PK', 3, 9, '3'),
    player('D', 'KR', 5, 5, '4'),
  ];
  const power = [{ game: GAMES[0], pr: { rows: [{ playerId: '1', rank: 2 }] } }];
  const groups = countryGroups(players, GAMES, power);

  it('only lists countries with enough players', () => {
    expect(MIN_PLAYERS).toBe(3);
    expect(groups.map((g) => g.code)).toEqual(['PK']);
    expect(groups[0]).toMatchObject({
      name: 'Pakistan',
      slug: 'pakistan',
      path: '/countries/pakistan/',
    });
  });

  it('ranks by power ranking first, then current-version titles (not older games)', () => {
    const rows = groups[0].games[0].rows;
    expect(rows.map((r) => r.player.name)).toEqual(['A', 'B', 'C']);
    expect(rows[1]).toMatchObject({ titles: 9, top8: 20, power: null });
    expect(groups[0].games).toHaveLength(1); // no SF6 players, no SF6 section
  });

  it('summarises in plain words', () => {
    expect(countrySummary(groups[0])).toContain('3 players from Pakistan');
    expect(countrySlug('KR')).toBe('south-korea');
  });

  it('builds one page per qualifying country', () => {
    for (const c of COUNTRIES) {
      expect(c.players).toBeGreaterThanOrEqual(MIN_PLAYERS);
      expect(PAGES.some((p) => p.kind === 'country' && p.path === c.path)).toBe(true);
    }
    expect(PAGES.some((p) => p.path === '/countries/')).toBe(true);
  });
});
