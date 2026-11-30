#!/usr/bin/env node
/**
 * Markdown versions of the site's pages, for AI agents and other tools that prefer
 * Markdown to HTML (much smaller to read). Runs after `vite build` (npm "postbuild").
 *
 * For every page in dist/sitemap.xml, writes <page>/index.md next to its index.html with
 * the page's title, address, description and main content, and adds
 * <link rel="alternate" type="text/markdown"> to the page's HTML. The server sends the
 * Markdown when a request asks for it with "Accept: text/markdown" (dist/.htaccess).
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import TurndownService from 'turndown';

const DIST = process.argv[2] ?? 'dist';

const decode = (s) =>
  s
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');

export function makeTurndown() {
  const td = new TurndownService({
    headingStyle: 'atx',
    bulletListMarker: '-',
    codeBlockStyle: 'fenced',
    emDelimiter: '*',
  });
  // Page furniture an agent doesn't need: scripts, styles, icons, images' decoration,
  // buttons, forms and hidden elements.
  td.remove(['script', 'style', 'noscript', 'svg', 'button', 'form', 'template', 'iframe']);
  td.remove(
    (node) => node.getAttribute?.('aria-hidden') === 'true' || node.hasAttribute?.('hidden'),
  );
  // Images: keep meaningful ones as links, drop decorative ones (empty alt).
  td.addRule('images', {
    filter: 'img',
    replacement: (_, node) => {
      const alt = node.getAttribute('alt');
      return alt ? `![${alt}](${node.getAttribute('src')})` : '';
    },
  });
  // Tables: turndown has no table support; write simple Markdown tables.
  td.addRule('tables', {
    filter: 'table',
    replacement: (_, node) => {
      // Turndown's server-side DOM has no iterable querySelectorAll: walk it by hand.
      const rows = Array.from(node.getElementsByTagName('tr')).map((tr) =>
        Array.from(tr.childNodes)
          .filter((c) => c.nodeType === 1 && /^(TD|TH)$/.test(c.nodeName))
          .map((c) => c.textContent.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()),
      );
      if (!rows.length) return '';
      const width = Math.max(...rows.map((r) => r.length));
      const line = (r) => `| ${[...r, ...Array(width - r.length).fill('')].join(' | ')} |`;
      return `\n\n${[line(rows[0]), line(Array(width).fill('---')), ...rows.slice(1).map(line)].join('\n')}\n\n`;
    },
  });
  return td;
}

/** Markdown for one page's HTML (null when it has no <main>). */
export function pageMarkdown(html, url, td = makeTurndown()) {
  const main = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
  if (!main) return null;
  const title = decode(html.match(/<title>([^<]*)<\/title>/i)?.[1] ?? '').trim();
  const description = decode(
    html.match(/<meta name="description" content="([^"]*)"/i)?.[1] ?? '',
  ).trim();
  const body = td
    .turndown(main)
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  return `---\ntitle: ${JSON.stringify(title)}\nurl: ${url}\ndescription: ${JSON.stringify(description)}\n---\n\n${body}\n`;
}

/** The <link> that advertises a page's Markdown version. */
export const alternateLink = (url) =>
  `<link rel="alternate" type="text/markdown" href="${url}index.md" />`;

function main() {
  const sitemap = join(DIST, 'sitemap.xml');
  if (!existsSync(sitemap)) {
    console.log('make-markdown: no dist/sitemap.xml (no site URL set); skipping.');
    return;
  }
  const td = makeTurndown();
  const urls = [...readFileSync(sitemap, 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  let written = 0;
  for (const url of urls) {
    const path = decodeURI(new URL(url).pathname);
    if (!path.endsWith('/')) continue;
    const file = join(DIST, path, 'index.html');
    if (!existsSync(file)) continue;
    let html = readFileSync(file, 'utf8');
    const md = pageMarkdown(html, url, td);
    if (!md) continue;
    writeFileSync(join(DIST, path, 'index.md'), md);
    if (!html.includes('type="text/markdown"')) {
      html = html.replace('</head>', `${alternateLink(url)}</head>`);
      writeFileSync(file, html);
    }
    written++;
  }
  console.log(`make-markdown: wrote ${written} Markdown pages.`);
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isMain) main();
