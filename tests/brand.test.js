import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TAGLINE, brandMarkInner, brandMarkSmallInner, headerMark } from '../build/brand.js';
import { PAGES } from '../build/pages.js';
import { transformPage } from '../build/html.js';

describe('logo', () => {
  it('is plain shapes that work under the strict CSP (no style attributes, no fonts)', () => {
    for (const svg of [brandMarkInner('a'), brandMarkSmallInner('b'), headerMark()]) {
      expect(svg).not.toMatch(/\sstyle=/);
      expect(svg).not.toContain('<text');
      expect(svg).not.toContain('<script');
    }
  });

  it('scopes its clip path id so several copies can share a document', () => {
    expect(brandMarkInner('one')).toContain('id="one-clip"');
    expect(brandMarkInner('two')).toContain('url(#two-clip)');
  });

  it('puts the logo and tagline in the header and footer', () => {
    const page = PAGES.find((p) => p.id === 'home');
    const html = transformPage(readFileSync(page.file, 'utf8'), page, 'https://site.example');
    expect(html).toContain('class="brand-mark"');
    expect(html).toContain('id="hdr-clip"');
    expect(html).toContain(`<span class="brand-tagline">${TAGLINE}</span>`);
    expect(html).toContain(`<p class="footer-tagline">${TAGLINE}</p>`);
    expect(html).not.toContain('BRAND_MARK');
  });
});
