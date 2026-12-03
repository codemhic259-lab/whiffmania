import { describe, expect, it } from 'vitest';
import { weeklyPost } from '../scripts/weekly-power-post.mjs';
import { parsePost } from '../build/blog.js';
import { GAMES } from '../build/pages.js';

const game = GAMES.find((g) => g.id === 'tekken-8');
const row = (rank, previous, name) => ({
  rank,
  previous,
  playerId: `id-${name}`,
  name,
  points: 1000 - rank * 10,
  events: 3,
  main: 'Jin',
  best: { place: rank === 1 ? 1 : 2, name: 'Big Open 2026' },
});
const pr = {
  since: '2026-09-01',
  until: '2026-11-30',
  total: 12,
  rows: Array.from({ length: 12 }, (_, i) =>
    row(i + 1, i === 4 ? 9 : i === 6 ? null : i + 1, `P${i + 1}`),
  ),
};

describe('weekly power rankings post', () => {
  const post = weeklyPost(game, pr, '2026-12-07');

  it('is a valid blog post', () => {
    const p = parsePost(
      post.slug,
      post.md,
      GAMES.map((g) => g.id),
    );
    expect(p.slug).toBe('tekken-8-power-rankings-2026-12-07');
    expect(p.title).toBe('Tekken 8 power rankings, 7 Dec 2026: P1 on top');
    expect(p.description.length).toBeLessThanOrEqual(170);
    expect(p.faq.length).toBe(2);
    expect(p.html).not.toContain('|---|');
  });

  it('reports climbers and new entries from the data', () => {
    expect(post.md).toContain('P5: 9th → **5th**');
    expect(post.md).toContain('P7 enters at **7th**');
    expect(post.md).toContain('1. **P1** (Jin): 990 points, won Big Open 2026 (no change)');
  });

  it('leaves player links to the auto-linker (no hand-written /players/ links)', () => {
    expect(post.md).not.toMatch(/\]\(\/players\//);
  });

  it('skips a game with too few ranked players', () => {
    expect(weeklyPost(game, { ...pr, rows: pr.rows.slice(0, 5) })).toBe(null);
  });
});

describe('weekly post titles', () => {
  it('name the game in full where it fits, so search and Bluesky hashtags match', () => {
    const titles = Object.fromEntries(
      GAMES.map((g) => [
        g.id,
        weeklyPost(g, { ...pr }, '2026-12-03').md.match(/^title: (.*)$/m)[1],
      ]),
    );
    expect(titles['tekken-8']).toMatch(/^Tekken 8 power rankings, 3 Dec 2026/);
    expect(titles['street-fighter-6']).toMatch(/^Street Fighter 6 power rankings/);
    expect(titles['guilty-gear-strive']).toMatch(/^Guilty Gear -Strive- power rankings/);
    // Too long in full, so the name before the colon.
    expect(titles['fatal-fury-city-of-the-wolves']).toMatch(/^Fatal Fury power rankings/);
    for (const t of Object.values(titles)) expect(t.length).toBeLessThanOrEqual(65);
  });
});
