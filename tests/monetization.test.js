import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  affiliateLink,
  analyticsTag,
  cspExtras,
  MONETIZATION,
  newsletterHtml,
  parseMonetization,
  supportCardHtml,
  supportLinkHtml,
} from '../build/monetization.js';
import { buildCsp, CSP_HEADER, withCspHeader } from '../build/csp.js';
import { parsePost, renderMarkdown } from '../build/blog.js';
import { postBodyHtml } from '../build/blog-html.js';

const ON = parseMonetization({
  analytics: { cloudflareToken: '0123456789abcdef0123456789abcdef' },
  support: { kofi: 'whiffmania' },
  newsletter: { buttondown: 'whiffmania' },
  affiliate: { amazonTag: 'whiffmania-20' },
});
const OFF = parseMonetization({});

describe('revenue features are off until configured', () => {
  it('adds nothing to pages or the CSP by default', () => {
    expect(analyticsTag(OFF)).toBe('');
    expect(supportLinkHtml(OFF)).toBe('');
    expect(supportCardHtml(OFF)).toBe('');
    expect(newsletterHtml(OFF)).toBe('');
    expect(cspExtras(OFF)).toEqual({ script: [], connect: [], form: [] });
    expect(buildCsp(OFF)).not.toMatch(/cloudflareinsights|buttondown/);
  });

  it('keeps public/_headers in sync with the built policy', () => {
    const headers = readFileSync('public/_headers', 'utf8');
    expect(headers).toContain(`Content-Security-Policy: ${CSP_HEADER}`);
    expect(withCspHeader('/*\n  Content-Security-Policy: old\n  X: y')).toBe(
      `/*\n  Content-Security-Policy: ${CSP_HEADER}\n  X: y`,
    );
  });

  it('ships with only Cloudflare Web Analytics and Amazon Associates switched on', () => {
    const { cloudflareToken, amazonTag, ...rest } = MONETIZATION;
    expect(cloudflareToken).toMatch(/^[a-f0-9]{32}$/);
    expect(amazonTag).toBe('whiffmania-20');
    expect(Object.values(rest).every((v) => v === null)).toBe(true);
  });
});

describe('when configured', () => {
  it('opens only the hosts each feature needs', () => {
    const csp = buildCsp(ON);
    expect(csp).toContain("script-src 'self' https://static.cloudflareinsights.com");
    expect(csp).toContain("connect-src 'self' https://cloudflareinsights.com");
    expect(csp).toContain("form-action 'self' https://buttondown.com");
    expect(csp).toContain("style-src 'self';");
  });

  it('renders the analytics beacon, support links and newsletter form', () => {
    expect(analyticsTag(ON)).toContain('"token": "0123456789abcdef0123456789abcdef"');
    expect(supportLinkHtml(ON)).toContain('href="https://ko-fi.com/whiffmania"');
    expect(supportCardHtml(ON)).toContain('affiliate links');
    const form = newsletterHtml(ON);
    expect(form).toContain('action="https://buttondown.com/api/emails/embed-subscribe/whiffmania"');
    expect(form).toContain('type="email"');
  });

  it('rejects malformed values (they end up in HTML and URLs)', () => {
    expect(() => parseMonetization({ support: { kofi: 'a"><script>' } })).toThrow(/kofi/);
    expect(() => parseMonetization({ analytics: { cloudflareToken: 'nope' } })).toThrow();
    expect(() => parseMonetization({ affiliate: { amazonTag: 'not a tag' } })).toThrow();
    expect(() => parseMonetization({ newsletter: { buttondown: 'x/../y' } })).toThrow();
  });
});

describe('affiliate links', () => {
  it('tags https Amazon links only, and only when a tag is set', () => {
    expect(affiliateLink('https://www.amazon.com/dp/B000?th=1', ON)).toEqual({
      href: 'https://www.amazon.com/dp/B000?th=1&tag=whiffmania-20',
      sponsored: true,
    });
    expect(affiliateLink('https://www.amazon.com/dp/B000', OFF).sponsored).toBe(false);
    expect(affiliateLink('https://example.com/amazon.com', ON).sponsored).toBe(false);
    expect(affiliateLink('https://amazon.com.evil.test/dp/1', ON).sponsored).toBe(false);
  });

  it('marks amzn.to short links sponsored without changing them', () => {
    expect(affiliateLink('https://amzn.to/4abcXYZ', ON)).toEqual({
      href: 'https://amzn.to/4abcXYZ',
      sponsored: true,
    });
    expect(affiliateLink('https://amzn.to/4abcXYZ', OFF).sponsored).toBe(false);
    expect(affiliateLink('http://amzn.to/4abcXYZ', ON).sponsored).toBe(false);
    expect(affiliateLink('https://amzn.to.evil.test/x', ON).sponsored).toBe(false);
  });

  it('marks sponsored links and adds a disclosure to the post', () => {
    const md =
      'Buy a [stick](https://www.amazon.co.uk/dp/B01) or read [this](https://example.com).';
    const r = renderMarkdown(md, { affiliate: ON });
    expect(r.sponsored).toBe(true);
    expect(r.html).toContain('rel="sponsored nofollow noopener"');
    expect(r.html).toContain('tag=whiffmania-20');
    expect(r.html).toContain('href="https://example.com" rel="noopener"');
    expect(renderMarkdown(md, { affiliate: OFF }).sponsored).toBe(false);

    const front = `title: T\ndescription: D\npublishedAt: 2026-11-18T10:00:00Z\ngame: tekken-8\nauthor: Whiffmania Staff\nsources:\n  - S | https://example.com/s`;
    const post = parsePost('p', `---\n${front}\n---\n${md}`, ['tekken-8'], { affiliate: ON });
    expect(postBodyHtml(post)).toContain('class="affiliate-disclosure"');
    const plain = parsePost('p', `---\n${front}\n---\n${md}`, ['tekken-8'], { affiliate: OFF });
    expect(postBodyHtml(plain)).not.toContain('affiliate-disclosure');
  });
});
