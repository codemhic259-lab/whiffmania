import { PAGES } from './pages.js';
import { transformPage } from './html.js';
import { injectCsp } from './csp.js';
import { prerenderPage } from './prerender.js';
import { loadBuildData } from './data.js';

/** Shared template → the kind of page generated from it. */
const TEMPLATES = {
  'players/_profile/index.html': 'player',
  'blog/_post/index.html': 'post',
  'events/_event/index.html': 'event',
  'head-to-head/_pair/index.html': 'h2h',
  'characters/_character/index.html': 'character',
  'tier-list/_game/index.html': 'tier',
  'power-rankings/_game/index.html': 'power',
  'authors/_author/index.html': 'author',
  'countries/_country/index.html': 'country',
  'patch-notes/_game/index.html': 'patch',
};

/**
 * Generates one page per player (/players/<slug>/) and per blog post (/blog/<slug>/).
 *
 * Vite builds each shared template once (so it gets the hashed CSS/JS tags); this plugin
 * then fills it per page — head tags, h1, breadcrumbs, content, CSP, prerendered sections
 * and JSON-LD — and removes the template from the output.
 */
export function virtualPages({ siteUrl }) {
  return {
    name: 'virtual-pages',
    apply: 'build',
    enforce: 'post',
    async generateBundle(_options, bundle) {
      const data = loadBuildData();
      for (const [file, kind] of Object.entries(TEMPLATES)) {
        const template = bundle[file];
        if (!template) continue;
        const html = String(template.source);
        for (const page of PAGES.filter((p) => p.kind === kind)) {
          const filled = injectCsp(transformPage(html, page, siteUrl));
          const source = await prerenderPage(filled, page, siteUrl, data);
          this.emitFile({ type: 'asset', fileName: page.file, source });
        }
        delete bundle[file];
      }
    },
  };
}
