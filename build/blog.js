/**
 * Blog posts: Markdown files in content/blog/<slug>.md, rendered to static HTML at build
 * time (posts never reach the browser as Markdown, and raw HTML in a post is escaped).
 *
 * Front matter (every field required unless noted):
 *   ---
 *   title: SNK World Championship 2026 Finals preview
 *   description: One or two sentences for search results and cards.
 *   publishedAt: 2026-11-18T12:00:00Z
 *   updatedAt: 2026-11-19T09:00:00Z         (optional)
 *   game: fatal-fury-city-of-the-wolves      (a games.json id)
 *   author: C0de
 *   sources:
 *     - SNK / TriplePoint | https://example.com/press-release
 *   image: /blog/images/venue.webp            (optional photo cover; the five fields
 *   imageAlt: What the photo shows             below are then required. Only openly
 *   imageCredit: Photographer name             licensed photos, saved in public/.)
 *   imageLicense: CC BY-SA 4.0
 *   imageSource: https://commons.wikimedia.org/wiki/File:…
 *   imageSize: 1200x675
 *   imageCaption: What and when, if it isn't this event   (optional)
 *   art: ggst-sol                              (optional official fan-kit character for the
 *                                               generated thumbnail; see build/fan-art.js)
 *   thumb: results                             (optional thumbnail motif without fan art:
 *                                               mascot, results, gear or release; guessed
 *                                               from the title when left out)
 *   pin: true                                  (optional: keep the post first in its game
 *                                               hub's blog section, for evergreen pages people
 *                                               search for, like a season's roster)
 *   patch: true                                (optional: list it on the game's patch notes
 *                                               hub, for update posts whose slug doesn't
 *                                               contain "patch-notes"; see patch-notes.js)
 *   live: b-event-lcq, b-event-top-8           (optional: makes it a live blog. Bracket ids
 *                                               from startgg-events.json; each rebuild
 *                                               adds their latest results, see live-blog.js)
 *   ---
 *
 * Posts without a photo get a generated thumbnail (build/thumbnails.js): official fan-kit
 * art where the publisher allows it (Guilty Gear -Strive-), an original design otherwise.
 *
 * Supported Markdown: ## and ### headings, paragraphs, - and 1. lists, > quotes,
 * **bold**, *italic* and [links](https://… or /path/). Anything else is plain text.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { affiliateLink, MONETIZATION } from './monetization.js';
import { linkCharacterMentions, linkPlayerMentions } from './player-links.js';
import { resolveFanArt } from './fan-art.js';
import { INPUT_MARKER, renderInput } from './inputs.js';

const BLOG_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'blog');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const WORDS_PER_MINUTE = 230;

export const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

/** Only https and root-relative links are allowed in posts. */
export const safeHref = (url) => {
  const u = String(url ?? '').trim();
  if (/^\/(?!\/)[\w\-./#?=&%]*$/.test(u)) return u;
  try {
    return new URL(u).protocol === 'https:' ? u : null;
  } catch {
    return null;
  }
};

/** Split "---\nkey: value\n---\nbody" into { meta, body }. */
export function parseFrontMatter(text) {
  const m = String(text)
    .replace(/^\uFEFF/, '') // byte-order mark from some editors
    .match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('Missing front matter (--- … ---) at the top of the post');
  const meta = {};
  let listKey = null;
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim()) continue;
    const item = line.match(/^\s+-\s+(.*)$/);
    if (item && listKey) {
      meta[listKey].push(item[1].trim());
      continue;
    }
    const kv = line.match(/^([A-Za-z][\w]*):\s*(.*)$/);
    if (!kv) throw new Error(`Can't read front matter line: "${line}"`);
    const [, key, value] = kv;
    if (value === '') {
      meta[key] = [];
      listKey = key;
    } else {
      meta[key] = unquote(value.trim());
      listKey = null;
    }
  }
  return { meta, body: m[2] };
}

/**
 * YAML-style quoting ('Title: subtitle' or "Title: subtitle") is optional in our front
 * matter, but writers add it around values with a colon: strip one matching pair, and
 * undo the doubled quote YAML uses inside single quotes ('Jack-O''s' → Jack-O's).
 */
