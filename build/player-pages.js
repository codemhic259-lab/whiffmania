import { PAGES } from './pages.js';
import { transformPage } from './html.js';
import { injectCsp } from './csp.js';
import { prerenderPage } from './prerender.js';
import { loadBuildData } from './data.js';

const TEMPLATE = 'players/_profile/index.html';

/**
 * Generates /players/<slug>/index.html for every notable player.
 *
 * Vite builds the shared template once (so it gets the hashed CSS/JS tags); this plugin
 * then fills it per player — head tags, h1, breadcrumbs, CSP, prerendered sections and
 * JSON-LD — and removes the template from the output.
 */
export function playerPages({ siteUrl }) {
  return {
    name: 'player-pages',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const template = bundle[TEMPLATE];
      if (!template) return;
      const html = String(template.source);
      const data = loadBuildData();
      const players = PAGES.filter((p) => p.kind === 'player');

      for (const page of players) {
        const filled = injectCsp(transformPage(html, page, siteUrl));
        const source = await prerenderPage(filled, page, siteUrl, data);
        this.emitFile({ type: 'asset', fileName: page.file, source });
      }
      delete bundle[TEMPLATE];
    },
  };
}
