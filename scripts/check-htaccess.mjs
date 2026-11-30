#!/usr/bin/env node
/**
 * Check the built site as served by Apache with dist/.htaccess (what Hostinger and other
 * Apache / LiteSpeed hosts run). CI serves dist/ from a real Apache and runs this.
 *
 *   node scripts/check-htaccess.mjs http://localhost:8080
 *
 * Requests carry X-Forwarded-Proto: https, as they would behind the host's TLS, except
 * the one that checks plain HTTP is redirected to HTTPS.
 */
import { readFileSync, readdirSync } from 'node:fs';

const base = (process.argv[2] ?? 'http://localhost:8080').replace(/\/$/, '');
const cspHeader = readFileSync('dist/_headers', 'utf8').match(/Content-Security-Policy: (.*)/)[1];
const asset = readdirSync('dist/assets').find((f) => f.endsWith('.js'));
const failures = [];

async function get(path, { https = true, gzip = false, accept } = {}) {
  const headers = {};
  if (accept) headers.Accept = accept;
  if (https) headers['X-Forwarded-Proto'] = 'https';
  if (gzip) headers['Accept-Encoding'] = 'gzip';
  // The plain-HTTP check must really use http:// when testing a live https site.
  const origin = https ? base : base.replace(/^https:/, 'http:');
  const res = await fetch(origin + path, { headers, redirect: 'manual' });
  const body = await res.text();
  return { status: res.status, h: res.headers, body };
}

function expect(name, ok, detail) {
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}${ok ? '' : ` (${detail})`}`);
  if (!ok) failures.push(name);
}

const locationEnds = (r, path) =>
  (r.h.get('location') ?? '').replace(/^https?:\/\/[^/]+/, '') === path;

const home = await get('/', { gzip: true });
expect('home page is 200', home.status === 200, home.status);
expect(
  'CSP header matches dist/_headers',
  home.h.get('content-security-policy') === cspHeader,
  home.h.get('content-security-policy'),
);
for (const name of [
  'x-content-type-options',
  'x-frame-options',
  'referrer-policy',
  'permissions-policy',
  'cross-origin-opener-policy',
  'strict-transport-security',
]) {
  expect(`${name} header`, !!home.h.get(name), 'missing');
}
expect(
  'pages are revalidated (Cache-Control: no-cache, once)',
  home.h.get('cache-control') === 'no-cache',
  home.h.get('cache-control'),
);
expect(
  'HTML is compressed',
  /gzip/.test(home.h.get('content-encoding') ?? ''),
  home.h.get('content-encoding'),
);

const blog = await get('/blog/');
expect(
  'directory URL serves its index.html',
  blog.status === 200 && blog.body.includes('<h1'),
  blog.status,
);
expect(
  'directory index is revalidated',
  blog.h.get('cache-control') === 'no-cache',
  blog.h.get('cache-control'),
);

const noSlash = await get('/blog');
expect(
  '/blog redirects to /blog/',
  noSlash.status === 301 && locationEnds(noSlash, '/blog/'),
  `${noSlash.status} ${noSlash.h.get('location')}`,
);
const indexHtml = await get('/blog/index.html');
expect(
  '/blog/index.html redirects to /blog/',
  indexHtml.status === 301 && locationEnds(indexHtml, '/blog/'),
  `${indexHtml.status} ${indexHtml.h.get('location')}`,
);
const rootIndex = await get('/index.html');
expect(
  '/index.html redirects to /',
  rootIndex.status === 301 && locationEnds(rootIndex, '/'),
  `${rootIndex.status} ${rootIndex.h.get('location')}`,
);

for (const line of readFileSync('dist/_redirects', 'utf8').split('\n')) {
  const [from, to] = line.trim().split(/\s+/);
  if (!from || from.startsWith('#')) continue;
  const r = await get(from);
  expect(
    `redirect ${from}`,
    r.status === 301 && locationEnds(r, to),
    `${r.status} ${r.h.get('location')}`,
  );
}

const missing = await get('/no-such-page/');
expect(
  'unknown URL is a 404 with our page',
  missing.status === 404 && missing.body.includes('Page not found'),
  missing.status,
);
expect(
  '404 page has security headers',
  missing.h.get('content-security-policy') === cspHeader,
  'no CSP',
);

const js = await get(`/assets/${asset}`);
expect(
  'hashed assets are cached forever',
  js.status === 200 && js.h.get('cache-control') === 'public, max-age=31536000, immutable',
  js.h.get('cache-control'),
);
const img = await get('/og-image.png');
expect(
  'other images are cached a day',
  img.h.get('cache-control') === 'public, max-age=86400',
  img.h.get('cache-control'),
);
const sw = await get('/sw.js');
expect(
  'service worker is revalidated',
  sw.h.get('cache-control') === 'no-cache',
  sw.h.get('cache-control'),
);

for (const [path, type] of [
  ['/manifest.webmanifest', 'application/manifest+json'],
  ['/calendar/events.ics', 'text/calendar'],
  ['/feed.xml', 'application/xml'],
  [`/assets/${asset}`, 'javascript'],
]) {
  const r = await get(path);
  expect(
    `${path} is ${type}`,
    r.status === 200 && (r.h.get('content-type') ?? '').includes(type),
    `${r.status} ${r.h.get('content-type')}`,
  );
}

const hidden = await get('/_headers');
expect(
  'Cloudflare config files are not served',
  hidden.status === 403 || hidden.status === 404,
  hidden.status,
);
const listing = await get('/assets/');
expect('no directory listings', listing.status === 403 || listing.status === 404, listing.status);

const plain = await get('/players/', { https: false });
expect(
  'plain HTTP redirects to HTTPS',
  plain.status === 301 && /^https:\/\/[^/]+\/players\/$/.test(plain.h.get('location') ?? ''),
  `${plain.status} ${plain.h.get('location')}`,
);

// Agent-friendly extras: Link header, Markdown versions of pages.
expect(
  'Link header points at llms.txt',
  (home.h.get('link') ?? '').includes('</llms.txt>; rel=describedby'),
  home.h.get('link'),
);
for (const path of ['/', '/about/', '/games/tekken-8/', '/players/']) {
  const md = await get(path, { accept: 'text/markdown' });
  expect(
    `${path} serves Markdown for Accept: text/markdown`,
    md.status === 200 &&
      (md.h.get('content-type') ?? '').startsWith('text/markdown') &&
      md.body.startsWith('---'),
    `${md.status} ${md.h.get('content-type')}`,
  );
}
const htmlAgain = await get('/about/');
expect(
  '/about/ is still HTML by default',
  (htmlAgain.h.get('content-type') ?? '').startsWith('text/html'),
  htmlAgain.h.get('content-type'),
);
expect(
  'pages vary on Accept',
  /accept/i.test(htmlAgain.h.get('vary') ?? ''),
  htmlAgain.h.get('vary'),
);

if (failures.length) {
  console.error(`\n${failures.length} check(s) failed.`);
  process.exit(1);
}
console.log('\nAll Apache checks passed.');
