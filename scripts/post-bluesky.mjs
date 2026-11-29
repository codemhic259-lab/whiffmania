/**
 * Posts new blog posts to Bluesky, each as a link card with the post's thumbnail.
 * Runs after every deploy (.github/workflows/deploy.yml), so the pages already exist.
 *
 * Stateless: it reads the live site's RSS feed, then the account's own recent posts, and
 * only posts blog posts from the last MAX_AGE_DAYS that the account hasn't linked yet.
 *
 * Needs BLUESKY_HANDLE (e.g. whiffmania.bsky.social) and BLUESKY_APP_PASSWORD (an app
 * password from Bluesky's Settings → Privacy and security → App passwords, never the
 * account password). Without them it does nothing. DRY_RUN=1 prints instead of posting.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const SERVICE = 'https://bsky.social/xrpc';
const MAX_AGE_DAYS = 3;
const MAX_PER_RUN = 8;

const HASHTAGS = [
  [/tekken/i, ['Tekken8']],
  [/street fighter|capcom cup|\bsf6\b/i, ['SF6']],
  [/fatal fury|snk world championship/i, ['FatalFury']],
  [/guilty gear|arc world tour/i, ['GGST']],
];

const decode = (s) =>
  String(s ?? '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();

/** Blog posts from an RSS 2.0 feed: [{ title, link, description, date }]. */
export function blogItems(xml) {
  return [...String(xml).matchAll(/<item>([\s\S]*?)<\/item>/g)]
    .map(([, item]) => {
      const tag = (name) => decode(item.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]);
      return {
        title: tag('title'),
        link: tag('link'),
        description: tag('description'),
        date: new Date(tag('pubDate')),
        category: tag('category'),
      };
    })
    .filter((i) => i.category === 'Blog' && /\/blog\/[a-z0-9-]+\/$/.test(i.link));
}

/** The post text (title plus hashtags) and the hashtag facets Bluesky needs. */
export function postText(item) {
  const tags = ['FGC'];
  for (const [re, add] of HASHTAGS) if (re.test(item.title)) tags.unshift(...add);
  const unique = [...new Set(tags)];
  const text = `${item.title}\n\n${unique.map((t) => `#${t}`).join(' ')}`;
  const bytes = new TextEncoder();
  const facets = [];
  let from = 0;
  for (const tag of unique) {
    const at = text.indexOf(`#${tag}`, from);
    const byteStart = bytes.encode(text.slice(0, at)).length;
    const byteEnd = byteStart + bytes.encode(`#${tag}`).length;
    facets.push({
      index: { byteStart, byteEnd },
      features: [{ $type: 'app.bsky.richtext.facet#tag', tag }],
    });
    from = at + tag.length + 1;
  }
  return { text, facets };
}

/** The post's share image (build/thumb-paths.js), from its URL. */
export const thumbUrl = (link) => link.replace(/\/blog\/([a-z0-9-]+)\/$/, '/og/post-$1.jpg');

async function xrpc(method, { token, body, query, type = 'application/json' } = {}) {
  const url = `${SERVICE}/${method}${query ? `?${new URLSearchParams(query)}` : ''}`;
  const res = await fetch(url, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(body ? { 'Content-Type': type } : {}),
    },
    body: body && type === 'application/json' ? JSON.stringify(body) : body,
  });
  if (!res.ok) throw new Error(`${method}: HTTP ${res.status} ${await res.text()}`);
  return res.json();
}

async function main() {
  const handle = process.env.BLUESKY_HANDLE;
  const password = process.env.BLUESKY_APP_PASSWORD;
  const dryRun = process.env.DRY_RUN === '1';
  if (!dryRun && (!handle || !password)) {
    console.log('Bluesky secrets not set: nothing posted.');
    return;
  }
  // The deployed address (the SITE_URL repository variable), else package.json "homepage".
  const site = (
    process.env.SITE_URL || JSON.parse(readFileSync('package.json', 'utf8')).homepage
  ).replace(/\/$/, '');
  const feed = await (await fetch(`${site}/feed.xml?v=${Date.now()}`)).text();
  const cutoff = Date.now() - MAX_AGE_DAYS * 86_400_000;
  const recent = blogItems(feed)
    .filter((i) => i.date.getTime() >= cutoff)
    .sort((a, b) => a.date - b.date);

  let session = null;
  const posted = new Set();
  if (!dryRun) {
    session = await xrpc('com.atproto.server.createSession', {
      body: { identifier: handle, password },
    });
    const own = await xrpc('app.bsky.feed.getAuthorFeed', {
      token: session.accessJwt,
      query: { actor: session.did, limit: '100', filter: 'posts_no_replies' },
    });
    for (const f of own.feed ?? []) {
      const uri = f.post?.record?.embed?.external?.uri;
      if (uri) posted.add(uri);
    }
  }

  const todo = recent.filter((i) => !posted.has(i.link)).slice(0, MAX_PER_RUN);
  console.log(`${recent.length} recent blog posts, ${todo.length} to post`);
  for (const item of todo) {
    const { text, facets } = postText(item);
    if (dryRun) {
      console.log(`--- ${item.link}\n${text}`);
      continue;
    }
    let thumb;
    const img = await fetch(thumbUrl(item.link));
    if (img.ok) {
      const bytes = Buffer.from(await img.arrayBuffer());
      if (bytes.length < 950_000) {
        thumb = (
          await xrpc('com.atproto.repo.uploadBlob', {
            token: session.accessJwt,
            body: bytes,
            type: 'image/jpeg',
          })
        ).blob;
      }
    }
    await xrpc('com.atproto.repo.createRecord', {
      token: session.accessJwt,
      body: {
        repo: session.did,
        collection: 'app.bsky.feed.post',
        record: {
          $type: 'app.bsky.feed.post',
          text,
          facets,
          langs: ['en'],
          createdAt: new Date().toISOString(),
          embed: {
            $type: 'app.bsky.embed.external',
            external: {
              uri: item.link,
              title: item.title,
              description: item.description.slice(0, 300),
              ...(thumb ? { thumb } : {}),
            },
          },
        },
      },
    });
    console.log(`Posted: ${item.title}`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
