/**
 * Content Security Policy applied to the production build: injected as a <meta> in every
 * page and written into dist/_headers (so the header and the meta tag always match).
 * JSON-LD <script type="application/ld+json"> blocks are data, not executed, so they are
 * not affected by script-src. Optional features (build/monetization.js) add only the
 * hosts they need, and only once they are switched on.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { cspExtras, MONETIZATION } from './monetization.js';

export function buildCsp(m = MONETIZATION) {
  const extra = cspExtras(m);
  const list = (base, more) => [base, ...more].join(' ');
  return [
    "default-src 'self'",
    `script-src ${list("'self'", extra.script)}`,
    "style-src 'self'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${list("'self'", extra.connect)}`,
    // Official trailers only, and only after the visitor presses play (src/sections/trailer.js).
    'frame-src https://www.youtube-nocookie.com',
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    `form-action ${list("'self'", extra.form)}`,
    'upgrade-insecure-requests',
  ].join('; ');
}

export const CSP = buildCsp();

/** The header adds frame-ancestors, which browsers ignore in a <meta> CSP. */
export const CSP_HEADER = CSP.replace(
  '; upgrade-insecure-requests',
  "; frame-ancestors 'none'; upgrade-insecure-requests",
);

export const injectCsp = (html) =>
  html.replace('<!-- CSP -->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);

/** Replace the Content-Security-Policy line of a _headers file with the current policy. */
export const withCspHeader = (headers) =>
  headers.replace(/^(\s*)Content-Security-Policy:.*$/m, `$1Content-Security-Policy: ${CSP_HEADER}`);

/**
 * Vite plugin: inject the CSP <meta> into every page at build time only (dev HMR needs
 * inline styles), and write the same policy into dist/_headers.
 */
export function cspPlugin() {
  let outDir = 'dist';
  return {
    name: 'inject-csp',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    transformIndexHtml: (html) => injectCsp(html),
    async closeBundle() {
      const file = join(outDir, '_headers');
      const headers = await readFile(file, 'utf8').catch(() => null);
      if (headers) await writeFile(file, withCspHeader(headers));
    },
  };
}
