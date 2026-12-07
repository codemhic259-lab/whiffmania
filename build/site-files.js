import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadBuildData } from './data.js';
import { gamesJson, powerRankingsJson, tierListsJson } from './api-data.js';
import { SERVER_CARD } from '../cloudflare-mcp/server-card.js';
import {
  CHARACTER_PAGES,
  H2H_PAIRS,
  indexablePages,
  POSTS,
  SITE_DESCRIPTION,
  SITE_NAME,
} from './pages.js';
import { leadText } from '../src/lib/h2h.js';
import { faqFor, summaryFor } from '../src/lib/content.js';
import { buildPlayerIndex, notablePlayers } from '../src/lib/players.js';

/**
 * Generates crawler and AI-discovery files from the content at build time:
 *   - feed.xml     RSS 2.0 feed of news stories and blog posts
 *   - sitemap.xml  every indexable page with lastmod
 *   - news-sitemap.xml  Google News sitemap: blog posts published in the last 2 days
 *   - robots.txt   open to search and AI crawlers, points at the sitemap
 *   - llms.txt     concise, factual Markdown overview for LLM/answer engines
 *
 * The public site URL comes from SITE_URL, the URL env vars that Netlify (URL) and
 * Cloudflare Pages (CF_PAGES_URL) set automatically, or package.json "homepage" on CI and
 * Cloudflare Workers builds. Local builds without one skip URL-dependent output so they
 * never ship wrong absolute links.
 */

// node:path, not new URL(…, import.meta.url): Vite rewrites that pattern in tests.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// Search and AI crawlers explicitly welcomed (all are also covered by "*").
/** robots.txt Content-Signal (https://contentsignals.org). Change ai-train to "no" to opt out. */
export const CONTENT_SIGNAL = 'search=yes, ai-input=yes, ai-train=yes';

export const AI_CRAWLERS = [
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'Bingbot',
  'DuckAssistBot',
];

/** Escape text for XML element content and attribute values. */
export function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** package.json "homepage": the production address (used by CI and Cloudflare Workers builds). */
function readHomepage() {
  try {
    const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));
    return typeof pkg.homepage === 'string' ? pkg.homepage : '';
  } catch {
    return '';
  }
}

/**
 * Normalise the public site URL; returns '' when missing or not https.
 * Order: SITE_URL → Netlify's URL → Cloudflare Pages' CF_PAGES_URL → package.json
 * "homepage" on CI / Cloudflare Workers Builds (which set no site URL themselves).
 */
export function resolveSiteUrl(env = process.env, homepage = readHomepage()) {
  const onCi = Boolean(env.WORKERS_CI || env.CI);
  const raw = env.SITE_URL || env.URL || env.CF_PAGES_URL || (onCi ? homepage : '') || '';
  try {
    const url = new URL(raw);
    if (url.protocol !== 'https:') return '';
    // Cloudflare gives each deployment its own address (https://<hash>.<project>.pages.dev);
    // canonical links must use the project's main address instead.
    if (!env.SITE_URL && !env.URL && /^[^.]+\.[^.]+\.pages\.dev$/.test(url.hostname)) {
      return `https://${url.hostname.split('.').slice(1).join('.')}`;
    }
    return url.origin;
  } catch {
    return '';
  }
}

