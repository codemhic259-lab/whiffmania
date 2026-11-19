import { describe, expect, it } from 'vitest';
import { buildFeed, buildSitemap, resolveSiteUrl, xmlEscape } from '../build/site-files.js';

describe('xmlEscape', () => {
  it('escapes all XML special characters', () => {
    expect(xmlEscape(`<a href="x">Tom & Jerry's</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;Tom &amp; Jerry&apos;s&lt;/a&gt;',
    );
  });
});

describe('resolveSiteUrl', () => {
  it('prefers SITE_URL, then Netlify URL, then Cloudflare', () => {
    expect(resolveSiteUrl({ SITE_URL: 'https://a.example/', URL: 'https://b.example' })).toBe(
      'https://a.example',
    );
    expect(resolveSiteUrl({ URL: 'https://b.example' })).toBe('https://b.example');
    expect(resolveSiteUrl({ CF_PAGES_URL: 'https://c.pages.dev' })).toBe('https://c.pages.dev');
  });

  it("uses a Cloudflare project's main address, not the per-deployment one", () => {
    expect(resolveSiteUrl({ CF_PAGES_URL: 'https://3f2a1b9c.whiffmania.pages.dev' })).toBe(
      'https://whiffmania.pages.dev',
    );
    expect(
      resolveSiteUrl({ SITE_URL: 'https://whiffmania.com', CF_PAGES_URL: 'https://x.y.pages.dev' }),
    ).toBe('https://whiffmania.com');
  });

  it('uses package.json homepage only on CI / Cloudflare Workers builds', () => {
    const home = 'https://whiffmania.codemhic259.workers.dev';
    expect(resolveSiteUrl({ WORKERS_CI: '1' }, home)).toBe(home);
    expect(resolveSiteUrl({ CI: 'true' }, home)).toBe(home);
    expect(resolveSiteUrl({}, home)).toBe(''); // local builds: no absolute links
    expect(resolveSiteUrl({ WORKERS_CI: '1', SITE_URL: 'https://a.example' }, home)).toBe(
      'https://a.example',
    );
  });

  it('rejects missing, malformed and non-https values', () => {
    expect(resolveSiteUrl({}, '')).toBe('');
    expect(resolveSiteUrl({ SITE_URL: 'not a url' })).toBe('');
    expect(resolveSiteUrl({ SITE_URL: 'http://insecure.example' })).toBe('');
    expect(resolveSiteUrl({ SITE_URL: 'javascript:alert(1)' })).toBe('');
  });
});

describe('buildFeed', () => {
  const articles = [
    {
      id: 'old',
      title: 'Old & busted',
      summary: 'x',
      category: 'Esports',
      publishedAt: '2026-01-01T00:00:00Z',
      source: { name: 'S', url: 'https://s.example/old' },
    },
    {
      id: 'new',
      title: '<New> hotness',
      summary: 'y',
      category: 'Patch',
      publishedAt: '2026-02-01T00:00:00Z',
      source: { name: 'S', url: 'https://s.example/new?a=1&b=2' },
    },
  ];
  const xml = buildFeed('https://site.example', articles);

  it('lists newest first with escaped content', () => {
    expect(xml.indexOf('&lt;New&gt; hotness')).toBeLessThan(xml.indexOf('Old &amp; busted'));
    expect(xml).toContain('<link>https://s.example/new?a=1&amp;b=2</link>');
    expect(xml).not.toContain('<New>');
  });

  it('declares the self link', () => {
    expect(xml).toContain('href="https://site.example/feed.xml"');
  });
});

describe('buildSitemap', () => {
  it('includes the home page', () => {
    expect(buildSitemap('https://site.example', '2026-11-18')).toContain(
      '<loc>https://site.example/</loc>',
    );
  });
});
