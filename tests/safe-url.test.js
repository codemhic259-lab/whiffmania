import { describe, expect, it } from 'vitest';
import { safeUrl, isExternal } from '../src/lib/safe-url.js';

describe('safeUrl', () => {
  it.each([
    ['https://example.com/a?b=1', 'https://example.com/a?b=1'],
    ['  https://example.com  ', 'https://example.com/'],
    ['#rankings', '#rankings'],
    ['/feed.xml', '/feed.xml'],
  ])('allows %s', (input, expected) => {
    expect(safeUrl(input)).toBe(expected);
  });

  it.each([
    'javascript:alert(1)',
    'JaVaScRiPt:alert(1)',
    ' javascript:alert(1)',
    'data:text/html,<script>alert(1)</script>',
    'vbscript:msgbox(1)',
    'http://example.com',
    '//evil.example.com',
    'ftp://example.com',
    '',
    '   ',
    null,
    undefined,
    42,
    {},
  ])('rejects %s', (input) => {
    expect(safeUrl(input)).toBeNull();
  });
});

describe('isExternal', () => {
  it('detects other origins', () => {
    expect(isExternal('https://example.com/')).toBe(true);
    expect(isExternal('#news')).toBe(false);
  });
});
