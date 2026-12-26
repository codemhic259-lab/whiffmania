import { readFileSync } from 'node:fs';
import { loadPromo } from './promo.js';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CHARACTER_PAGES,
  EVENTS,
  GAMES,
  H2H_PAIRS,
  PAGES,
  PLAYERS,
  POSTS,
  SITE_NAME,
  SOCIAL_PROFILES,
  TIER_LISTS,
  POWER_RANKINGS,
  powerRankOf,
  COUNTRIES,
  PATCH_HUBS,
  MOVE_LIST_POSTS,
  playerByStartggId,
} from './pages.js';
import { powerBodyHtml, powerIndexHtml, powerSummary } from './power-rankings-html.js';
import { homeFormHtml } from './home-form-html.js';
import { countryBodyHtml, countryIndexHtml, countrySummary } from './countries.js';
import {
  hubBodyHtml,
  hubForPost,
  hubIndexHtml,
  hubSummary,
  postHubLinkHtml,
} from './patch-notes.js';
import { isMoveListPost, moveListSummary, postMoveListLinkHtml } from './move-lists.js';
import {
  loadNewFighters,
  loadGearPicks,
  loadTierGuides,
  tierIndexHtml,
  tierListBodyHtml,
  tierSummary,
} from './tier-list-html.js';
import { characterSlug } from '../src/lib/characters.js';
import { characterBodyHtml, characterListHtml, characterSummary } from './character-html.js';
import { h2hBodyHtml, h2hListHtml, h2hSummary } from './h2h-html.js';
import { loadBuildData, loadLeagues, loadSeries } from './data.js';
import { liveBlogHtml, liveContext } from './live-blog.js';
import { seriesHtml } from './series-html.js';
import { leagueHtml } from './league-html.js';
import {
  eventBodyHtml,
  eventGuidesHtml,
  eventMetaHtml,
  eventPostsHtml,
  eventSourcesHtml,
} from './event-html.js';
import {
  morePostsHtml,
  photoFigureHtml,
  postBodyHtml,
  homePosts,
  postListHtml,
  postMetaHtml,
  postSourcesHtml,
  postsLinkingTo,
  relatedPostsSection,
} from './blog-html.js';
import { careerFinishesSection } from './career-html.js';
import {
  analyticsTag,
  MONETIZATION,
  newsletterHtml,
  supportCardHtml,
  supportLinkHtml,
} from './monetization.js';
import { characterFanArt } from './fan-art.js';
import { cardPath, needsCard } from './share-cards.js';
import { TAGLINE, headerMark } from './brand.js';