export function buildFeed(siteUrl, articles, posts = []) {
  const news = articles.map((a) => ({
    at: a.publishedAt,
    xml: `    <item>
      <title>${xmlEscape(a.title)}</title>
      <link>${xmlEscape(a.source.url)}</link>
      <guid isPermaLink="false">${xmlEscape(`${siteUrl}/news/#${a.id}`)}</guid>
      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
      <category>${xmlEscape(a.category)}</category>
      <description>${xmlEscape(`${a.summary} (Source: ${a.source.name})`)}</description>
    </item>`,
  }));
  const blog = posts.map((p) => ({
    at: p.publishedAt,
    xml: `    <item>
      <title>${xmlEscape(p.title)}</title>
      <link>${xmlEscape(`${siteUrl}/blog/${p.slug}/`)}</link>
      <guid isPermaLink="true">${xmlEscape(`${siteUrl}/blog/${p.slug}/`)}</guid>
      <pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate>
      <category>Blog</category>
      <description>${xmlEscape(p.description)}</description>
    </item>`,
  }));
  const items = [...news, ...blog]
    .sort((a, b) => new Date(b.at) - new Date(a.at))
    .map((i) => i.xml)
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlEscape(SITE_NAME)}</title>
    <link>${xmlEscape(siteUrl)}/</link>
    <description>${xmlEscape(SITE_DESCRIPTION)}</description>
    <language>en</language>
    <atom:link href="${xmlEscape(siteUrl)}/feed.xml" rel="self" type="application/rss+xml" />
${items}
  </channel>
</rss>
`;
}

export function buildSitemap(siteUrl, lastmod, pages = indexablePages()) {
  const urls = pages
    .map(
      (p) => `  <url>
    <loc>${xmlEscape(`${siteUrl}${p.path}`)}</loc>
    <lastmod>${p.lastmod ? p.lastmod.slice(0, 10) : lastmod}</lastmod>
    <changefreq>daily</changefreq>
    <priority>${p.id === 'home' ? '1.0' : '0.8'}</priority>
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`;
}

/** Google News only reads articles published in the last two days. */
export const NEWS_SITEMAP_HOURS = 48;

/**
 * Google News sitemap (https://developers.google.com/search/docs/crawling-indexing/sitemaps/news-sitemap):
 * blog posts published in the last 48 hours, newest first, so new stories are found within
 * hours. Rebuilt on every deploy; with nothing new it is a valid empty sitemap.
 */
export function buildNewsSitemap(siteUrl, posts = POSTS, now = new Date()) {
  const since = now.getTime() - NEWS_SITEMAP_HOURS * 3_600_000;
  const urls = posts
    .filter((p) => {
      const at = new Date(p.publishedAt).getTime();
      return at >= since && at <= now.getTime();
    })
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .slice(0, 1000)
    .map(
      (p) => `  <url>
    <loc>${xmlEscape(`${siteUrl}/blog/${p.slug}/`)}</loc>
    <news:news>
      <news:publication>
        <news:name>${xmlEscape(SITE_NAME)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${new Date(p.publishedAt).toISOString()}</news:publication_date>
      <news:title>${xmlEscape(p.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls ? `${urls}\n` : ''}</urlset>
`;
}

export function buildRobots(siteUrl) {
  const lines = [
    // Content Signals (https://contentsignals.org): how crawlers may use the content.
    // Matches the crawler list below, which already welcomes search, AI answer and
    // AI training crawlers.
    '# Content signals: search = indexing and links; ai-input = AI answers that cite us;',
    '# ai-train = training AI models.',
    'User-agent: *',
    `Content-Signal: ${CONTENT_SIGNAL}`,
    'Allow: /',
    '',
    '# Search and AI answer engines are welcome.',
  ];
  for (const bot of AI_CRAWLERS) lines.push(`User-agent: ${bot}`);
  lines.push('Allow: /');
  if (siteUrl) {
    lines.push('', `Sitemap: ${siteUrl}/sitemap.xml`, `Sitemap: ${siteUrl}/news-sitemap.xml`);
  }
  return `${lines.join('\n')}\n`;
}

/** How many blog posts and recent champions llms.txt lists (the rest are linked). */
export const LLMS_LATEST = 20;

/** llms.txt (https://llmstxt.org): what the site is, its pages, and today's key facts. */
export function buildLlmsTxt(siteUrl, data) {
  const link = (p) => `${siteUrl}${p.path}`;
  // Players, rivalries and posts have their own sections below; keep "Pages" to the
  // site's sections, game hubs and event guides.
  const pages = indexablePages().filter(
    (p) => p.id !== 'home' && !['player', 'h2h', 'post', 'character'].includes(p.kind),
  );
  const pts = (n) => Number(n).toLocaleString('en-US');
  // Newest first; both lists grow daily, so llms.txt lists the latest and links the rest.
  const champions = data.brackets
    .filter((b) => b.champion)
    .sort((a, b) => String(b.sortDate ?? '').localeCompare(String(a.sortDate ?? '')));
  const gameName = (item) =>
    data.games.find((g) => g.id === [].concat(item.game ?? [])[0])?.name ?? 'Multiple games';
  const leaderboards = data.games
    .filter((g) => data.rankings[g.id]?.standings?.length)
    .map((g) => {
      const r = data.rankings[g.id];
      return `### ${r.title ?? g.circuit} (${g.name})

Source: ${r.source?.url ?? 'n/a'} · as of ${r.asOf}

${r.standings
  .slice(0, 10)
  .map((s) => `${s.rank}. ${s.player}${s.team ? ` (${s.team})` : ''}: ${pts(s.points)} points`)
  .join('\n')}`;
    })
    .join('\n\n');
  const upcoming = data.showdowns.filter((s) => new Date(s.endsAt ?? s.startsAt) > new Date());
  const faq = faqFor('home', data);

  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

Data last updated: ${data.meta.updatedAt}. Every fact on the site links to its original source.

${summaryFor('home', data)}

## Pages

${pages.map((p) => `- [${p.nav ?? p.heading}](${link(p)}): ${p.description}`).join('\n')}

## Games covered

${data.games.map((g) => `- [${g.name}](${siteUrl}/games/${g.id}/) (${g.publisher}): ${g.circuit}`).join('\n')}

## Points races (top 10)

${leaderboards}

## Upcoming

${upcoming.map((s) => `- ${s.name} (${gameName(s)}): ${s.startsAt.slice(0, 10)}, ${s.city}${s.detail ? ` (${s.detail})` : ''}`).join('\n')}

## Players

${notablePlayers(buildPlayerIndex(data))
  .slice(0, 30)
  .map((p) => {
    const r = p.rankings[0];
    const fact = r
      ? `#${r.rank} ${r.title} (${pts(r.points)} pts)`
      : `${p.titles.length} titles, ${p.placements.length} top-8s`;
    return `- [${p.name}](${siteUrl}/players/${p.slug}/)${p.team ? ` (${p.team})` : ''}: ${fact}`;
  })
  .join('\n')}

All ${notablePlayers(buildPlayerIndex(data)).length} player profiles: ${siteUrl}/players/

## Head-to-head records (most played)

Set scores between profiled players across all their start.gg tournaments.

${H2H_PAIRS.slice(0, 20)
  .map(
    (x) =>
      `- [${x.a.name} vs ${x.b.name}](${siteUrl}/head-to-head/${x.slug}/): ${leadText(x)} (${x.sets} sets)`,
  )
  .join('\n')}

All ${H2H_PAIRS.length} head-to-head pages are linked from ${siteUrl}/players/

## Characters

Pick rates among profiled players (share of games, who plays each character regularly, whose main it is), from start.gg character picks: ${CHARACTER_PAGES.length} character pages at ${siteUrl}/characters/

## Blog

${
  POSTS.slice(0, LLMS_LATEST)
    .map(
      (p) =>
        `- [${p.title}](${siteUrl}/blog/${p.slug}/) (${p.publishedAt.slice(0, 10)}): ${p.description}`,
    )
    .join('\n') || 'No posts yet.'
}
${POSTS.length > LLMS_LATEST ? `\nThe ${LLMS_LATEST} newest of ${POSTS.length} posts. All posts: ${siteUrl}/blog/ (RSS: ${siteUrl}/feed.xml)\n` : ''}
## Recent champions

${champions
  .slice(0, LLMS_LATEST)
  .map(
    (b) =>
      `- ${b.event} (${gameName(b)})${b.dateLabel ? `, ${b.dateLabel}` : ''}: ${b.champion}. Source: ${b.source?.url ?? 'n/a'}`,
  )
  .join('\n')}
${champions.length > LLMS_LATEST ? `\nThe ${LLMS_LATEST} most recent of ${champions.length} events with a champion. Every bracket: ${siteUrl}/brackets/\n` : ''}

## FAQ

${faq.map((f) => `### ${f.question}\n\n${f.answer}`).join('\n\n')}
`;
}

export function siteFiles({ siteUrl }) {
  return {
    name: 'site-files',
    apply: 'build',
    generateBundle() {
      const data = loadBuildData();
      const lastmod = new Date(data.meta.updatedAt).toISOString().slice(0, 10);

      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: buildRobots(siteUrl) });
      // Data for agents and the MCP server (absolute URLs need the site address).
      const base = siteUrl || 'https://whiffmania.com';
      for (const [fileName, data] of [
        ['api/power-rankings.json', powerRankingsJson(base)],
        ['api/tier-lists.json', tierListsJson(base)],
        ['api/games.json', gamesJson(base)],
        ['.well-known/mcp/server-card.json', SERVER_CARD],
      ]) {
        this.emitFile({ type: 'asset', fileName, source: JSON.stringify(data) });
      }

      if (!siteUrl) {
        this.warn('No SITE_URL/URL/CF_PAGES_URL set: skipping feed.xml, sitemap.xml, llms.txt.');
        return;
      }
      this.emitFile({
        type: 'asset',
        fileName: 'feed.xml',
        source: buildFeed(siteUrl, data.news, POSTS),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemap(siteUrl, lastmod),
      });
      this.emitFile({
        type: 'asset',
        fileName: 'news-sitemap.xml',
        source: buildNewsSitemap(siteUrl),
      });
      this.emitFile({ type: 'asset', fileName: 'llms.txt', source: buildLlmsTxt(siteUrl, data) });
    },
  };
}
