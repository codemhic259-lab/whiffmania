import { describe, expect, it } from 'vitest';
import {
  loadPosts,
  parseFrontMatter,
  parsePost,
  renderInline,
  renderMarkdown,
  safeHref,
} from '../build/blog.js';
import { postCardHtml } from '../build/blog-html.js';
import { buildFeed } from '../build/site-files.js';
import { blogPostingNode } from '../build/structured-data.js';
import games from '../src/data/games.json';

const GAME_IDS = games.map((g) => g.id);

const post = (front, body = 'Hello **world**.') => `---\n${front}\n---\n${body}`;
const FRONT = `title: A: title with colon
description: Short description.
publishedAt: 2026-11-18T10:00:00Z
game: tekken-8
author: Whiffmania Staff
sources:
  - Source One | https://example.com/one`;

describe('front matter', () => {
  it('reads values and lists (values may contain colons)', () => {
    const { meta, body } = parseFrontMatter(post(FRONT));
    expect(meta.title).toBe('A: title with colon');
    expect(meta.sources).toEqual(['Source One | https://example.com/one']);
    expect(body).toBe('Hello **world**.');
  });
  it('requires front matter', () => {
    expect(() => parseFrontMatter('no front matter')).toThrow(/front matter/);
  });
});

describe('Markdown rendering is safe', () => {
  it('escapes raw HTML', () => {
    const html = renderInline('<script>alert(1)</script> & <img src=x onerror=y>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('<img');
    expect(html).toContain('&lt;script&gt;');
  });
  it('only links https and root-relative URLs', () => {
    expect(safeHref('https://example.com/a?b=1')).toBe('https://example.com/a?b=1');
    expect(safeHref('/games/tekken-8/')).toBe('/games/tekken-8/');
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('http://example.com')).toBeNull();
    expect(safeHref('//evil.example')).toBeNull();
    expect(renderInline('[x](javascript:alert(1))')).not.toContain('href');
  });
  it('escapes link text and attributes', () => {
    const html = renderInline('[<b>x</b>](https://example.com/?a="b")');
    expect(html).toContain('&lt;b&gt;x&lt;/b&gt;');
    expect(html).toContain('&quot;');
    expect(html).toContain('rel="noopener"');
  });
  it('lets bold wrap a link without touching the URL', () => {
    expect(renderInline('**[A_b](/players/a_b_c/)** x')).toBe(
      '<strong><a class="text-link" href="/players/a_b_c/">A_b</a></strong> x',
    );
  });
  it('renders _italic_ but leaves snake_case alone', () => {
    expect(renderInline('_City of the Wolves_ and snake_case_name')).toBe(
      '<em>City of the Wolves</em> and snake_case_name',
    );
  });
  it('renders bold, italic and internal links', () => {
    expect(renderInline('**a** and *b* [c](/blog/)')).toBe(
      '<strong>a</strong> and <em>b</em> <a class="text-link" href="/blog/">c</a>',
    );
  });
});

describe('Markdown blocks', () => {
  it('renders headings with ids, lists, quotes and paragraphs', () => {
    const { html, headings } = renderMarkdown(
      '## The format\n\n- one\n- two\n\n1. first\n2. second\n\n> quoted\n> text\n\nPlain\ntext.',
    );
    expect(html).toContain('<h2 id="the-format">The format</h2>');
    expect(html).toContain('<ul><li>one</li><li>two</li></ul>');
    expect(html).toContain('<ol><li>first</li><li>second</li></ol>');
    expect(html).toContain('<blockquote><p>quoted text</p></blockquote>');
    expect(html).toContain('<p>Plain text.</p>');
    expect(headings).toEqual([{ id: 'the-format', text: 'The format' }]);
  });
});

describe('parsePost validation', () => {
  it('parses a valid post', () => {
    const p = parsePost('my-post', post(FRONT), GAME_IDS);
    expect(p).toMatchObject({ slug: 'my-post', game: 'tekken-8', readMinutes: 1 });
    expect(p.sources).toEqual([{ name: 'Source One', url: 'https://example.com/one' }]);
    expect(p.updatedAt).toBe(p.publishedAt);
  });
  it('rejects bad slugs, missing fields, unknown games and unsourced posts', () => {
    expect(() => parsePost('Bad Slug', post(FRONT), GAME_IDS)).toThrow(/file name/);
    expect(() => parsePost('p', post(FRONT.replace(/^title.*$/m, '')), GAME_IDS)).toThrow(
      /missing "title"/,
    );
    expect(() => parsePost('p', post(FRONT.replace('tekken-8', 'nope')), GAME_IDS)).toThrow(
      /unknown game/,
    );
    expect(() =>
      parsePost('p', post(FRONT.replace('https://example.com/one', 'http://x.com')), GAME_IDS),
    ).toThrow(/source must be/);
    const unsourced = FRONT.split('\nsources:')[0];
    expect(() => parsePost('p', post(unsourced), GAME_IDS)).toThrow(/source is required/);
  });
});

describe('published posts', () => {
  const posts = loadPosts(GAME_IDS);

  it('are valid, newest first, with unique slugs', () => {
    expect(posts.length).toBeGreaterThanOrEqual(3);
    expect(new Set(posts.map((p) => p.slug)).size).toBe(posts.length);
    const dates = posts.map((p) => new Date(p.publishedAt).getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
  });

  it('only link to pages that exist', async () => {
    const { PAGES } = await import('../build/pages.js');
    const paths = new Set(PAGES.map((p) => p.path));
    for (const p of posts) {
      for (const [, href] of p.html.matchAll(/href="(\/[^"#]*)"/g)) {
        expect(paths.has(href), `${p.slug} links to ${href}`).toBe(true);
      }
    }
  });

  it('render as cards, feed items and BlogPosting data', () => {
    const p = posts[0];
    expect(postCardHtml(p, games)).toContain(`href="/blog/${p.slug}/"`);
    const feed = buildFeed('https://site.test', [], posts);
    expect(feed).toContain(`<link>https://site.test/blog/${p.slug}/</link>`);
    const node = blogPostingNode(p, 'https://site.test', games);
    expect(node).toMatchObject({ '@type': 'BlogPosting', headline: p.title });
    expect(node.citation.length).toBe(p.sources.length);
  });
});
