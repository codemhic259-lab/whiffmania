import { describe, expect, it } from 'vitest';
import {
  buildSections,
  dateLabelFromUnix,
  displayNames,
  splitTag,
  toBracket,
} from '../scripts/startgg/transform.js';

describe('splitTag', () => {
  it('separates sponsor tags from the player name', () => {
    expect(splitTag('VIT | JeonDDing')).toEqual({ player: 'JeonDDing', team: 'VIT' });
    expect(splitTag('TM | RB | Arslan Ash')).toEqual({ player: 'Arslan Ash', team: 'TM | RB' });
    expect(splitTag('Yagami')).toEqual({ player: 'Yagami', team: null });
  });

  it('strips tags from bracket sets and placements', () => {
    const tagged = {
      startAt: 0,
      standings: {
        nodes: [
          { placement: 1, entrant: { name: 'VIT | A' } },
          { placement: 2, entrant: { name: 'B' } },
        ],
      },
      sets: {
        nodes: [
          {
            id: 1,
            round: 3,
            fullRoundText: 'Grand Final',
            slots: [
              { entrant: { name: 'VIT | A' }, standing: { stats: { score: { value: 3 } } } },
              { entrant: { name: 'B' }, standing: { stats: { score: { value: 0 } } } },
            ],
          },
        ],
      },
    };
    const b = toBracket(tagged, { id: 'x', slug: 'tournament/a/event/b' });
    expect(b.champion).toBe('A');
    expect(b.placements[0]).toMatchObject({ player: 'A', team: 'VIT' });
    expect(b.sections[0].rounds[0].sets[0]).toMatchObject({ p1: 'A', p2: 'B' });
    expect(b.sortDate).toBe('1970-01-01');
  });
});

const slot = (name, score) => ({
  entrant: { name },
  standing: { stats: { score: { value: score } } },
});
const set = (id, round, fullRoundText, a, b, phaseOrder = 2) => ({
  id,
  round,
  fullRoundText,
  phaseGroup: { phase: { phaseOrder } },
  slots: [slot(...a), slot(...b)],
});

const event = {
  name: 'TEKKEN 8',
  startAt: Date.UTC(2026, 10, 14) / 1000,
  numEntrants: 187,
  tournament: { name: 'Example Cup', city: 'Bangkok', countryCode: 'TH' },
  standings: {
    nodes: [
      { placement: 2, entrant: { name: 'B' } },
      { placement: 1, entrant: { name: 'A' } },
      { placement: 3, entrant: { name: 'C' } },
      { placement: 4, entrant: { name: 'D' } },
    ],
  },
  sets: {
    nodes: [
      set(10, 3, 'Grand Final Reset', ['B', 0], ['A', 3]),
      set(9, 3, 'Grand Final', ['B', 0], ['A', 3]),
      set(8, -3, 'Losers Final', ['A', 3], ['C', 2]),
      set(7, 2, 'Winners Final', ['B', 3], ['A', 1]),
      set(6, 1, 'Winners Semi-Final', ['A', 3], ['D', 0]),
      set(5, 1, 'Winners Semi-Final', ['B', 3], ['C', 2]),
      set(4, -2, 'Losers Semi-Final', ['C', 3], ['D', 1]),
      // Pools set between two top-cut players: must be ignored (earlier phase).
      set(1, 1, 'Winners Round 1', ['A', 2], ['B', 0], 1),
      // DQ / missing scores: must be ignored.
      set(11, 1, 'Winners Semi-Final', ['A', -1], ['B', 0]),
      // Involves a player outside the top cut: must be ignored.
      set(12, 1, 'Winners Semi-Final', ['A', 3], ['Z', 0]),
    ],
  },
};

describe('dateLabelFromUnix', () => {
  it('formats unix seconds as a UTC calendar date', () => {
    expect(dateLabelFromUnix(Date.UTC(2026, 10, 14) / 1000)).toBe('14 Nov 2026');
    expect(dateLabelFromUnix(undefined)).toBeUndefined();
  });
});

