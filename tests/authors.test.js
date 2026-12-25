import { describe, expect, it } from 'vitest';
import { authorLink, authorNode, authorPath, loadAuthors } from '../build/authors.js';
import { AUTHORS, PAGES, POSTS } from '../build/pages.js';
import { postMetaHtml } from '../build/blog-html.js';
import { structuredData } from '../build/structured-data.js';
import { loadBuildData } from '../build/data.js';

describe('authors', () => {
  const authors = loadAuthors();

  it('has valid, unique authors', () => {
    const slugs = authors.map((a) => a.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const a of authors) {
      expect(a.slug, a.name).toMatch(/^[a-z0-9-]+$/);
      expect(['Person', 'Organization']).toContain(a.type);
      expect(a.bio.length, a.name).toBeGreaterThan(80);
    }
  });

  it('every post is by a listed author', () => {
    for (const p of POSTS) {
      expect(
        authors.some((a) => a.name === p.author),
        `${p.slug}: "${p.author}" is not in authors.json`,
      ).toBe(true);
    }
  });

  it('links bylines to the author page and names them in structured data', () => {
    const staff = authors.find((a) => a.slug === 'whiffmania-staff');
    expect(authorPath(staff)).toBe('/authors/whiffmania-staff/');
    expect(authorLink(authors, staff.name)).toContain('href="/authors/whiffmania-staff/"');
    expect(authorNode(authors, staff.name, 'https://x.test')).toEqual({
      '@type': 'Organization',
      name: 'Whiffmania Staff',
      url: 'https://x.test/authors/whiffmania-staff/',
    });
    // A Person with profiles gets them as sameAs.
    const person = [{ slug: 'a', name: 'A', type: 'Person', sameAs: ['https://x.com/a'] }];
    expect(authorNode(person, 'A', '')).toMatchObject({
      '@type': 'Person',
      sameAs: ['https://x.com/a'],
    });
    // An unknown name stays plain text.
    expect(authorLink(authors, 'Nobody')).toBe('Nobody');
    expect(postMetaHtml(POSTS[0], [])).toContain(`href="/authors/c0de/"`);
  });

  it('has one page per author', () => {
    for (const a of AUTHORS) {
      expect(PAGES.some((p) => p.kind === 'author' && p.path === authorPath(a))).toBe(true);
    }
  });

  it('gives each author ProfilePage a mainEntity, as Google requires', () => {
    const data = loadBuildData();
    for (const page of PAGES.filter((p) => p.kind === 'author')) {
      const ld = structuredData(page, data, 'https://whiffmania.com');
      const profile = ld['@graph'].find((n) => n['@type'] === 'ProfilePage');
      expect(profile.mainEntity, page.path).toMatchObject({
        name: page.author.name,
        url: `https://whiffmania.com${page.path}`,
      });
    }
  });

  it('keeps author pages without posts out of search and the sitemap', () => {
    for (const page of PAGES.filter((p) => p.kind === 'author')) {
      const hasPosts = POSTS.some((p) => p.author === page.author.name);
      expect(Boolean(page.noindex), page.path).toBe(!hasPosts);
    }
  });
});
