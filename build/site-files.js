import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/**
 * Vite plugin that generates crawler/sharing files from the content JSON at build time:
 *   - feed.xml    RSS 2.0 feed of news stories
 *   - sitemap.xml
 *   - robots.txt
 * and fills absolute URLs (og:url, og:image, canonical) into index.html.
 *
 * The public site URL comes from SITE_URL, or the URL env vars that Netlify (URL) and
 * Cloudflare Pages (CF_PAGES_URL) set automatically. Without one, URL-dependent output
 * is skipped so local builds never ship wrong absolute links.
 */

const SITE_NAME = 'Iron Fist Wire';
const SITE_DESCRIPTION =
  'Tekken news, the TEKKEN World Tour points race, results, interviews and brackets.';

const readJson = (rel) =>
  JSON.parse(readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8'));

/** Escape text for XML element content and attribute values. */
export function xmlEscape(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

/** Normalise a configured site URL; returns '' when missing or not https. */
export function resolveSiteUrl(env = process.env) {
  const raw = env.SITE_URL || env.URL || env.CF_PAGES_URL || '';
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' ? url.origin : '';
  } catch {
    return '';
  }
}

export function buildFeed(siteUrl, articles) {
  const items = [...articles]
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt))
    .map(
      (a) => `    <item>
      <title>${xmlEscape(a.title)}</title>
      <link>${xmlEscape(a.source.url)}</link>
      <guid isPermaLink="false">${xmlEscape(`${siteUrl}/#${a.id}`)}</guid>
      <pubDate>${new Date(a.publishedAt).toUTCString()}</pubDate>
      <category>${xmlEscape(a.category)}</category>
      <description>${xmlEscape(`${a.summary} (Source: ${a.source.name})`)}</description>
    </item>`,
    )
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

export function buildSitemap(siteUrl, lastmod) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${xmlEscape(siteUrl)}/</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>daily</changefreq>
  </url>
</urlset>
`;
}

export function siteFiles() {
  const siteUrl = resolveSiteUrl();

  return {
    name: 'site-files',
    apply: 'build',

    transformIndexHtml(html) {
      if (!siteUrl) {
        // Drop tags that require absolute URLs rather than emitting broken ones.
        return html.replace(/^\s*<!-- ABSOLUTE:START -->[\s\S]*?<!-- ABSOLUTE:END -->\n/m, '');
      }
      return html
        .replaceAll('%SITE_URL%', siteUrl)
        .replace(/^\s*<!-- ABSOLUTE:(START|END) -->\n/gm, '');
    },

    generateBundle() {
      const meta = readJson('../src/data/meta.json');
      const lastmod = new Date(meta.updatedAt).toISOString().slice(0, 10);
      const robots = ['User-agent: *', 'Allow: /'];

      if (siteUrl) {
        const news = readJson('../src/data/news.json');
        this.emitFile({ type: 'asset', fileName: 'feed.xml', source: buildFeed(siteUrl, news) });
        this.emitFile({
          type: 'asset',
          fileName: 'sitemap.xml',
          source: buildSitemap(siteUrl, lastmod),
        });
        robots.push(`Sitemap: ${siteUrl}/sitemap.xml`);
      } else {
        this.warn('No SITE_URL/URL/CF_PAGES_URL set: skipping feed.xml, sitemap.xml and og:url.');
      }

      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: `${robots.join('\n')}\n` });
    },
  };
}
