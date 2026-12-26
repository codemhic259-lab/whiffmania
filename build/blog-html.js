/**
 * HTML fragments for the blog, filled into page templates at build time (and in dev).
 * Every value is escaped; post bodies come pre-rendered from build/blog.js.
 */
import { escapeHtml as esc } from './blog.js';
import { authorLink, loadAuthors } from './authors.js';

const AUTHORS = loadAuthors();
import { AFFILIATE_DISCLOSURE } from './monetization.js';
import { postThumbPaths } from './thumb-paths.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadPromo, promoHtml } from './promo.js';

/** Per-game links shown at the end of every post (src/data/more-on.json). */
export function loadMoreOn(
  file = join(dirname(fileURLToPath(import.meta.url)), '../src/data/more-on.json'),
) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return {};
  }
}
const MORE_ON = loadMoreOn();
const PROMO = loadPromo();

/**
 * "More on <game>:" line closing a post: the game's tier list, patch notes and guides, so
 * every post links to the pages people search for. Leaves out a link to the post itself.
 */
export function moreOnHtml(post, moreOn = MORE_ON) {
  const entry = moreOn[post.game];
  if (!entry) return '';
  const self = `/blog/${post.slug}/`;
  const links = entry.links.filter((l) => l.path !== self);
  if (!links.length) return '';
  return `<p class="source-line post-more-on">More on ${esc(entry.name)}: ${links
    .map((l) => `<a class="text-link" href="${esc(l.path)}">${esc(l.text)}</a>`)
    .join(' · ')}</p>`;
}

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateLabel = (iso) => dateFmt.format(new Date(iso));
const gameOf = (games, id) => games.find((g) => g.id === id);

/**
 * A photo <img>. When smaller copies exist (img.variants, or a photo's 800px img.small),
 * browsers pick the smallest that fills the slot: cards are ~400px, covers up to 820px.
 */
const photoImg = (img, { alt, lazy, sizes = '(max-width: 860px) 100vw, 820px' }) => {
  const variants = img.variants ?? (img.small ? [img.small] : []);
  const srcset = variants.length
    ? ` srcset="${[...variants, { src: img.src, width: img.width }].map((v) => `${esc(v.src)} ${v.width}w`).join(', ')}" sizes="${esc(sizes)}"`
    : '';
  return `<img src="${esc(img.src)}"${srcset} width="${img.width}" height="${img.height}" alt="${esc(alt)}" decoding="async"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} />`;
};

/**
 * An openly licensed photo with its credit line ({ src, alt, credit, license, sourceUrl,
 * width, height }). Used for blog covers and game hub banners; every value is escaped.
 */
export const photoFigureHtml = (img, className = 'post-photo') =>
  `<figure class="${esc(className)}">${photoImg(img, { alt: img.alt })}<figcaption>${img.caption ? `${esc(img.caption)} ` : ''}Photo: <a class="text-link" href="${esc(img.sourceUrl)}" rel="noopener">${esc(img.credit)}</a>, ${esc(img.license)}</figcaption></figure>`;

/** A post's generated thumbnail as an image (1200×630, with 400, 640 and 800px copies). */
const thumbImage = (post) => {
  const p = postThumbPaths(post);
  return {
    src: p.webp,
    width: 1200,
    height: 630,
    variants: [
      { src: p.webp400, width: 400 },
      { src: p.webpSmall, width: 640 },
      { src: p.webp800, width: 800 },
    ],
  };
};

/** Credit line for official fan-kit art in a thumbnail. */
const artCredit = (art) =>
  `Art: ${esc(art.character)}, <a class="text-link" href="${esc(art.kit.url)}" rel="noopener">${esc(art.kit.name)}</a> ${esc(art.kit.notice)}`;

/**
 * The post's cover: its credited photo when it has one, otherwise its generated thumbnail
 * (build/thumbnails.js; official fan-kit art is credited under it). The thumbnail repeats
 * the title, so it is decorative (empty alt); on cards the link carries the title too.
 */
const cover = (post, featured = false) => {
  const img = post.image;
  if (img && featured) return photoFigureHtml(img);
  if (img)
    return `<div class="post-cover post-cover-photo">${photoImg(img, { alt: '', lazy: true, sizes: '(max-width: 640px) 100vw, 400px' })}</div>`;
  const thumb = thumbImage(post);
  if (featured) {
    const caption = post.art ? `<figcaption>${artCredit(post.art)}</figcaption>` : '';
    return `<figure class="post-photo post-thumb">${photoImg(thumb, { alt: '' })}${caption}</figure>`;
  }
  return `<div class="post-cover post-cover-photo post-cover-thumb">${photoImg(thumb, { alt: '', lazy: true, sizes: '(max-width: 640px) 100vw, 400px' })}</div>`;
};