function unquote(v) {
  const q = v[0];
  if (v.length < 2 || (q !== "'" && q !== '"') || v.at(-1) !== q) return v;
  const inner = v.slice(1, -1);
  // A lone quote inside means the value isn't one quoted string ('Sol' vs 'Ky').
  if (q === "'") return inner.replaceAll("''", '').includes("'") ? v : inner.replaceAll("''", "'");
  return inner.replaceAll('\\"', '').includes('"') ? v : inner.replaceAll('\\"', '"');
}

/**
 * Inline Markdown → HTML. Links are swapped for placeholders first, so bold/italic can
 * wrap a link (**[Name](/players/name/)**) and URLs are never touched by emphasis rules;
 * all text is escaped before any markup is added.
 */
export function renderInline(text, { affiliate = MONETIZATION, onSponsored } = {}) {
  const links = [];
  const withTokens = String(text)
    .replaceAll('\uE000', '')
    // {{236HS}} \u2192 input icons (build/inputs.js), kept out of the emphasis rules.
    .replace(INPUT_MARKER, (_, notation) => {
      links.push(renderInput(notation));
      return `\uE000${links.length - 1}\uE000`;
    })
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const safe = safeHref(url);
      const inner = emphasis(escapeHtml(label));
      const { href, sponsored } = safe ? affiliateLink(safe, affiliate) : { href: null };
      if (sponsored) onSponsored?.();
      const rel = sponsored
        ? ' rel="sponsored nofollow noopener"'
        : href?.startsWith('https://')
          ? ' rel="noopener"'
          : '';
      links.push(
        href ? `<a class="text-link" href="${escapeHtml(href)}"${rel}>${inner}</a>` : inner,
      );
      return `\uE000${links.length - 1}\uE000`;
    });
  return emphasis(escapeHtml(withTokens)).replace(/\uE000(\d+)\uE000/g, (_, i) => links[i]);
}

const emphasis = (html) =>
  html
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')
    // _italic_ too (Prettier's preferred style), but not inside words like snake_case.
    .replace(/(^|[^\w])_([^_\s][^_]*)_(?![\w])/g, '$1<em>$2</em>');

export const headingId = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** "| a | b |" → ['a', 'b']. */
const tableCells = (line) =>
  line
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((c) => c.trim());

/** A GitHub-style table: every line starts with |, the second is the --- separator. */
const isTable = (lines) =>
  lines.length >= 2 &&
  lines.every((l) => l.startsWith('|')) &&
  tableCells(lines[1]).every((c) => /^:?-{3,}:?$/.test(c));

/**
 * Table → the site's results-table. Each cell carries its column name (data-label), so
 * on phones, where the header row is hidden and rows stack, every value keeps its label.
 */
function renderTable(lines, inline) {
  const head = tableCells(lines[0]);
  const labels = head.map((h) => escapeHtml(plainText(h)));
  const rows = lines.slice(2).map((l) => {
    const cells = tableCells(l);
    return `<tr>${head.map((_, i) => `<td data-label="${labels[i]}"><span>${inline(cells[i] ?? '')}</span></td>`).join('')}</tr>`;
  });
  return `<div class="card table-card table-scroll post-table"><table class="results-table is-labelled"><thead><tr>${head.map((h) => `<th scope="col">${inline(h)}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

/** Block Markdown → HTML. Returns { html, headings } (h2s, for a table of contents). */
export function renderMarkdown(md, { affiliate = MONETIZATION } = {}) {
  let sponsored = false;
  const inline = (s) =>
    renderInline(s, {
      affiliate,
      onSponsored: () => {
        sponsored = true;
      },
    });
  const blocks = String(md)
    .replace(/\r\n/g, '\n')
    .trim()
    .split(/\n\s*\n/);
  const headings = [];
  // Ids must be unique on the page: a section heading and an FAQ question can share the
  // same wording, so later repeats get -2, -3, ...
  const usedIds = new Map();
  const uniqueId = (text) => {
    const base = headingId(text);
    const n = (usedIds.get(base) ?? 0) + 1;
    usedIds.set(base, n);
    return n === 1 ? base : `${base}-${n}`;
  };
  const html = blocks
    .map((block) => {
      const lines = block.split('\n').map((l) => l.trim());
      const h = lines[0].match(/^(#{2,3})\s+(.+)$/);
      if (h && lines.length === 1) {
        const level = h[1].length;
        const id = uniqueId(h[2]);
        if (level === 2) headings.push({ id, text: h[2] });
        return `<h${level} id="${id}">${inline(h[2])}</h${level}>`;
      }
      if (isTable(lines)) return renderTable(lines, inline);
      if (lines.every((l) => /^-\s+/.test(l))) {
        return `<ul>${lines.map((l) => `<li>${inline(l.replace(/^-\s+/, ''))}</li>`).join('')}</ul>`;
      }
      if (lines.every((l) => /^\d+\.\s+/.test(l))) {
        return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\.\s+/, ''))}</li>`).join('')}</ol>`;
      }
      if (lines.every((l) => l.startsWith('>'))) {
        const text = lines.map((l) => l.replace(/^>\s?/, '')).join(' ');
        return `<blockquote><p>${inline(text)}</p></blockquote>`;
      }
      return `<p>${inline(lines.join(' '))}</p>`;
    })
    .join('\n');
  return { html, headings, sponsored };
}