/**
 * Vite plugin (dev + build) that turns each page's skeleton into a full document:
 *   <!-- include:name -->  → partials/name.html
 *   <!-- HEAD -->          → title, description, robots, canonical, Open Graph, icons…
 *   <!-- H1 -->            → the page's heading from build/pages.js
 *   <!-- BREADCRUMBS -->   → visible breadcrumb trail
 *   <!-- BLOG_LIST -->, <!-- BLOG_LATEST -->, <!-- POST_* --> → blog content (build/blog.js)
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
  return readFileSync(join(PARTIALS_DIR, `${name}.html`), 'utf8')
    .replace('<!-- BRAND_MARK -->', headerMark())
    .replaceAll('<!-- BRAND_TAGLINE -->', text(TAGLINE))
    .replace(
      '<!-- SOCIAL_LINKS -->',
      SOCIAL_PROFILES.map(
        (p) =>
          `<li><a href="${attr(p.url)}" rel="me noopener">${text(p.name)} <span class="muted">${text(p.handle)}</span></a></li>`,
      ).join(''),
    );
};

/** Page config for a Vite HTML request path such as "/news/index.html". */
export function pageForPath(path) {
  const rel = path.replace(/^\//, '');
  const page = PAGES.find((p) => p.file === rel);
  if (!page) throw new Error(`No entry in build/pages.js for ${path}`);
  return page;
}

/** Templates for generated pages (player profiles, blog posts) keep their placeholders. */
export const isTemplate = (page) => String(page.kind ?? '').endsWith('-template');

export const crumbName = (page) =>
  page.kind === 'character'
    ? page.heading
    : (page.nav ?? page.game?.name ?? (page.id === 'about' ? 'About' : page.heading));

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
  const photo =
    page.kind === 'post' ? page.post?.image : page.kind === 'game' ? page.game?.photo : null;
  // A credited photo where the page has one, otherwise the page's generated share card.
  const imagePath = photo
    ? (photo.share ?? photo.src)
    : needsCard(page)
      ? cardPath(page)
      : '/og-image.png';
  const image = siteUrl ? `${siteUrl}${imagePath}` : '';
  const imageAlt = photo ? photo.alt : `${page.heading} — ${SITE_NAME}`;
  const tags = [
    '<meta charset="UTF-8" />',
    '<meta name="viewport" content="width=device-width, initial-scale=1.0" />',
    '<!-- CSP -->',
    `<title>${text(page.title)}</title>`,
    `<meta name="description" content="${attr(page.description)}" />`,
    `<meta name="robots" content="${page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'}" />`,
    '<meta name="referrer" content="strict-origin-when-cross-origin" />',
    '<meta name="color-scheme" content="light" />',
    '<meta name="theme-color" content="#ffffff" />',
    `<meta property="og:site_name" content="${attr(SITE_NAME)}" />`,
    `<meta property="og:type" content="${page.id === 'home' ? 'website' : 'article'}" />`,
    '<meta property="og:locale" content="en_GB" />',
    `<meta property="og:title" content="${attr(page.title)}" />`,
    `<meta property="og:description" content="${attr(page.description)}" />`,
    '<meta name="twitter:card" content="summary_large_image" />',
    ...SOCIAL_PROFILES.filter((p) => p.name === 'X').map(
      (p) => `<meta name="twitter:site" content="${attr(p.handle)}" />`,
    ),
    `<meta name="twitter:title" content="${attr(page.title)}" />`,
    `<meta name="twitter:description" content="${attr(page.description)}" />`,
  ];
  if (url && !page.noindex) {
    tags.push(
      `<link rel="canonical" href="${attr(url)}" />`,
      `<meta property="og:url" content="${attr(url)}" />`,
      `<meta property="og:image" content="${attr(image)}" />`,
      `<meta property="og:image:width" content="${photo ? photo.width : 1200}" />`,
      `<meta property="og:image:height" content="${photo ? photo.height : 630}" />`,
      `<meta property="og:image:alt" content="${attr(imageAlt)}" />`,
      `<meta name="twitter:image" content="${attr(image)}" />`,
      `<link rel="alternate" type="application/rss+xml" title="${attr(SITE_NAME)}" href="${attr(siteUrl)}/feed.xml" />`,
    );
  }
  tags.push(
    '<link rel="icon" type="image/svg+xml" href="/favicon.svg" />',
    '<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />',
    '<link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />',
    '<link rel="manifest" href="/manifest.webmanifest" />',
    ...(analyticsTag() ? [analyticsTag()] : []),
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
  if (page.id === 'home' || page.id === '404' || isTemplate(page)) return '';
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

/** Nav item to mark as current: profiles highlight "Players", posts highlight "Blog". */
const navId = (page) =>
  page.kind === 'player'
    ? 'players'
    : page.kind === 'post'
      ? 'blog'
      : page.kind === 'event'
        ? 'events'
        : page.kind === 'h2h'
          ? 'players'
          : page.kind === 'character'
            ? 'characters'
            : page.kind === 'tier'
              ? 'tier-list'
              : page.kind === 'patch' || page.id === 'patch-notes' || page.kind === 'move-lists'
                ? 'blog'
                : page.kind === 'country' || page.id === 'countries'
                  ? 'players'
                  : page.kind === 'power' || page.id === 'power-rankings'
                    ? 'rankings'
                    : page.id;

/** Ranked player's name, profile link and team (power rankings). */
const rankedPlayer = (id) => {
  const p = playerByStartggId(id);
  return p ? { name: p.name, path: `/players/${p.slug}/`, team: p.team ?? null } : null;
};
const rankedName = (r) => rankedPlayer(r.playerId)?.name ?? r.name;

/** Links from a tier list to player profiles (by start.gg id) and character pages. */
const tierLinks = (game) => {
  const bySgId = new Map(
    PLAYERS.filter((p) => p.career?.startggPlayerId).map((p) => [
      String(p.career.startggPlayerId),
      `/players/${p.slug}/`,
    ]),
  );
  const chars = new Map(
    CHARACTER_PAGES.filter((c) => c.gameId === game.id).map((c) => [c.slug, c.path]),
  );
  const extra = loadTierGuides()[game.id] ?? {};
  const power = POWER_RANKINGS.find((p) => p.game.id === game.id)?.pr.rows.length
    ? [{ text: 'Power rankings (top players)', path: `/power-rankings/${game.id}/` }]
    : [];
  return {
    playerPath: (id) => bySgId.get(String(id)) ?? null,
    characterPath: (name) => chars.get(characterSlug(name)) ?? extra.characters?.[name] ?? null,
    guidePath: (name) => extra.guides?.[name] ?? null,
    guides: [...power, ...(extra.links ?? [])],
    others: TIER_LISTS.filter((t) => t.game.id !== game.id && t.list.rows.length),
  };
};

export function transformPage(html, page, siteUrl) {
  let out = html
    .replace(/<!-- include:([a-z-]+) -->/g, (_, name) => partial(name).trimEnd())
    .replace('<!-- GAMES_NAV -->', gamesNav(page));
  // Templates keep their placeholders; each generated page fills them at build time.
  if (isTemplate(page)) return out;
  out = out
    .replace(/^\s*<!-- HEAD -->/m, headTags(page, siteUrl))
    .replace('<!-- H1 -->', text(page.heading))
    .replace('<!-- BREADCRUMBS -->', breadcrumbs(page))
    .replaceAll(
      `data-nav-link="${navId(page)}"`,
      `data-nav-link="${navId(page)}" aria-current="page"`,
    );
  out = out
    .replace('<!-- BLOG_LIST -->', postListHtml(POSTS, GAMES))
    .replace('<!-- BLOG_LATEST -->', postListHtml(homePosts(POSTS), GAMES))
    .replace('<!-- SUPPORT_LINK -->', supportLinkHtml())
    .replace('<!-- SUPPORT_CARD -->', supportCardHtml())
    .replace('<!-- NEWSLETTER -->', newsletterHtml())
    .replace('<!-- EVENT_GUIDES -->', eventGuidesHtml(EVENTS, loadBuildData().showdowns, GAMES));
  if (page.kind === 'post') {
    const { post } = page;
    out = out
      .replace('<!-- POST_META -->', postMetaHtml(post, GAMES))
      .replace(
        '<!-- POST_BODY -->',
        postBodyHtml(
          post,
          post.live
            ? liveBlogHtml(
                post,
                loadBuildData().brackets ?? [],
                PLAYERS,
                new Date(),
                liveContext(post, loadBuildData().brackets ?? [], loadSeries(), (name) =>
                  powerRankOf(post.game, name),
                ),
              )
            : '',
        ),
      )
      .replace(
        '<!-- POST_SOURCES -->',
        (hubForPost(post, PATCH_HUBS) ? postHubLinkHtml(hubForPost(post, PATCH_HUBS)) : '') +
          (isMoveListPost(post) && MOVE_LIST_POSTS.includes(post) ? postMoveListLinkHtml() : '') +
          postSourcesHtml(post),
      )
      .replace('<!-- POST_MORE -->', morePostsHtml(post, POSTS, GAMES));
  }
  if (page.kind === 'game') {
    const photo = page.game.photo;
    out = out
      .replace('<!-- GAME_PHOTO -->', photo ? photoFigureHtml(photo, 'game-photo') : '')
      .replace('<!-- LEAGUE -->', leagueHtml(page.game.id, loadLeagues(), PLAYERS))
      .replace(
        '<!-- SERIES -->',
        seriesHtml(page.game.id, loadSeries(), loadBuildData().brackets ?? [], PLAYERS),
      )
      .replace(
        '<!-- GAME_POSTS -->',
        relatedPostsSection(
          // Pinned posts first, then newest (sort is stable, so POSTS' order is kept).
          POSTS.filter((p) => p.game === page.game.id).sort(
            (a, b) => Number(Boolean(b.pin)) - Number(Boolean(a.pin)),
          ),
          GAMES,
          { id: 'game-blog-title', title: `${page.game.short} on the blog` },
        ),
      );
  }
  if (page.kind === 'event') {
    const { event } = page;
    out = out
      .replace('<!-- EVENT_META -->', eventMetaHtml(event, loadBuildData().showdowns, GAMES))
      .replace('<!-- EVENT_BODY -->', eventBodyHtml(event))
      .replace('<!-- EVENT_SOURCES -->', eventSourcesHtml(event))
      .replace('<!-- EVENT_POSTS -->', eventPostsHtml(event, POSTS, GAMES))
      .replace('__EVENT_SHOWDOWNS__', attr(event.showdowns.join(',')))
      .replace('__EVENT_BRACKETS__', attr(event.brackets.join(',')));
  }
  if (page.kind === 'h2h') {
    out = out
      .replace('<!-- H2H_LEDE -->', text(h2hSummary(page.pair, GAMES)))
      .replace(
        '<!-- H2H_BODY -->',
        h2hBodyHtml(page.pair, GAMES, H2H_PAIRS) +
          relatedPostsSection(
            postsLinkingTo(POSTS, `/players/${page.pair.a.slug}/`, `/players/${page.pair.b.slug}/`),
            GAMES,
            { id: 'h2h-blog-title', title: 'Both players on the blog' },
          ),
      );
  }
  out = out.replace('<!-- H2H_LIST -->', h2hListHtml(H2H_PAIRS));
  if (page.kind === 'character') {
    const c = page.character;
    out = out
      .replace('<!-- CHARACTER_EYEBROW -->', text(`Character · ${page.game.short}`))
      .replace('<!-- CHARACTER_LEDE -->', text(characterSummary(c, GAMES)))
      .replace(
        '<!-- CHARACTER_BODY -->',
        characterBodyHtml(
          c,
          GAMES,
          CHARACTER_PAGES,
          characterFanArt(c.gameId, c.name, MONETIZATION),
        ) +
          relatedPostsSection(postsLinkingTo(POSTS, c.path), GAMES, {
            id: 'char-blog-title',
            title: `${c.name} on the blog`,
          }),
      );
  }
  out = out.replace(
    '<!-- CHARACTER_LIST -->',
    characterListHtml(CHARACTER_PAGES, GAMES, (c) =>
      characterFanArt(c.gameId, c.name, MONETIZATION),
    ),
  );
  if (page.kind === 'tier') {
    out = out.replace('<!-- TIER_LEDE -->', text(tierSummary(page.tier, page.game))).replace(
      '<!-- TIER_BODY -->',
      tierListBodyHtml(page.tier, page.game, {
        ...tierLinks(page.game),
        newFighters: loadNewFighters()[page.game.id] ?? [],
        gear: loadGearPicks(),
        promo: loadPromo(),
      }),
    );
  }
  out = out.replace('<!-- TIER_INDEX -->', tierIndexHtml(TIER_LISTS));
  if (page.kind === 'country') {
    const c = page.country;
    out = out
      .replace('<!-- COUNTRY_EYEBROW -->', text(`Players · ${c.name}`))
      .replace('<!-- COUNTRY_LEDE -->', text(countrySummary(c)))
      .replace('<!-- COUNTRY_BODY -->', countryBodyHtml(c));
  }
  out = out.replace('<!-- COUNTRY_INDEX -->', countryIndexHtml(COUNTRIES));
  if (page.kind === 'patch') {
    const { game } = page.hub;
    const guide = POSTS.find((p) => p.game === game.id && p.slug.includes('beginners-guide'));
    out = out.replace('<!-- PATCH_LEDE -->', text(hubSummary(page.hub))).replace(
      '<!-- PATCH_BODY -->',
      hubBodyHtml(page.hub, {
        postList: (posts) => postListHtml(posts, GAMES),
        links: [
          { label: `${game.short} hub`, path: `/games/${game.id}/` },
          { label: 'Tier list', path: `/tier-list/${game.id}/` },
          ...(guide ? [{ label: "Beginner's guide", path: `/blog/${guide.slug}/` }] : []),
        ],
      }),
    );
  }
  out = out.replace('<!-- PATCH_INDEX -->', hubIndexHtml(PATCH_HUBS));
  if (page.kind === 'move-lists') {
    out = out
      .replace('<!-- MOVE_LISTS_LEDE -->', text(moveListSummary(MOVE_LIST_POSTS)))
      .replace('<!-- MOVE_LISTS -->', postListHtml(MOVE_LIST_POSTS, GAMES));
  }
  if (page.kind === 'author') {
    const a = page.author;
    const posts = POSTS.filter((p) => p.author === a.name);
    out = out
      .replace('<!-- AUTHOR_ROLE -->', text(a.role ?? 'Author'))
      .replace('<!-- AUTHOR_BIO -->', text(a.bio))
      .replace(
        '<!-- AUTHOR_BODY -->',
        `<section class="section section-tight" aria-labelledby="author-posts-title"><div class="container"><header class="section-head"><h2 id="author-posts-title">${posts.length} ${posts.length === 1 ? 'post' : 'posts'}</h2><a class="section-link" href="/blog/">All posts <span aria-hidden="true">→</span></a></header>${postListHtml(posts, GAMES)}</div></section><section class="section section-alt" aria-labelledby="author-standards-title"><div class="container container-narrow"><header class="section-head"><h2 id="author-standards-title">Editorial standards</h2></header><div class="prose"><p>Every post names its sources at the end, and results come from start.gg and official announcements. Read how we work, including <a class="text-link" href="/about/#ai">how we use AI</a>, on our <a class="text-link" href="/about/">About page</a>, report a mistake through <a class="text-link" href="/about/#corrections">corrections</a>, or <a class="text-link" href="/contact/">contact us</a>.</p></div></div></section>`,
      );
  }
  if (page.kind === 'power') {
    const links = tierLinks(page.game);
    out = out
      .replace('<!-- POWER_LEDE -->', text(powerSummary(page.pr, page.game, rankedName)))
      .replace(
        '<!-- POWER_BODY -->',
        powerBodyHtml(page.pr, page.game, {
          player: rankedPlayer,
          characterPath: links.characterPath,
          others: POWER_RANKINGS.filter((x) => x.game.id !== page.game.id && x.pr.rows.length),
        }),
      );
  }
  out = out
    .replace('<!-- POWER_INDEX -->', powerIndexHtml(POWER_RANKINGS, rankedName))
    .replace('<!-- HOME_FORM -->', homeFormHtml(POWER_RANKINGS, TIER_LISTS, rankedPlayer));
  if (page.kind === 'player') {
    out = out.replace('<!-- PLAYER_CAREER_FINISHES -->', careerFinishesSection(page.player, GAMES));
    out = out.replace(
      '<!-- PLAYER_POSTS -->',
      relatedPostsSection(postsLinkingTo(POSTS, `/players/${page.player.slug}/`), GAMES, {
        id: 'player-blog-title',
        title: `${page.player.name} on the blog`,
        alt: true,
      }),
    );
    out = out.replace(
      'data-page="player"',
      `data-page="player" data-player="${attr(page.player.slug)}"`,
    );
  }
  return out;
}

const PLAYER_URL = /^\/players\/([a-z0-9-]+)\/?(?:index\.html)?(?:[?#].*)?$/;
const POST_URL = /^\/blog\/([a-z0-9-]+)\/?(?:index\.html)?(?:[?#].*)?$/;
const EVENT_URL = /^\/events\/([a-z0-9-]+)\/?(?:index\.html)?(?:[?#].*)?$/;

/** Dev only: which generated page a template request is for. */
function devPage(page, originalUrl) {
  if (page.kind === 'player-template') {
    const slug = originalUrl?.match(PLAYER_URL)?.[1];
    return PAGES.find((p) => p.kind === 'player' && p.player.slug === slug);
  }
  if (page.kind === 'post-template') {
    const slug = originalUrl?.match(POST_URL)?.[1];
    return PAGES.find((p) => p.kind === 'post' && p.post.slug === slug);
  }
  if (page.kind === 'event-template') {
    const slug = originalUrl?.match(EVENT_URL)?.[1];
    return PAGES.find((p) => p.kind === 'event' && p.event.slug === slug);
  }
  return null;
}

export function htmlPages({ siteUrl }) {
  return {
    name: 'html-pages',
    // Dev only: serve /players/<slug>/ and /blog/<slug>/ from their shared templates.
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const player = req.url?.match(PLAYER_URL);
        if (player && player[1] !== '_profile') req.url = '/players/_profile/index.html';
        const post = req.url?.match(POST_URL);
        if (post && post[1] !== '_post') req.url = '/blog/_post/index.html';
        const ev = req.url?.match(EVENT_URL);
        if (ev && ev[1] !== '_event') req.url = '/events/_event/index.html';
        next();
      });
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, ctx) {
        const page = pageForPath(ctx.path);
        const generated = ctx.server && isTemplate(page) ? devPage(page, ctx.originalUrl) : null;
        if (generated) return transformPage(transformPage(html, page, siteUrl), generated, siteUrl);
        return transformPage(html, page, siteUrl);
      },
    },
  };
}
