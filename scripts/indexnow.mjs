#!/usr/bin/env node
/**
 * IndexNow (https://www.indexnow.org/): tell Bing, Yandex and other IndexNow search engines
 * which pages a deploy changed, so they re-crawl them straight away.
 *
 *   node scripts/indexnow.mjs prepare   before uploading dist/
 *   node scripts/indexnow.mjs submit    after the upload
 *
 * "prepare" hashes every page in dist/sitemap.xml, writes the hashes to
 * dist/indexnow-pages.json (uploaded with the site) and compares them with the copy the
 * live site has from the previous deploy; the URLs to send go to .indexnow-changed.json.
 * "submit" sends those URLs and exits 1 if IndexNow doesn't accept them. Only real content
 * changes count: references to hashed /assets/ files are ignored, so a code-only deploy
 * doesn't resubmit every page. The first deploy (no previous hashes online) submits every
 * page once.
 *
 * Retries: dist/indexnow-pending.json is the batch still to send. The deploy uploads it
 * before submitting and replaces it with [] once IndexNow accepts the batch, so a rejected
 * or interrupted submission is merged into the next deploy's batch.
 *
 * The key is public by design: search engines check it at /<key>.txt (public/).
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const KEY = 'ead9492662c8904ff983f3b6365eb3b0';
export const ENDPOINT = 'https://api.indexnow.org/indexnow';
export const MANIFEST = 'indexnow-pages.json';
export const PENDING = 'indexnow-pending.json';
const MAX_URLS = 10_000;
const CHANGED_FILE = '.indexnow-changed.json';

/** The page URLs listed in a sitemap. */
export const sitemapUrls = (xml) => [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

/** Hash of a page's content, ignoring hashed asset file names that change with the code. */
export const pageHash = (html) =>
  createHash('sha256')
    .update(html.replace(/\/assets\/[^"'\s)]+/g, '/assets/'))
    .digest('hex')
    .slice(0, 16);

/** URLs whose hash is new or different from the previous deploy's. */
export const changedUrls = (current, previous) =>
  Object.keys(current).filter((url) => !previous || previous[url] !== current[url]);

/** This deploy's batch: changed pages first, then earlier unsent pages that still exist. */
export function toSubmit(current, previous, pending = []) {
  const changed = changedUrls(current, previous);
  const retry = (Array.isArray(pending) ? pending : []).filter((u) => u in current);
  return [...new Set([...changed, ...retry])];
}

/** The JSON body IndexNow expects. */
export function submission(urls, siteUrl, key = KEY) {
  const { host, origin } = new URL(siteUrl);
  return { host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls.slice(0, MAX_URLS) };
}

function pageFile(dist, url, siteUrl) {
  const path = decodeURI(new URL(url).pathname);
  if (!url.startsWith(siteUrl)) throw new Error(`${url} is not on ${siteUrl}`);
  return join(dist, path, path.endsWith('/') ? 'index.html' : '');
}

async function prepare(dist, siteUrl) {
  const urls = sitemapUrls(readFileSync(join(dist, 'sitemap.xml'), 'utf8'));
  const current = {};
  for (const url of urls) {
    const file = pageFile(dist, url, siteUrl);
    if (existsSync(file)) current[url] = pageHash(readFileSync(file, 'utf8'));
  }
  writeFileSync(join(dist, MANIFEST), JSON.stringify(current));

  const online = async (file) => {
    try {
      const res = await fetch(`${siteUrl}/${file}?v=${Date.now()}`);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  };
  const previous = await online(MANIFEST);
  if (!previous) console.log('No previous page hashes online: every page counts as new.');
  const pending = (await online(PENDING)) ?? [];
  const batch = toSubmit(current, previous, pending);
  writeFileSync(CHANGED_FILE, JSON.stringify(batch));
  writeFileSync(join(dist, PENDING), JSON.stringify(batch));
  const retried = batch.length - changedUrls(current, previous).length;
  console.log(
    `${Object.keys(current).length} pages: ${batch.length} to submit${retried ? ` (${retried} retried from an earlier deploy)` : ''}.`,
  );
  for (const url of batch.slice(0, 20)) console.log(`  ${url}`);
}

/** Returns true when there was nothing to send or IndexNow accepted the batch. */
async function submit(siteUrl) {
  const changed = existsSync(CHANGED_FILE) ? JSON.parse(readFileSync(CHANGED_FILE, 'utf8')) : [];
  if (!changed.length) {
    console.log('IndexNow: no changed pages to submit.');
    return true;
  }
  const key = await fetch(`${siteUrl}/${KEY}.txt?v=${Date.now()}`).then((r) =>
    r.ok ? r.text() : '',
  );
  if (key.trim() !== KEY) {
    console.log(`IndexNow: ${siteUrl}/${KEY}.txt isn't live yet; not submitting.`);
    return false;
  }
  const res = await fetch(ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify(submission(changed, siteUrl)),
  });
  // 200 OK and 202 Accepted are both success; anything else is logged and retried later.
  console.log(
    `IndexNow: submitted ${Math.min(changed.length, MAX_URLS)} URLs → ${res.status} ${res.statusText}`,
  );
  if (!res.ok) console.log(await res.text());
  return res.ok;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/'));
if (isMain) {
  const siteUrl = (
    process.env.SITE_URL || JSON.parse(readFileSync('package.json', 'utf8')).homepage
  ).replace(/\/$/, '');
  const command = process.argv[2];
  if (command === 'prepare') await prepare('dist', siteUrl);
  else if (command === 'submit') process.exit((await submit(siteUrl)) ? 0 : 1);
  else {
    console.error('Usage: node scripts/indexnow.mjs prepare|submit');
    process.exit(2);
  }
}
