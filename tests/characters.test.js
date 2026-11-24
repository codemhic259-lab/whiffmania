import { describe, expect, it } from 'vitest';
import { characterStats, formatShare, MIN_PLAYERS } from '../src/lib/characters.js';
import { summarisePlayer } from '../scripts/startgg/players.js';
import { renderCharacterStats } from '../src/sections/chart-sections.js';

const player = (slug, characters, notable = true) => ({
  slug,
  name: slug.toUpperCase(),
  notable,
  startgg: { characters },
});
const t8 = (name, games) => ({ name, games, game: 'tekken-8' });

const INDEX = {
  list: [
    player('a', [t8('King', 8), t8('Jack-8', 2)]),
    player('b', [
      t8('King', 4),
      { name: 'Terry', games: 9, game: 'fatal-fury-city-of-the-wolves' },
    ]),
    player('c', [t8('Bob', 6)]),
    player('d', [t8('Jack-8', 5), t8('King', 1)]),
    player('e', [t8('Reina', 4)], false), // no profile: not counted
  ],
};
INDEX.find = (n) => INDEX.list.find((p) => p.name === n) ?? null;

describe('character stats', () => {
  const stats = characterStats(INDEX, 'tekken-8');

  it('counts each game only, and only profiled players', () => {
    expect(stats.players).toBe(4);
    expect(stats.games).toBe(26);
    expect(stats.rows.map((r) => r.name)).toEqual(['King', 'Jack-8', 'Bob']);
  });

  it('works out shares, players and mains', () => {
    const king = stats.rows[0];
    expect(king.games).toBe(13);
    expect(formatShare(king.share)).toBe('50%');
    expect(king.players.map((p) => p.slug)).toEqual(['a', 'b', 'd']);
    expect(king.mains.map((p) => p.slug)).toEqual(['a', 'b']);
    expect(stats.rows[1].mains.map((p) => p.slug)).toEqual(['d']);
    expect(formatShare(3.846)).toBe('3.8%');
  });

  it('renders a chart and table, or nothing for small samples', () => {
    expect(MIN_PLAYERS).toBe(4);
    const el = document.createElement('div');
    renderCharacterStats(el, 'tekken-8', { players: INDEX });
    // Two charts: share of games and share of players.
    expect(el.querySelectorAll('.bar-chart, .chart')).not.toHaveLength(0);
    expect(el.querySelectorAll('.bar-row')).toHaveLength(6);
    expect(el.textContent).toContain('Share of players who play it');
    expect(el.querySelectorAll('.character-table tbody tr')).toHaveLength(3);
    expect(el.textContent).toContain('26 games by 4 profiled players');
    const empty = document.createElement('div');
    renderCharacterStats(empty, 'fatal-fury-city-of-the-wolves', { players: INDEX });
    expect(empty.childElementCount).toBe(0);
  });
});

describe('start.gg character picks per game', () => {
  const ME = '1';
  const slot = (entrantId, playerId) => ({
    entrant: { id: entrantId, participants: [{ player: { id: playerId } }] },
  });
  const pick = (entrant, name) => ({ entrant: { id: entrant }, character: { name } });
  const games = new Map([
    ['43868', 'street-fighter-6'],
    ['73221', 'fatal-fury-city-of-the-wolves'],
  ]);

  it('keeps the same character apart in different games and skips other games', () => {
    const result = summarisePlayer({
      playerId: ME,
      gameByVideogame: games,
      charSets: [
        {
          event: { videogame: { id: 43868 } },
          slots: [slot('a', ME), slot('b', '2')],
          games: [{ selections: [pick('a', 'Terry'), pick('b', 'Ryu')] }],
        },
        {
          event: { videogame: { id: 73221 } },
          slots: [slot('c', ME), slot('d', '2')],
          games: [{ selections: [pick('c', 'Terry')] }, { selections: [pick('c', 'Terry')] }],
        },
        {
          event: { videogame: { id: 1 } }, // not covered
          slots: [slot('e', ME)],
          games: [{ selections: [pick('e', 'Terry')] }],
        },
      ],
    });
    expect(result.characters).toEqual([
      { name: 'Terry', games: 2, game: 'fatal-fury-city-of-the-wolves' },
      { name: 'Terry', games: 1, game: 'street-fighter-6' },
    ]);
  });
});

describe('career picks take priority', () => {
  it('uses whole-career picks when a player has them for that game', () => {
    const p = {
      slug: 'z',
      name: 'Z',
      notable: true,
      career: { characters: [t8('Nina', 40)] },
      startgg: { characters: [t8('King', 2)] },
    };
    const stats = characterStats({ list: [p] }, 'tekken-8');
    expect(stats.rows.map((r) => r.name)).toEqual(['Nina']);
    expect(stats.games).toBe(40);
  });
});

describe('character stats section', () => {
  it('loads the careers dataset, so whole-career picks are used', async () => {
    const { SECTIONS } = await import('../src/sections/index.js');
    expect(SECTIONS['character-stats'].needs('game')).toContain('playersCareers');
    expect(SECTIONS['character-stats'].live).toBeFalsy();
  });
});

describe('share of players', () => {
  it('counts each player once, only for characters they play regularly', () => {
    const idx = {
      list: [
        // King is the main; Bob is 5% of games (a one-off pick): not counted.
        player('p1', [t8('King', 19), t8('Bob', 1)]),
        player('p2', [t8('Bob', 5), t8('King', 5)]),
        player('p3', [t8('Law', 9), t8('King', 1)]), // King 10%: counts
        player('p4', [t8('Law', 3)]),
      ],
    };
    const { rows, players } = characterStats(idx, 'tekken-8');
    const by = Object.fromEntries(rows.map((r) => [r.name, r]));
    expect(players).toBe(4);
    expect(by.King.players.map((p) => p.slug)).toEqual(['p1', 'p2', 'p3']);
    expect(by.King.playerShare).toBe(75);
    expect(by.Bob.players.map((p) => p.slug)).toEqual(['p2']);
    expect(by.Law.playerShare).toBe(50);
  });
});
