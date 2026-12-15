import { Window } from 'happy-dom';
import { renderSections, SECTIONS } from '../src/sections/index.js';
import { faqFor } from '../src/lib/content.js';
import { h2hFaq } from './h2h-html.js';
import { characterFaq } from './character-html.js';
import { tierFaq } from './tier-list-html.js';
import { powerFaq } from './power-rankings-html.js';
import { playerByStartggId } from './pages.js';
import { scopeToGame } from '../src/services/prepare.js';

/** Section page key: game hubs share the 'game' layout; others use their id. */
export const pageKey = (page) =>
  [
    'game',
    'player',
    'post',
    'event',
    'h2h',
    'character',
    'tier',
    'power',
    'author',
    'country',
  ].includes(page.kind)
    ? page.kind
    : page.id;
import { loadBuildData } from './data.js';
import { isTemplate, pageForPath } from './html.js';
import { jsonLdScript, structuredData } from './structured-data.js';

/**
 * Build-time prerendering (static site generation).
 *
 * Each page's sections are rendered with the exact browser code (src/sections) inside a
 * happy-dom window, and the resulting markup is written into the HTML file. Crawlers,
 * answer engines and AI assistants that don't run JavaScript therefore see all the
 * content, and users get a complete first paint. JSON-LD is added to <head>.
 */

const BODY = /(<body[^>]*>)([\s\S]*)(<\/body>)/;

/** Temporarily expose a happy-dom window as the global DOM for the section code. */
async function withDom(window, fn) {
  const keys = ['window', 'document', 'Node', 'HTMLElement'];
  const saved = keys.map((k) => [k, Object.getOwnPropertyDescriptor(globalThis, k)]);
  const set = (k, v) =>
    Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  set('window', window);
  set('document', window.document);
  set('Node', window.Node);
  set('HTMLElement', window.HTMLElement);
  try {
    return await fn();
  } finally {
    for (const [k, desc] of saved) {
      if (desc) Object.defineProperty(globalThis, k, desc);
      else delete globalThis[k];
    }
  }
}

export async function prerenderPage(html, page, siteUrl, data = loadBuildData()) {
  const match = html.match(BODY);
  if (!match) throw new Error(`No <body> in ${page.file}`);

  const window = new Window({
    url: `${siteUrl || 'https://prerender.invalid'}${page.path}`,
    settings: {
      disableJavaScriptEvaluation: true,
      disableJavaScriptFileLoading: true,
      disableCSSFileLoading: true,
      disableIframePageLoading: true,
    },
  });

  try {
    const body = await withDom(window, async () => {
      const { document } = window;
      // Trusted input: our own page templates at build time (not user content).
      // eslint-disable-next-line no-restricted-properties
      document.body.innerHTML = match[2];

      const errors = [];
      // Sections marked prerender: false stay empty here; the browser fills them in.
      const containers = [...document.querySelectorAll('[data-section]')].filter(
        (el) => SECTIONS[el.dataset.section]?.prerender !== false,
      );
      const cleanups = await renderSections(document, async (names) => pick(data, names), {
        containers,
        page: pageKey(page),
        game: page.game?.id,
        player: page.player?.slug,
        onError: (name, err) => errors.push(`${name}: ${err?.message ?? err}`),
      });
      cleanups.forEach((fn) => fn());
      if (errors.length) {
        throw new Error(`Prerender failed for ${page.file}:\n  ${errors.join('\n  ')}`);
      }
      // eslint-disable-next-line no-restricted-properties
      return document.body.innerHTML;
    });

    const hasFaq = /data-section="faq"/.test(match[2]);
    const faqItems =
      page.kind === 'post'
        ? (page.post.faq ?? [])
        : page.kind === 'event'
          ? (page.event.faq ?? [])
          : page.kind === 'h2h'
            ? h2hFaq(page.pair, data.games ?? [])
            : page.kind === 'character'
              ? characterFaq(page.character, data.games ?? [])
              : page.kind === 'tier'
                ? tierFaq(page.tier, page.game)
                : page.kind === 'power'
                  ? powerFaq(
                      page.pr,
                      page.game,
                      (r) => playerByStartggId(r.playerId)?.name ?? r.name,
                    )
                  : hasFaq
                    ? faqFor(pageKey(page), scopeToGame(data, page.game?.id))
                    : [];
    const jsonLd = jsonLdScript(structuredData(page, data, siteUrl, faqItems));

    return html
      .replace(BODY, (_, open, _inner, close) => `${open}${body}${close}`)
      .replace('<!-- JSONLD -->', jsonLd);
  } finally {
    await window.happyDOM.close();
  }
}

function pick(data, names) {
  const out = {};
  for (const n of names) {
    if (!(n in data)) throw new Error(`Unknown dataset: ${n}`);
    out[n] = data[n];
  }
  return out;
}

export function prerender({ siteUrl }) {
  let data;
  return {
    name: 'prerender',
    apply: 'build',
    buildStart() {
      data = loadBuildData();
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        const page = pageForPath(ctx.path);
        // Templates are filled and prerendered per page by virtualPages().
        if (isTemplate(page)) return html;
        return prerenderPage(html, page, siteUrl, data);
      },
    },
  };
}
