#!/usr/bin/env node
/**
 * Ready-to-post X (Twitter) posts for the newest blog posts, to post by hand.
 *
 *   node scripts/x-posts.mjs [--out "<folder>"] [--days 7]
 *
 * Reads the live site's RSS feed, like scripts/post-bluesky.mjs, and writes one folder per
 * post into --out (default: "Whiffmania X posts" on the Desktop):
 *
 *   2026-12-05 tekken-8-power-rankings-2026-12-05/
 *     post.txt   the text to paste (fits X's 280 characters; links count as 23)
 *     image.jpg  the post's share image, if you'd rather attach it than use the link card
 *
 * A post that already has a folder anywhere in there (sorted into day folders, "posted" or
 * "skip") is never made again, so running it again only adds new posts. Deleting a folder
 * makes it come back next time. Nothing is posted.
 */
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { blogItems, thumbUrl } from './post-bluesky.mjs';

const LIMIT = 280;
const URL_LENGTH = 23; // X shortens every link to 23 characters

const HASHTAGS = [
  [/tekken/i, 'Tekken8'],
  [/street fighter|capcom cup|\bsf6\b/i, 'SF6'],
  [/fatal fury|snk world championship/i, 'FatalFury'],
  [/guilty gear|arc world tour/i, 'GGST'],
];

/** X's character count: links count as 23, emoji and other wide characters as 2. */
export function xLength(text) {
  const withoutUrls = text.replace(/https?:\/\/\S+/g, 'x'.repeat(URL_LENGTH));
  let n = 0;
  for (const ch of withoutUrls) n += ch.codePointAt(0) > 0x10ff ? 2 : 1;
  return n;
}

/** Cut at a sentence or word boundary so the whole post fits. */
function fit(text, room) {
  if (xLength(text) <= room) return text;
  const sentence = text.match(/^(.*?[.!?])\s/)?.[1];
  if (sentence && xLength(sentence) <= room) return sentence;
  let cut = text;
  while (xLength(`${cut}…`) > room) cut = cut.replace(/\s+\S*$/, '');
  return `${cut.replace(/[,:;]$/, '')}…`;
}

/** The post: title, a line from the description (as much as fits), link and hashtags. */
export function xPost(item) {
  const tags = [
    ...new Set([...HASHTAGS.filter(([re]) => re.test(item.title)).map(([, t]) => t), 'FGC']),
  ];
  const tail = `\n\n${item.link}\n\n${tags.map((t) => `#${t}`).join(' ')}`;
  const head = item.title;
  const room = LIMIT - xLength(head) - xLength(tail) - 2; // 2 for the blank line
  const line = room > 40 && item.description ? fit(item.description, room) : '';
  return `${head}${line ? `\n\n${line}` : ''}${tail}`;
}

/**
 * Slugs that already have a folder anywhere under `dir` (new, sorted into day folders,
 * "posted" or "skip"): a post folder's name ends with its slug.
 */
export function madeSlugs(dir) {
  const slugs = new Set();
  for (const entry of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (entry.isFile() && entry.name === 'post.txt') {
      const folder = (entry.parentPath ?? entry.path).split(/[\\/]/).pop();
      const slug = folder.match(/([a-z0-9]+(?:-[a-z0-9]+)+)$/)?.[1];
      if (slug) slugs.add(slug);
    }
  }
  return slugs;
}

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};

async function main() {
  const out = arg('--out', join(homedir(), 'Desktop', 'Whiffmania X posts'));
  const days = Number(arg('--days', 7));
  const site = (process.env.SITE_URL || 'https://whiffmania.com').replace(/\/$/, '');
  const feed = await (await fetch(`${site}/feed.xml?v=${Date.now()}`)).text();
  const cutoff = Date.now() - days * 86_400_000;
  const items = blogItems(feed)
    .filter((i) => i.date.getTime() >= cutoff)
    .sort((a, b) => a.date - b.date);

  mkdirSync(out, { recursive: true });
  const done = madeSlugs(out);
  let made = 0;
  for (const item of items) {
    const slug = item.link.match(/\/blog\/([a-z0-9-]+)\/$/)[1];
    const dir = join(out, `${item.date.toISOString().slice(0, 10)} ${slug}`);
    if (done.has(slug)) continue;
    mkdirSync(dir);
    const text = xPost(item);
    writeFileSync(join(dir, 'post.txt'), `${text}\n`);
    const img = await fetch(thumbUrl(item.link));
    if (img.ok) writeFileSync(join(dir, 'image.jpg'), Buffer.from(await img.arrayBuffer()));
    console.log(`${xLength(text)} chars  ${slug}`);
    made++;
  }
  console.log(
    `${made} new post(s) in ${out} (${items.length} blog posts in the last ${days} days)`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
