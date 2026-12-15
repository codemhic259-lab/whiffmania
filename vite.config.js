import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';
import { PAGES } from './build/pages.js';
import { htmlPages } from './build/html.js';
import { cspPlugin } from './build/csp.js';
import { prerender } from './build/prerender.js';
import { virtualPages } from './build/virtual-pages.js';
import { resolveSiteUrl, siteFiles } from './build/site-files.js';
import { shareCards } from './build/share-cards.js';
import { searchIndex } from './build/search-index.js';
import { calendar } from './build/calendar.js';
import { htaccess } from './build/htaccess.js';
import { fontPreload } from './build/font-preload.js';

const siteUrl = resolveSiteUrl();

// Real HTML files only; profiles and posts are generated from templates by virtualPages().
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
    virtualPages({ siteUrl }),
    siteFiles({ siteUrl }),
    shareCards(),
    searchIndex(),
    calendar({ siteUrl }),
    htaccess(),
    fontPreload(),
  ],
  build: {
    target: 'es2022',
    // Keep all assets as files so the strict CSP never needs data: fonts/scripts.
    assetsInlineLimit: 0,
    sourcemap: false,
    rollupOptions: {
      input,
      output: {
        // Site data (src/data/*.json, loaded with import() in src/services/api.js) gets fixed
        // names under /data/ instead of hashed ones. A hashed name changes with the data, and
        // that changed the main script's name, so every daily data refresh changed (and
        // re-uploaded) every page. /data/ is revalidated on each visit (public/_headers).
        chunkFileNames: (chunk) => {
          const id = chunk.facadeModuleId?.replace(/\\/g, '/') ?? '';
          const data = id.match(/\/src\/data\/(.+)\.json$/);
          return data ? `data/${data[1]}.js` : 'assets/[name]-[hash].js';
        },
      },
    },
  },
});
