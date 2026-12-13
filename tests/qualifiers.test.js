import { describe, expect, it } from 'vitest';
import qualifiers from '../src/data/qualifiers.json';
import games from '../src/data/games.json';
import { buildPlayerIndex, playerKey, qualificationFact } from '../src/lib/players.js';
import { loadBuildData } from '../build/data.js';
import { PLAYERS } from '../build/pages.js';

describe('world finals qualifiers data', () => {
  it('belongs to real games and sources every player once', () => {
    const gameIds = games.map((g) => g.id);
    for (const q of qualifiers) {
      expect(gameIds).toContain(q.game);
      expect(q.event).toBeTruthy();
      const keys = q.players.map((p) => playerKey(p.name));
      expect(new Set(keys).size, `${q.id} duplicates`).toBe(keys.length);
      for (const p of q.players) {
        expect(p.via, p.name).toBeTruthy();
        expect(p.source?.url?.startsWith('https://'), p.name).toBe(true);
      }
    }
  });
});

describe('qualifiers in the player index', () => {
  const q = {
    id: 'q',
    game: 'g',
    event: 'Test Cup',
    guide: '/events/test-cup/',
    players: [
      { name: 'Alpha', via: 'Last year’s champion', source: { name: 'S', url: 'https://x.y/' } },
    ],
  };

  it('gives a qualified player a profile with the route and source', () => {
    const alpha = buildPlayerIndex({ qualifiers: [q] }).find('alpha');
    expect(alpha.notable).toBe(true);
    expect(alpha.games).toEqual(['g']);
    expect(alpha.qualifications).toEqual([
      expect.objectContaining({ event: 'Test Cup', guide: '/events/test-cup/' }),
    ]);
    expect(qualificationFact(alpha.qualifications[0])).toBe(
      'Qualified for Test Cup: Last year’s champion',
    );
  });

  it('adds the qualification to an existing player instead of a duplicate', () => {
    const both = buildPlayerIndex({
      qualifiers: [q],
      brackets: [
        { id: 'b', game: 'g', event: 'Cup', placements: [{ place: '2', player: 'ALPHA' }] },
      ],
    });
    expect(both.list.filter((p) => p.key === 'alpha')).toHaveLength(1);
    expect(both.find('Alpha').placements).toHaveLength(1);
    expect(both.find('Alpha').qualifications).toHaveLength(1);
  });

  it('builds a profile page for every real qualifier', () => {
    const real = buildPlayerIndex(loadBuildData());
    for (const entry of qualifiers[0].players) {
      const p = real.find(entry.name);
      expect(p?.notable, entry.name).toBe(true);
      expect(
        PLAYERS.some((x) => x.slug === p.slug),
        entry.name,
      ).toBe(true);
    }
  });
});