/** Markdown inline text → plain text (links keep their label, emphasis markers go). */
const plainText = (md) =>
  String(md)
    .replace(INPUT_MARKER, '$1')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1$2')
    .replace(/(^|[^\w])_([^_\s][^_]*)_(?![\w])/g, '$1$2')
    .replace(/\s+/g, ' ')
    .trim();

const FAQ_HEADING = /^##\s+(?:frequently asked questions|faqs?)\s*$/i;

/**
 * Questions and answers from a post's "## Frequently asked questions" section: each
 * "### Question?" followed by its answer paragraph(s). Emitted as FAQPage structured data
 * so search and answer engines can quote them.
 */
export function extractFaq(md) {
  const lines = String(md).replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => FAQ_HEADING.test(l.trim()));
  if (start === -1) return [];
  const faq = [];
  let current = null;
  for (const raw of lines.slice(start + 1)) {
    const line = raw.trim();
    if (/^##\s/.test(line)) break; // next section ends the FAQ
    const q = line.match(/^###\s+(.+)$/);
    if (q) {
      current = { question: plainText(q[1]), answer: '' };
      faq.push(current);
    } else if (current && line) {
      current.answer =
        `${current.answer} ${plainText(line.replace(/^[-*>]\s+|^\d+\.\s+/, ''))}`.trim();
    }
  }
  return faq.filter((f) => f.question && f.answer);
}

const validDate = (v) => typeof v === 'string' && !Number.isNaN(new Date(v).getTime());

const IMAGE_SRC = /^\/blog\/images\/[a-z0-9]+(?:-[a-z0-9]+)*\.webp$/;
const SMALL_WIDTH = 800;

/**
 * Optional photo cover. Every credit field is required once `image` is set. Photos are
 * WebP (made with `npm run images`), with an 800px copy for phones and cards and the
 * original .jpg kept only as the social share image.
 */
function parseImage(meta) {
  if (!meta.image) return null;
  if (!IMAGE_SRC.test(meta.image)) {
    throw new Error('image must be /blog/images/<lowercase-name>.webp (run npm run images)');
  }
  for (const key of ['imageAlt', 'imageCredit', 'imageLicense', 'imageSource', 'imageSize']) {
    if (!meta[key] || typeof meta[key] !== 'string') throw new Error(`image needs "${key}"`);
  }
  if (!meta.imageSource.startsWith('https://') || !safeHref(meta.imageSource)) {
    throw new Error('imageSource must be an https URL');
  }
  const size = meta.imageSize.match(/^(\d{2,4})x(\d{2,4})$/);
  if (!size) throw new Error('imageSize must be WIDTHxHEIGHT, e.g. 1200x675');
  const width = Number(size[1]);
  return {
    src: meta.image,
    small:
      width > SMALL_WIDTH
        ? { src: meta.image.replace(/\.webp$/, `-${SMALL_WIDTH}w.webp`), width: SMALL_WIDTH }
        : null,
    share: meta.image.replace(/\.webp$/, '.jpg'),
    alt: meta.imageAlt,
    credit: meta.imageCredit,
    license: meta.imageLicense,
    sourceUrl: meta.imageSource,
    caption: typeof meta.imageCaption === 'string' ? meta.imageCaption : null,
    width,
    height: Number(size[2]),
  };
}

/**
 * Parse and validate one post. Throws with the file name on any problem, so a broken
 * post fails the build instead of publishing.
 */
export function parsePost(
  slug,
  text,
  gameIds = [],
  { affiliate = MONETIZATION, players = [], characters = [] } = {},
) {
  const where = `content/blog/${slug}.md`;
  try {
    if (!SLUG.test(slug)) throw new Error('file name must be lowercase-words-with-dashes');
    const { meta, body } = parseFrontMatter(text);
    for (const key of ['title', 'description', 'publishedAt', 'game', 'author']) {
      if (!meta[key] || typeof meta[key] !== 'string') throw new Error(`missing "${key}"`);
    }
    if (!validDate(meta.publishedAt)) throw new Error('publishedAt is not a valid date');
    if (meta.updatedAt && !validDate(meta.updatedAt)) throw new Error('updatedAt is not a date');
    if (gameIds.length && !gameIds.includes(meta.game)) {
      throw new Error(`unknown game "${meta.game}"`);
    }
    const sources = (Array.isArray(meta.sources) ? meta.sources : []).map((s) => {
      const [name, url] = s.split('|').map((x) => x.trim());
      if (!name || !url?.startsWith('https://') || !safeHref(url)) {
        throw new Error(`source must be "Name | https://url", got "${s}"`);
      }
      return { name, url };
    });
    if (!sources.length) throw new Error('at least one source is required');
    const image = parseImage(meta);
    if (meta.art !== undefined && typeof meta.art !== 'string')
      throw new Error('art must be a key');
    // A photo cover replaces the generated thumbnail, so fan art only applies without one.
    const art = image ? null : resolveFanArt(meta.art, meta.game, affiliate);
    const THUMBS = ['mascot', 'results', 'gear', 'release'];
    if (meta.thumb !== undefined && !THUMBS.includes(meta.thumb)) {
      throw new Error(`thumb must be one of ${THUMBS.join(', ')}`);
    }
    if (meta.pin !== undefined && meta.pin !== 'true') throw new Error('pin must be true');
    if (meta.patch !== undefined && meta.patch !== 'true') throw new Error('patch must be true');
    if (meta.featured !== undefined && meta.featured !== 'true') {
      throw new Error('featured must be true');
    }
    const live =
      meta.live === undefined
        ? []
        : String(meta.live)
            .split(',')
            .map((x) => x.trim());
    if (live.some((id) => !/^b-[a-z0-9-]+$/.test(id))) {
      throw new Error('live must be bracket ids separated by commas');
    }
    const linkedBody = linkCharacterMentions(
      linkPlayerMentions(body, players, { game: meta.game }),
      characters,
      { game: meta.game, players },
    );
    const { html, headings, sponsored } = renderMarkdown(linkedBody, { affiliate });
    const words = body.split(/\s+/).filter(Boolean).length;
    return {
      slug,
      title: meta.title,
      description: meta.description,
      publishedAt: meta.publishedAt,
      updatedAt: meta.updatedAt ?? meta.publishedAt,
      game: meta.game,
      author: meta.author,
      sources,
      image,
      art,
      thumb: meta.thumb ?? null,
      ...(live.length && { live }),
      ...(meta.pin === 'true' && { pin: true }),
      ...(meta.patch === 'true' && { patch: true }),
      ...(meta.featured === 'true' && { featured: true }),
      faq: extractFaq(body),
      sponsored,
      html,
      headings,
      readMinutes: Math.max(1, Math.round(words / WORDS_PER_MINUTE)),
    };
  } catch (err) {
    throw new Error(`${where}: ${err.message}`, { cause: err });
  }
}

/** Every post, newest first. */
export function loadPosts(gameIds = [], dir = BLOG_DIR, { players = [], characters = [] } = {}) {
  let files;
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_'));
  } catch {
    return [];
  }
  return files
    .map((f) =>
      parsePost(f.replace(/\.md$/, ''), readFileSync(join(dir, f), 'utf8'), gameIds, {
        players,
        characters,
      }),
    )
    .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
}
