import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { PAGES } from './build/pages.js';
import { htmlPages } from './build/html.js';
import { prerender } from './build/prerender.js';
import { resolveSiteUrl, siteFiles } from './build/site-files.js';

/**
 * Content Security Policy applied to the production build.
 * Kept out of dev so Vite's HMR (which injects inline styles) keeps working.
 * JSON-LD <script type="application/ld+json"> blocks are data, not executed, so they
 * are not affected by script-src.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

/** Injects the CSP <meta> tag into every page at build time only. */
function cspPlugin() {
  return {
    name: 'inject-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<!-- CSP -->',
        `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      );
    },
  };
}

const siteUrl = resolveSiteUrl();
const input = Object.fromEntries(
  PAGES.map((p) => [p.id, fileURLToPath(new URL(p.file, import.meta.url))]),
);

export default defineConfig({
  appType: 'mpa',
  plugins: [htmlPages({ siteUrl }), cspPlugin(), prerender({ siteUrl }), siteFiles({ siteUrl })],
  build: {
    target: 'es2022',
    // Keep all assets as files so the strict CSP never needs data: fonts/scripts.
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: { input },
  },
});
