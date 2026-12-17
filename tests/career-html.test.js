import { describe, expect, it } from 'vitest';
import { curatedMatch } from '../build/career-html.js';

const tgu = {
  game: 'tekken-8',
  event: 'Thaiger Uppercut 2026',
  place: '7',
  sortDate: '2026-11-15',
  entrants: 187,
};
const finish = (over = {}) => ({
  game: 'tekken-8',
  tournament: 'TGU 2026',
  date: '2026-11-14',
  placement: 7,
  entrants: 187,
  ...over,
});

describe('curatedMatch', () => {
  it('matches a start.gg finish to the hand-checked result under another name', () => {
    expect(curatedMatch(finish(), [tgu])).toBe(tgu);
  });

  it('matches by name within 4 days even without entrant counts', () => {
    const evo = { ...tgu, event: 'Evo 2026', sortDate: '2026-08-02', entrants: null };
    expect(
      curatedMatch(finish({ tournament: 'Evo 2026', date: '2026-07-30', entrants: 2000 }), [evo]),
    ).toBe(evo);
  });

  it('does not match a different place, game, week or field size', () => {
    expect(curatedMatch(finish({ placement: 5 }), [tgu])).toBeNull();
    expect(curatedMatch(finish({ game: 'street-fighter-6' }), [tgu])).toBeNull();
    expect(curatedMatch(finish({ date: '2026-11-07' }), [tgu])).toBeNull();
    // A side event the same weekend with the same placement is a different result.
    expect(curatedMatch(finish({ tournament: 'TGU Side', entrants: 40 }), [tgu])).toBeNull();
  });

  it('returns null with no hand-checked results', () => {
    expect(curatedMatch(finish(), undefined)).toBeNull();
  });
});
