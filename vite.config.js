import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { PAGES } from './build/pages.js';
import { htmlPages } from './build/html.js';
import { cspPlugin } from './build/csp.js';
import { prerender } from './build/prerender.js';
import { playerPages } from './build/player-pages.js';
import { resolveSiteUrl, siteFiles } from './build/site-files.js';

const siteUrl = resolveSiteUrl();

// Real HTML files only; player profiles are generated from the template by playerPages().
const input = Object.fromEntries(
  PAGES.filter((p) => !p.virtual).map((p) => [
    p.id,
    fileURLToPath(new URL(p.file, import.meta.url)),
  ]),
);

export default defineConfig({
  appType: 'mpa',
  plugins: [
    htmlPages({ siteUrl }),
    cspPlugin(),
    prerender({ siteUrl }),
    playerPages({ siteUrl }),
    siteFiles({ siteUrl }),
  ],
  build: {
    target: 'es2022',
    // Keep all assets as files so the strict CSP never needs data: fonts/scripts.
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: { input },
  },
});