const gameTag = (games, id) => {
  const g = gameOf(games, id);
  return g
    ? `<a class="game-tag" href="/games/${esc(g.id)}/" title="${esc(g.name)}" data-game-tag="${esc(g.id)}">${esc(g.short)}</a>`
    : '';
};

const byline = (post) =>
  `<span>By ${authorLink(AUTHORS, post.author)}</span> · <time datetime="${esc(post.publishedAt)}">${dateLabel(post.publishedAt)}</time> · <span>${post.readMinutes} min read</span>`;

/** Byline, date, reading time and game under a post's title. */
export function postMetaHtml(post, games) {
  const updated =
    post.updatedAt && post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10)
      ? ` · <span>Updated <time datetime="${esc(post.updatedAt)}">${dateLabel(post.updatedAt)}</time></span>`
      : '';
  return `<div class="post-meta">${gameTag(games, post.game)}<p class="muted">${byline(post)}${updated}</p></div>`;
}

export function postBodyHtml(post, live = '') {
  const toc =
    post.headings.length >= 3
      ? `<nav class="post-toc card" aria-label="In this post"><p class="post-toc-title">In this post</p><ol>${post.headings
          .map((h) => `<li><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`)
          .join('')}</ol></nav>`
      : '';
  const disclosure = post.sponsored
    ? `<p class="affiliate-disclosure">${esc(AFFILIATE_DISCLOSURE)}</p>`
    : '';
  return `${disclosure}${cover(post, true)}${live}${toc}<div class="prose post-body">${post.html}</div>${moreOnHtml(post)}${promoHtml(PROMO, { self: `/blog/${post.slug}/` })}`;
}

export function postSourcesHtml(post) {
  return `<ul class="post-sources">${post.sources
    .map(
      (s) => `<li><a class="text-link" href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a></li>`,
    )
    .join('')}</ul>`;
}

/** A post as a card (blog index, home page, "more posts"). */
export function postCardHtml(post, games) {
  return `<article class="card post-card" data-game="${esc(post.game)}">
  <a class="post-card-link" href="/blog/${esc(post.slug)}/" tabindex="-1" aria-hidden="true">${cover(post)}</a>
  <div class="post-card-body">
    <div class="card-tags">${gameTag(games, post.game)}</div>
    <h3 class="post-card-title"><a href="/blog/${esc(post.slug)}/">${esc(post.title)}</a></h3>
    <p class="post-card-excerpt">${esc(post.description)}</p>
    <p class="muted small">${byline(post)}</p>
  </div>
</article>`;
}

/**
 * The homepage's three posts: the newest `featured: true` post first (a guide we want
 * seen, such as a gear guide), then the newest of the rest.
 */
export function homePosts(posts, count = 3) {
  const featured = posts.find((p) => p.featured);
  return featured
    ? [featured, ...posts.filter((p) => p !== featured)].slice(0, count)
    : posts.slice(0, count);
}

export function postListHtml(posts, games) {
  if (!posts.length) return '<p class="empty-state">No posts yet.</p>';
  return `<div class="post-grid">${posts.map((p) => postCardHtml(p, games)).join('\n')}</div>`;
}

/**
 * Posts whose body links to every one of `paths` (e.g. "/players/go1/"), newest first.
 * Uses the rendered HTML, so it counts both hand-written links and the automatic
 * first-mention player links: a post appears only where it really covers the page.
 */
export const postsLinkingTo = (posts, ...paths) =>
  posts.filter((p) => paths.every((path) => p.html.includes(`href="${path}"`)));

/**
 * A "From the blog"-style section, or nothing when there are no posts (so pages never show
 * an empty heading).
 */
export function relatedPostsSection(posts, games, { id, title, alt = false, limit = 3 }) {
  if (!posts.length) return '';
  return `<section class="section${alt ? ' section-alt' : ''}" aria-labelledby="${id}">
        <div class="container">
          <header class="section-head">
            <h2 id="${id}">${esc(title)}</h2>
            <a class="section-link" href="/blog/">All posts <span aria-hidden="true">→</span></a>
          </header>
          ${postListHtml(posts.slice(0, limit), games)}
        </div>
      </section>`;
}

/** Other posts, same game first. */
export function morePostsHtml(post, posts, games, limit = 3) {
  const others = posts.filter((p) => p.slug !== post.slug);
  const ranked = [
    ...others.filter((p) => p.game === post.game),
    ...others.filter((p) => p.game !== post.game),
  ].slice(0, limit);
  return postListHtml(ranked, games);
}
