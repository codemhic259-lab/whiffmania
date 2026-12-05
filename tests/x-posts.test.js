import { describe, expect, it } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { madeSlugs, xLength, xPost } from '../scripts/x-posts.mjs';

const item = (title, description = '') => ({
  title,
  description,
  link: 'https://whiffmania.com/blog/some-very-long-post-slug-for-the-test-2026-12-05/',
});

describe('X posts', () => {
  it('counts links as 23 characters, like X', () => {
    expect(xLength('a https://whiffmania.com/blog/a-very-long-slug/')).toBe(25);
  });

  it('puts the news in the post and the link in the reply', () => {
    const { post, reply } = xPost(
      item('Tekken 8 power rankings, 5 Dec 2026: Arslan Ash on top', 'Short.'),
    );
    expect(post).toMatch(/^Tekken 8 power rankings/);
    expect(post).not.toContain('http');
    expect(post).toMatch(/#Tekken8 #FGC$/);
    expect(reply).toBe(`Full story: ${item('').link}`);
  });

  it('always fits in 280 characters, shortening the summary', () => {
    const { post } = xPost(item('Street Fighter 6 results: '.repeat(3), 'Word '.repeat(200)));
    expect(xLength(post)).toBeLessThanOrEqual(280);
    expect(post).toContain('…');
    expect(post).toMatch(/#SF6 #FGC$/);
  });
});

describe('finding posts already made', () => {
  it('sees post folders sorted into day, posted or skip folders', () => {
    const dir = mkdtempSync(join(tmpdir(), 'xposts-'));
    const folders = [
      '2026-12-05 tekken-8-new-post',
      'Day 1 - Sat 5 Dec/1 - snk-world-championship-2026-finals-recap',
      'posted/2026-12-01 street-fighter-6-old-post',
    ];
    for (const f of folders) {
      mkdirSync(join(dir, f), { recursive: true });
      writeFileSync(join(dir, f, 'post.txt'), 'x');
    }
    const made = madeSlugs(dir);
    expect([...made.keys()].sort()).toEqual([
      'snk-world-championship-2026-finals-recap',
      'street-fighter-6-old-post',
      'tekken-8-new-post',
    ]);
    expect(made.get('snk-world-championship-2026-finals-recap')).toBe(join(dir, folders[1]));
  });
});

describe('power rankings posts', () => {
  it('list the top five instead of the summary', async () => {
    const { readFileSync } = await import('node:fs');
    const md = readFileSync('content/blog/tekken-8-power-rankings-2026-12-03.md', 'utf8');
    const { post, reply } = xPost(
      {
        ...item('Tekken 8 power rankings, 3 Dec 2026: JeonDDing on top', 'x'),
        link: 'https://whiffmania.com/blog/tekken-8-power-rankings-2026-12-03/',
      },
      md,
    );
    expect(post).toMatch(/^Tekken 8 power rankings, 3 Dec 2026\n\n1\. JeonDDing \(Eddy\)\n2\. /);
    expect(post.match(/^\d\. /gm)).toHaveLength(5);
    expect(post).not.toContain('http');
    expect(xLength(post)).toBeLessThanOrEqual(280);
    expect(reply).toContain('tekken-8-power-rankings-2026-12-03');
  });
});
