import { describe, expect, it } from 'vitest';
import { readdirSync } from 'node:fs';
import { preloadTags } from '../build/font-preload.js';

describe('font preload', () => {
  it('preloads the hashed Inter and Rajdhani latin files only', () => {
    const tags = preloadTags([
      'assets/main-abc.css',
      'assets/inter-latin-wght-normal-Dx4kXJAl.woff2',
      'assets/inter-latin-ext-wght-normal-DO1Apj_S.woff2',
      'assets/rajdhani-latin-600-normal-x1.woff2',
      'assets/rajdhani-latin-700-normal-BPDUZo87.woff2',
    ]);
    expect(tags.map((t) => t.attrs.href)).toEqual([
      '/assets/inter-latin-wght-normal-Dx4kXJAl.woff2',
      '/assets/rajdhani-latin-700-normal-BPDUZo87.woff2',
    ]);
    // Font preloads must be CORS requests or the browser fetches the font twice.
    expect(tags.every((t) => t.attrs.crossorigin === '' && t.attrs.as === 'font')).toBe(true);
  });

  it('still matches the font files the packages ship', () => {
    expect(readdirSync('node_modules/@fontsource-variable/inter/files')).toContain(
      'inter-latin-wght-normal.woff2',
    );
    expect(readdirSync('node_modules/@fontsource/rajdhani/files')).toContain(
      'rajdhani-latin-700-normal.woff2',
    );
  });
});