describe('toBracket', () => {
  const bracket = toBracket(event, {
    id: 'b-example',
    slug: 'tournament/example-cup/event/tekken-8',
    tier: 'Master',
  });

  it('maps event metadata and links to start.gg', () => {
    expect(bracket).toMatchObject({
      id: 'b-example',
      event: 'Example Cup',
      tier: 'Master',
      location: 'Bangkok, TH',
      dateLabel: '14 Nov 2026',
      entrants: 187,
      champion: 'A',
      source: {
        name: 'start.gg',
        url: 'https://www.start.gg/tournament/example-cup/event/tekken-8',
      },
    });
  });

  it('sorts placements', () => {
    expect(bracket.placements.map((p) => p.player)).toEqual(['A', 'B', 'C', 'D']);
  });

  it('groups top-cut sets into winners, losers and grand final, in round order', () => {
    expect(bracket.sections.map((s) => s.name)).toEqual([
      'Winners side',
      'Losers side',
      'Grand Final',
    ]);
    const [winners, losers, gf] = bracket.sections;
    expect(winners.rounds.map((r) => r.name)).toEqual(['Winners Semi-Final', 'Winners Final']);
    expect(winners.rounds[0].sets).toHaveLength(2);
    expect(losers.rounds.map((r) => r.name)).toEqual(['Losers Semi-Final', 'Losers Final']);
    expect(gf.rounds.map((r) => r.name)).toEqual(['Grand Final', 'Grand Final Reset']);
  });

  it('throws on missing event data', () => {
    expect(() => toBracket(null, { id: 'x', slug: 'tournament/a/event/b' })).toThrow();
  });

  it('names no champion or placings while the event is still being played', () => {
    const live = toBracket(
      { ...event, state: 'ACTIVE' },
      { id: 'x', slug: 'tournament/a/event/b' },
    );
    expect(live.inProgress).toBe(true);
    expect(live.champion).toBeUndefined();
    expect(live.placements).toEqual([]);
    // Every finished set so far counts, including ones against players outside the top 8.
    const sets = live.sections.flatMap((s) => s.rounds.flatMap((r) => r.sets));
    expect(sets.some((s) => s.p2 === 'Z')).toBe(true);
    // Latest results come from every phase (pools too), while the event is being played.
    const pools = {
      nodes: [
        {
          id: 1,
          round: 2,
          fullRoundText: 'Winners Round 2',
          winnerId: 5,
          slots: [
            { entrant: { name: 'P' }, standing: { stats: { score: { value: 2 } } } },
            { entrant: { name: 'Q' }, standing: { stats: { score: { value: 1 } } } },
          ],
        },
      ],
    };
    const early = toBracket(
      {
        ...event,
        state: 'ACTIVE',
        standings: { nodes: [] },
        sets: { nodes: [] },
        recentSets: pools,
      },
      { id: 'x', slug: 'a' },
    );
    expect(early.recent).toEqual([{ round: 'Winners Round 2', p1: 'P', p2: 'Q', s1: 2, s2: 1 }]);
    expect(toBracket({ ...event, state: 'COMPLETED' }, { id: 'x', slug: 'a' }).champion).toBe('A');
  });
});

describe('buildSections', () => {
  it('returns nothing when no sets qualify', () => {
    expect(buildSections([], new Set(['A']))).toEqual([]);
  });
});

describe('site spelling for start.gg names', () => {
  const display = displayNames([
    { name: 'Atif', aliases: [] },
    { name: 'Arslan Ash', aliases: ['Arslan Siddique'] },
    'Mulgold',
  ]);

  it('uses the site spelling for known players, ignoring case and punctuation', () => {
    expect(display('ATIF')).toBe('Atif');
    expect(display('MulGold')).toBe('Mulgold');
    expect(display('arslan-ash')).toBe('Arslan Ash');
    expect(display('Arslan Siddique')).toBe('Arslan Ash');
    expect(display('Somebody New')).toBe('Somebody New');
  });

  it('applies to champions, placements and sets, and lets config rename the event', () => {
    const event = {
      startAt: 0,
      tournament: { name: 'TGU 2026' },
      standings: {
        nodes: [
          { placement: 1, entrant: { name: 'FAL | ATIF' } },
          { placement: 2, entrant: { name: 'GEN | MulGold' } },
        ],
      },
      sets: {
        nodes: [
          {
            id: 1,
            round: 3,
            fullRoundText: 'Grand Final',
            slots: [
              { entrant: { name: 'FAL | ATIF' }, standing: { stats: { score: { value: 3 } } } },
              { entrant: { name: 'GEN | MulGold' }, standing: { stats: { score: { value: 0 } } } },
            ],
          },
        ],
      },
    };
    const config = { id: 'x', slug: 'tournament/a/event/b', name: 'Thaiger Uppercut 2026' };
    const b = toBracket(event, config, display);
    expect(b.event).toBe('Thaiger Uppercut 2026');
    expect(b.champion).toBe('Atif');
    expect(b.placements[1]).toMatchObject({ player: 'Mulgold', team: 'GEN' });
    expect(b.sections[0].rounds[0].sets[0]).toMatchObject({ p1: 'Atif', p2: 'Mulgold' });
    expect(toBracket(event, { id: 'x', slug: 'tournament/a/event/b' }).event).toBe('TGU 2026');
  });
});
