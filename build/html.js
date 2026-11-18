import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GAMES, PAGES, SITE_NAME } from './pages.js';

/**
 * Vite plugin (dev + build) that turns each page's skeleton into a full document:
 *   <!-- include:name -->  → partials/name.html
 *   <!-- HEAD -->          → title, description, robots, canonical, Open Graph, icons…
 *   <!-- H1 -->            → the page's heading from build/pages.js
 *   <!-- BREADCRUMBS -->   → visible breadcrumb trail
 * and marks the current page in the navigation.
 */

export const attr = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

const text = (value) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;');

const PARTIALS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'partials');

const partial = (name) => {
  if (!/^[a-z-]+$/.test(name)) throw new Error(`Invalid partial name: ${name}`);
  return readFileSync(join(PARTIALS_DIR, `${name}.html`), 'utf8');
};

/** Page config for a Vite HTML request path such as "/news/index.html". */
export function pageForPath(path) {
  const rel = path.replace(/^\//, '');
  const page = PAGES.find((p) => p.file === rel);
  if (!page) throw new Error(`No entry in build/pages.js for ${path}`);
  return page;
}

export const crumbName = (page) =>
  page.nav ?? page.game?.name ?? (page.id === 'about' ? 'About' : page.heading);

/** Secondary navigation listing every game hub. */
export function gamesNav(page) {
  const links = GAMES.map(
    (g) =>
      `<li><a href="/games/${g.id}/" title="${attr(g.name)}"${page.game?.id === g.id ? ' aria-current="page"' : ''}>${text(g.short)}<span class="games-nav-name"> ${text(g.name)}</span></a></li>`,
  ).join('');
  return `<nav class="games-nav" aria-label="Games"><div class="container"><ul>${links}</ul></div></nav>`;
}

export function headTags(page, siteUrl) {
  const url = siteUrl ? `${siteUrl}${page.path}` : '';
  const image = siteUrl ? `${siteUrl}/og-image.png` : '';
  const tags = [
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<!-- CSP -->',
    `<title>${text(page.title)}</title>`,
    `<meta name="description" content="${attr(page.description)}" />`,
    `<meta name="robots" content="${page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}" />`,
    '<meta name="referrer" content="strict-origin-when-cross-origin" />',
    '<meta name="color-scheme" content="dark light" />',
    '<meta name="theme-color" content="#0c0e14" />',
    `<meta property="og:site_name" content="${attr(SITE_NAME)}" />`,
    `<meta property="og:type" content="${page.id === 'home' ? 'website' : 'article'}" />`,
    '<meta property="og:locale" content="en_GB" />',
    `<meta property="og:title" content="${attr(page.title)}" />`,
    `<meta property="og:description" content="${attr(page.description)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    `<meta name="twitter:title" content="${attr(page.title)}" />`,
    `<meta name="twitter:description" content="${attr(page.description)}" />`,
  ];
  if (url && !page.noindex) {
    tags.push(
      `<link rel="canonical" href="${attr(url)}" />`,
      `<meta property="og:url" content="${attr(url)}" />`,
      `<meta property="og:image" content="${attr(image)}" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      `<meta property="og:image:alt" content="${attr(`${SITE_NAME} — fighting game esports news, rankings and results`)}" />`,
      `<meta name="twitter:image" content="${attr(image)}" />`,
      `<link rel="alternate" type="application/rss+xml" title="${attr(SITE_NAME)}" href="${attr(siteUrl)}/feed.xml" />`,
    );
  }
  tags.push(
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />',
    '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />',
    '<link rel="manifest" href="/manifest.webmanifest" />',
    '<!-- JSONLD -->',
  );
  return tags.map((t) => `    ${t}`).join('\n');
}

/** Breadcrumb trail: Home › [parent ›] page. */
export const crumbTrail = (page) => [
  { name: 'Home', path: '/' },
  ...(page.parent ? [page.parent] : []),
  { name: crumbName(page), path: page.path },
];

export function breadcrumbs(page) {
  if (page.id === 'home' || page.id === '404' || page.kind === 'player-template') return '';
  const items = crumbTrail(page);
  const li = items.map((c, i) =>
    i === items.length - 1
      ? `<li aria-current="page">${text(c.name)}</li>`
      : `<li><a href="${attr(c.path)}">${text(c.name)}</a></li>`,
  );
  return `<nav class="breadcrumbs" aria-label="Breadcrumb">
            <ol>
              ${li.join('\n              ')}
            </ol>
          </nav>`;
}

/** Nav item to mark as current: players' profiles highlight "Players". */
const navId = (page) => (page.kind === 'player' ? 'players' : page.id);

export function transformPage(html, page, siteUrl) {
  let out = html
    .replace(/<!-- include:([a-z-]+) -->/g, (_, name) => partial(name).trimEnd())
    .replace('<!-- GAMES_NAV -->', gamesNav(page));
  // The player template keeps its placeholders; each profile fills them at build time.
  if (page.kind === 'player-template') return out;
  out = out
    .replace(/^\s*<!-- HEAD -->/m, headTags(page, siteUrl))
    .replace('<!-- H1 -->', text(page.heading))
    .replace('<!-- BREADCRUMBS -->', breadcrumbs(page))
    .replaceAll(
      `data-nav-link="${navId(page)}"`,
      `data-nav-link="${navId(page)}" aria-current="page"`,
    );
  if (page.kind === 'player') {
    out = out.replace(
      'data-page="player"',
      `data-page="player" data-player="${attr(page.player.slug)}"`,
    );
  }
  return out;
}

const PLAYER_URL = /^\/players\/([a-z0-9-]+)\/?(?:index\.html)?(?:[?#].*)?$/;

export function htmlPages({ siteUrl }) {
  return {
    name: 'html-pages',
    // Dev only: serve /players/<slug>/ from the shared profile template.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const m = req.url?.match(PLAYER_URL);
        if (m && m[1] !== '_profile') req.url = '/players/_profile/index.html';
        next();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = pageForPath(ctx.path);
        if (page.kind === 'player-template' && ctx.server) {
          const slug = ctx.originalUrl?.match(PLAYER_URL)?.[1];
          const player = PAGES.find((p) => p.kind === 'player' && p.player.slug === slug);
          if (player) return transformPage(transformPage(html, page, siteUrl), player, siteUrl);
        }
        return transformPage(html, page, siteUrl);
      },
    },
  };
}
