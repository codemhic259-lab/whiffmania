import { describe, expect, it } from 'vitest';
import { indexablePages, POSTS, seoTitle, TITLE_MAX } from '../build/pages.js';
import { buildLlmsTxt, LLMS_LATEST } from '../build/site-files.js';
import { loadBuildData } from '../build/data.js';

describe('search result snippets', () => {
  const pages = indexablePages();

  it('keeps every title short enough to show in full', () => {
    for (const p of pages) expect(p.title.length, p.path).toBeLessThanOrEqual(TITLE_MAX);
  });

  it('gives every page a unique, useful description', () => {
    for (const p of pages) {
      expect(p.description.length, p.path).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.path).toBeLessThanOrEqual(170);
      expect(p.description, p.path).not.toMatch(/ {2}/);
    }
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
  });

  it('picks the first title that fits, and shortens at a word boundary', () => {
    expect(seoTitle('Short', 'Other')).toBe('Short | Whiffmania');
    const long = 'A very long blog post title that keeps going well past the limit here';
    const t = seoTitle(long);
    expect(t.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(t.endsWith('…')).toBe(true);
    expect(long.startsWith(t.slice(0, -1))).toBe(true);
    expect(t.slice(0, -1).endsWith(' ')).toBe(false);
  });
});

describe('llms.txt', () => {
  const text = buildLlmsTxt('https://s.test', loadBuildData());

  it('stays concise: sections, guides and the top rivalries, not every page', () => {
    expect(text).toContain('## Head-to-head records (most played)');
    expect((text.match(/\/head-to-head\//g) ?? []).length).toBeLessThanOrEqual(20);
    expect(text).toContain('https://s.test/events/capcom-cup-13/');
    expect(text.length).toBeLessThan(30_000);
  });

  it('lists only the newest posts and champions, so it doesn’t grow every day', () => {
    const section = (name) => text.split(`## ${name}\n`)[1]?.split('\n## ')[0] ?? '';
    const blog = section('Blog').match(/^- \[/gm) ?? [];
    const champs = section('Recent champions').match(/^- /gm) ?? [];
    expect(blog.length).toBeLessThanOrEqual(LLMS_LATEST);
    expect(champs.length).toBeLessThanOrEqual(LLMS_LATEST);
    if (POSTS.length > LLMS_LATEST) expect(section('Blog')).toContain('https://s.test/blog/');
  });

  it('formats points with separators', () => {
    expect(text).toMatch(/: \d{1,3},\d{3} points/);
  });
});
