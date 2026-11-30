import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  KEY,
  changedUrls,
  pageHash,
  sitemapUrls,
  submission,
  toSubmit,
} from '../scripts/indexnow.mjs';

describe('IndexNow', () => {
  it('serves the key at /<key>.txt', () => {
    expect(KEY).toMatch(/^[a-f0-9]{32}$/);
    expect(readFileSync(`public/${KEY}.txt`, 'utf8').trim()).toBe(KEY);
  });

  it('reads page URLs from a sitemap', () => {
    const xml =
      '<urlset><url><loc>https://a.com/</loc></url><url><loc>https://a.com/b/</loc></url></urlset>';
    expect(sitemapUrls(xml)).toEqual(['https://a.com/', 'https://a.com/b/']);
  });

  it('ignores hashed asset names, so code-only deploys change nothing', () => {
    const page = (js, text) => `<script src="/assets/main-${js}.js"></script><p>${text}</p>`;
    expect(pageHash(page('AbC123', 'Hi'))).toBe(pageHash(page('XyZ789', 'Hi')));
    expect(pageHash(page('AbC123', 'Hi'))).not.toBe(pageHash(page('AbC123', 'Bye')));
  });

  it('submits new and changed pages only, and everything the first time', () => {
    const prev = { 'https://a.com/': '1', 'https://a.com/b/': '2' };
    const now = { 'https://a.com/': '1', 'https://a.com/b/': '3', 'https://a.com/c/': '4' };
    expect(changedUrls(now, prev)).toEqual(['https://a.com/b/', 'https://a.com/c/']);
    expect(changedUrls(now, null)).toEqual(Object.keys(now));
  });

  it('builds the IndexNow request for the site', () => {
    expect(submission(['https://whiffmania.com/news/'], 'https://whiffmania.com')).toEqual({
      host: 'whiffmania.com',
      key: KEY,
      keyLocation: `https://whiffmania.com/${KEY}.txt`,
      urlList: ['https://whiffmania.com/news/'],
    });
  });

  it('retries an earlier unsent batch, minus pages that no longer exist', () => {
    const prev = { 'https://a.com/': '1', 'https://a.com/b/': '2' };
    const now = { 'https://a.com/': '1', 'https://a.com/b/': '3', 'https://a.com/c/': '4' };
    const pending = ['https://a.com/', 'https://a.com/b/', 'https://a.com/gone/'];
    expect(toSubmit(now, prev, pending)).toEqual([
      'https://a.com/b/',
      'https://a.com/c/',
      'https://a.com/',
    ]);
    expect(toSubmit(now, prev, [])).toEqual(['https://a.com/b/', 'https://a.com/c/']);
    expect(toSubmit(now, prev, { not: 'a list' })).toEqual([
      'https://a.com/b/',
      'https://a.com/c/',
    ]);
  });
});
