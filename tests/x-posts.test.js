import { describe, expect, it } from 'vitest';
import { xLength, xPost } from '../scripts/x-posts.mjs';

const item = (title, description = '') => ({
  title,
  description,
  link: 'https://whiffmania.com/blog/some-very-long-post-slug-for-the-test-2026-12-05/',
});

describe('X posts', () => {
  it('counts links as 23 characters, like X', () => {
    expect(xLength('a https://whiffmania.com/blog/a-very-long-slug/')).toBe(25);
  });

  it('has the title, link and the game hashtags', () => {
    const post = xPost(item('Tekken 8 power rankings, 5 Dec 2026: Arslan Ash on top', 'Short.'));
    expect(post).toMatch(/^Tekken 8 power rankings/);
    expect(post).toContain('https://whiffmania.com/blog/');
    expect(post).toMatch(/#Tekken8 #FGC$/);
  });

  it('always fits in 280 characters, shortening the description', () => {
    const post = xPost(item('Street Fighter 6 results: '.repeat(3), 'Word '.repeat(200)));
    expect(xLength(post)).toBeLessThanOrEqual(280);
    expect(post).toContain('…');
    expect(post).toMatch(/#SF6 #FGC$/);
  });
});
