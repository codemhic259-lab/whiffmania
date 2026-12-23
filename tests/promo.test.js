import { describe, expect, it } from 'vitest';
import { promoHtml } from '../build/promo.js';

const promo = { text: 'Gift guide', path: '/blog/gifts/', until: '2026-12-26T00:00:00Z' };
const before = Date.parse('2026-12-23T12:00:00Z');
const after = Date.parse('2026-12-26T00:00:00Z');

describe('promoHtml', () => {
  it('links to the promo before it expires', () => {
    const html = promoHtml(promo, { self: '/blog/other/', now: before });
    expect(html).toContain('href="/blog/gifts/"');
    expect(html).toContain('Gift guide');
  });

  it('disappears once the date passes', () => {
    expect(promoHtml(promo, { now: after })).toBe('');
  });

  it('is left off the promoted page itself', () => {
    expect(promoHtml(promo, { self: '/blog/gifts/', now: before })).toBe('');
  });

  it('shows nothing without a promo', () => {
    expect(promoHtml(null, { now: before })).toBe('');
    expect(promoHtml({ text: 'x' }, { now: before })).toBe('');
  });
});
