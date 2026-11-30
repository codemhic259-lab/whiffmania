import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildHtaccess, parseHeaders, parseRedirects } from '../build/htaccess.js';
import { CSP_HEADER, withCspHeader } from '../build/csp.js';

const headers = readFileSync('public/_headers', 'utf8');
const redirects = readFileSync('public/_redirects', 'utf8');
const files = buildHtaccess(withCspHeader(headers), redirects);
const root = files['.htaccess'];

describe('.htaccess for Apache / LiteSpeed hosts', () => {
  it('sends every header Cloudflare sends for "/*", with the build CSP', () => {
    const global = parseHeaders(headers).find((r) => r.pattern === '/*');
    for (const [name] of global.headers) expect(root).toContain(`Header always set ${name} "`);
    expect(root).toContain(`Content-Security-Policy "${CSP_HEADER}"`);
  });

  it('caches hashed /assets/ forever in their own directory file', () => {
    expect(files['assets/.htaccess']).toContain('max-age=31536000, immutable');
  });

  it('turns every _redirects line into a rewrite', () => {
    for (const r of parseRedirects(redirects)) {
      expect(root).toContain(`RewriteRule ^${r.from.slice(1)}$ ${r.to} [R=${r.status},L]`);
    }
  });

  it('serves the 404 page, the right MIME types and only HTTPS', () => {
    expect(root).toContain('ErrorDocument 404 /404.html');
    expect(root).toContain('AddType application/manifest+json .webmanifest');
    expect(root).toContain('AddType text/calendar .ics');
    expect(root).toMatch(/RewriteRule \^ https:\/\/%\{HTTP_HOST\}/);
    expect(root).toContain('RewriteCond %{HTTP_HOST} ^www\\.(.+)$ [NC]');
  });

  it('uses one header table, so Cache-Control is never sent twice', () => {
    for (const body of Object.values(files)) expect(body).not.toMatch(/Header set /);
  });

  it('rejects rules it cannot translate instead of dropping them', () => {
    expect(() => buildHtaccess('/blog/:slug\n  X-Test: 1\n', '')).toThrow(/no .htaccess/);
    expect(() => buildHtaccess('', '/old/* /new/:splat 301\n')).toThrow(/exact-path/);
    expect(() => buildHtaccess('', '/a /b 200\n')).toThrow(/exact-path/);
  });
});
