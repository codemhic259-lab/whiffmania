import { describe, expect, it } from 'vitest';
import {
  extractFaq,
  loadPosts,
  parseFrontMatter,
  parsePost,
  renderInline,
  renderMarkdown,
  safeHref,
} from '../build/blog.js';
import { homePosts, postBodyHtml, postCardHtml } from '../build/blog-html.js';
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
  it('strips YAML-style quotes around a value', () => {
    const read = (v) => parseFrontMatter(`---\ntitle: ${v}\n---\n`).meta.title;
    expect(read(`'Kobayan spotlight: record'`)).toBe('Kobayan spotlight: record');
    expect(read(`"Go1: world champion"`)).toBe('Go1: world champion');
    expect(read(`'Jack-O''s guide'`)).toBe("Jack-O's guide");
    // Quotes that don't wrap the whole value stay.
    expect(read(`'Sol' vs 'Ky'`)).toBe(`'Sol' vs 'Ky'`);
    expect(read(`Don't panic`)).toBe(`Don't panic`);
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

  it('keeps heading ids unique when a section and an FAQ share wording', () => {
    const { html } = renderMarkdown('## What is Rage?\n\nText.\n\n### What is Rage?\n\nAnswer.');
    expect(html).toContain('<h2 id="what-is-rage">');
    expect(html).toContain('<h3 id="what-is-rage-2">');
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

describe('photo covers', () => {
  const IMAGE = `
image: /blog/images/venue.webp
imageAlt: The arena from outside
imageCredit: Jane <Doe>
imageLicense: CC BY-SA 4.0
imageSource: https://commons.wikimedia.org/wiki/File:Venue.jpg
imageSize: 1200x675`;

  it('parses a credited photo and renders it with its caption', () => {
    const p = parsePost('p', post(FRONT + IMAGE), GAME_IDS);
    expect(p.image).toMatchObject({
      src: '/blog/images/venue.webp',
      small: { src: '/blog/images/venue-800w.webp', width: 800 },
      share: '/blog/images/venue.jpg',
      width: 1200,
      height: 675,
    });
    const body = postBodyHtml(p);
    expect(body).toContain('<figure class="post-photo">');
    expect(body).toContain('alt="The arena from outside"');
    expect(body).toContain(
      'srcset="/blog/images/venue-800w.webp 800w, /blog/images/venue.webp 1200w"',
    );
    expect(body).toContain('Jane &lt;Doe&gt;</a>, CC BY-SA 4.0');
    expect(postCardHtml(p, games)).toContain('alt=""');
    expect(blogPostingNode(p, 'https://s.test', games).image).toMatchObject({
      url: 'https://s.test/blog/images/venue.jpg',
      creditText: 'Jane <Doe>',
    });
  });

  it('uses the generated thumbnail without a photo', () => {
    const p = parsePost('p', post(FRONT), GAME_IDS);
    expect(p.image).toBeNull();
    expect(postBodyHtml(p)).toContain('src="/og/post-p.webp"');
  });

  it('rejects photos without full credit or from outside /blog/images/', () => {
    const without = (key) => FRONT + IMAGE.replace(new RegExp(`\\n${key}:.*`), '');
    for (const key of ['imageAlt', 'imageCredit', 'imageLicense', 'imageSource', 'imageSize']) {
      expect(() => parsePost('p', post(without(key)), GAME_IDS)).toThrow(/image needs/);
    }
    const remote = FRONT + IMAGE.replace('/blog/images/venue.webp', 'https://x.com/a.webp');
    expect(() => parsePost('p', post(remote), GAME_IDS)).toThrow(/image must be/);
    const jpeg = FRONT + IMAGE.replace('venue.webp', 'venue.jpg');
    expect(() => parsePost('p', post(jpeg), GAME_IDS)).toThrow(/.webp/);
    const http = FRONT + IMAGE.replace('https://commons', 'http://commons');
    expect(() => parsePost('p', post(http), GAME_IDS)).toThrow(/imageSource/);
  });
});

describe('published posts', () => {
  const posts = loadPosts(GAME_IDS);

  it('only use photos that exist in public/', async () => {
    const { existsSync } = await import('node:fs');
    for (const p of posts.filter((x) => x.image)) {
      for (const f of [p.image.src, p.image.small?.src, p.image.share].filter(Boolean)) {
        expect(existsSync(`public${f}`), `${p.slug}: ${f}`).toBe(true);
      }
    }
  });

  it('are valid, newest first, with unique slugs', () => {
    expect(posts.length).toBeGreaterThanOrEqual(3);
    expect(new Set(posts.map((p) => p.slug)).size).toBe(posts.length);
    const dates = posts.map((p) => new Date(p.publishedAt).getTime());
    expect([...dates].sort((a, b) => b - a)).toEqual(dates);
  });

  it('have search-friendly titles and descriptions (content/blog/_GUIDE.md)', () => {
    for (const p of posts) {
      // Search results and our <title> show about 65 characters (TITLE_MAX); longer gets cut.
      expect(p.title.length, `${p.slug} title`).toBeLessThanOrEqual(65);
      expect(p.description.length, `${p.slug} description`).toBeGreaterThanOrEqual(100);
      expect(p.description.length, `${p.slug} description`).toBeLessThanOrEqual(200);
      expect(new Date(p.publishedAt).getTime(), p.slug).toBeLessThanOrEqual(Date.now() + 864e5);
    }
    const titles = posts.map((p) => p.title.toLowerCase());
    expect(new Set(titles).size, 'duplicate titles').toBe(titles.length);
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
    const p = posts.find((x) => !x.live);
    expect(postCardHtml(p, games)).toContain(`href="/blog/${p.slug}/"`);
    const feed = buildFeed('https://site.test', [], posts);
    expect(feed).toContain(`<link>https://site.test/blog/${p.slug}/</link>`);
    const node = blogPostingNode(p, 'https://site.test', games);
    expect(node).toMatchObject({ '@type': 'BlogPosting', headline: p.title });
    expect(node.citation.length).toBe(p.sources.length);
  });
});

describe('post FAQ (FAQPage structured data)', () => {
  const body = `Intro.

## Frequently asked questions

### When is the final?
On **14 January** in [Singapore](https://example.com/sg).

### Who qualified?
- Arslan Ash and Knee.

## Sources note

Not part of the FAQ.`;

  it('extracts questions and plain-text answers from the FAQ section only', () => {
    expect(extractFaq(body)).toEqual([
      { question: 'When is the final?', answer: 'On 14 January in Singapore.' },
      { question: 'Who qualified?', answer: 'Arslan Ash and Knee.' },
    ]);
    expect(extractFaq('## Other\n\n### Q?\nA.')).toEqual([]);
  });

  it('puts the FAQ on the parsed post', () => {
    expect(parsePost('p', post(FRONT, body), GAME_IDS).faq).toHaveLength(2);
  });
});

describe('More on <game> links at the end of posts', () => {
  it('ends every post of a covered game with links to pages that exist', async () => {
    const { moreOnHtml, loadMoreOn } = await import('../build/blog-html.js');
    const { PAGES } = await import('../build/pages.js');
    const moreOn = loadMoreOn();
    const paths = new Set(PAGES.map((p) => p.path));
    for (const [game, entry] of Object.entries(moreOn)) {
      for (const l of entry.links) expect(paths.has(l.path), `${game}: ${l.path}`).toBe(true);
    }
    const posts = PAGES.filter((p) => p.kind === 'post' && moreOn[p.post.game]);
    expect(posts.length).toBeGreaterThan(100);
    for (const { post } of posts) {
      const html = moreOnHtml(post, moreOn);
      expect(html).toContain('More on ');
      expect(html).not.toContain(`href="/blog/${post.slug}/"`);
    }
  });
});

describe('homepage posts', () => {
  const posts = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }, { slug: 'd', featured: true }];
  it('puts the featured post first, then the newest', () => {
    expect(homePosts(posts).map((p) => p.slug)).toEqual(['d', 'a', 'b']);
  });
  it('shows the newest three when nothing is featured', () => {
    expect(homePosts(posts.slice(0, 3)).map((p) => p.slug)).toEqual(['a', 'b', 'c']);
  });
});
