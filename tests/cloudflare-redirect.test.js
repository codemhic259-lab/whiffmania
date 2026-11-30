import { describe, expect, it } from 'vitest';
import worker, { redirectUrl } from '../cloudflare-redirect/worker.js';

describe('old Cloudflare address redirect', () => {
  it('keeps the path and query on whiffmania.com', () => {
    expect(redirectUrl('https://whiffmania.codemhic259.workers.dev/')).toBe(
      'https://whiffmania.com/',
    );
    expect(redirectUrl('https://whiffmania.codemhic259.workers.dev/search/?q=arslan')).toBe(
      'https://whiffmania.com/search/?q=arslan',
    );
  });

  it('answers with a permanent redirect', () => {
    const res = worker.fetch(new Request('https://whiffmania.codemhic259.workers.dev/blog/'));
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('https://whiffmania.com/blog/');
  });
});
