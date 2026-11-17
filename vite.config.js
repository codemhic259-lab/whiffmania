import { defineConfig } from 'vite';
import { siteFiles } from './build/site-files.js';

/**
 * Content Security Policy applied to the production build.
 * Kept out of dev so Vite's HMR (which injects inline styles) keeps working.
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

/** Injects the CSP <meta> tag into index.html at build time only. */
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

export default defineConfig({
  plugins: [cspPlugin(), siteFiles()],
  build: {
    target: 'es2022',
    // Keep all assets as files so the strict CSP never needs data: fonts/scripts.
    assetsInlineLimit: 0,
    sourcemap: false,
  },
});
