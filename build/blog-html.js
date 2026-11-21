/**
 * HTML fragments for the blog, filled into page templates at build time (and in dev).
 * Every value is escaped; post bodies come pre-rendered from build/blog.js.
 */
import { escapeHtml as esc } from './blog.js';
import { AFFILIATE_DISCLOSURE } from './monetization.js';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const dateLabel = (iso) => dateFmt.format(new Date(iso));
const gameOf = (games, id) => games.find((g) => g.id === id);

/**
 * A photo <img>. When an 800px copy exists, browsers pick it on phones (and for cards,
 * which are never wider than ~400px) and the full size only on wide screens.
 */
const photoImg = (img, { alt, lazy, sizes = '(max-width: 860px) 100vw, 820px' }) => {
  const srcset = img.small
    ? ` srcset="${esc(img.small.src)} ${img.small.width}w, ${esc(img.src)} ${img.width}w" sizes="${esc(sizes)}"`
    : '';
  return `<img src="${esc(img.src)}"${srcset} width="${img.width}" height="${img.height}" alt="${esc(alt)}" decoding="async"${lazy ? ' loading="lazy"' : ' fetchpriority="high"'} />`;
};

/**
 * An openly licensed photo with its credit line ({ src, alt, credit, license, sourceUrl,
 * width, height }). Used for blog covers and game hub banners; every value is escaped.
 */
export const photoFigureHtml = (img, className = 'post-photo') =>
  `<figure class="${esc(className)}">${photoImg(img, { alt: img.alt })}<figcaption>${img.caption ? `${esc(img.caption)} ` : ''}Photo: <a class="text-link" href="${esc(img.sourceUrl)}" rel="noopener">${esc(img.credit)}</a>, ${esc(img.license)}</figcaption></figure>`;

/**
 * The post's cover: its credited photo when it has one, otherwise a generated cover
 * (rendered by the story-cover section, in the post's game colour). On cards the photo is
 * decorative (the link carries the title), so its alt text is empty there.
 */
const cover = (post, featured = false) => {
  const img = post.image;
  if (img && featured) return photoFigureHtml(img);
  if (img)
    return `<div class="post-cover post-cover-photo">${photoImg(img, { alt: '', lazy: true, sizes: '(max-width: 640px) 100vw, 400px' })}</div>`;
  return `<div class="post-cover" data-section="story-cover" data-cover-id="post-${esc(post.slug)}" data-cover-game="${esc(post.game)}"${featured ? ' data-featured' : ''}></div>`;
};

const gameTag = (games, id) => {
  const g = gameOf(games, id);
  return g
    ? `<a class="game-tag" href="/games/${esc(g.id)}/" title="${esc(g.name)}" data-game-tag="${esc(g.id)}">${esc(g.short)}</a>`
    : '';
};

const byline = (post) =>
  `<span>By ${esc(post.author)}</span> · <time datetime="${esc(post.publishedAt)}">${dateLabel(post.publishedAt)}</time> · <span>${post.readMinutes} min read</span>`;

/** Byline, date, reading time and game under a post's title. */
export function postMetaHtml(post, games) {
  const updated =
    post.updatedAt && post.updatedAt.slice(0, 10) !== post.publishedAt.slice(0, 10)
      ? ` · <span>Updated <time datetime="${esc(post.updatedAt)}">${dateLabel(post.updatedAt)}</time></span>`
      : '';
  return `<div class="post-meta">${gameTag(games, post.game)}<p class="muted">${byline(post)}${updated}</p></div>`;
}

export function postBodyHtml(post) {
  const toc =
    post.headings.length >= 3
      ? `<nav class="post-toc card" aria-label="In this post"><p class="post-toc-title">In this post</p><ol>${post.headings
          .map((h) => `<li><a href="#${esc(h.id)}">${esc(h.text)}</a></li>`)
          .join('')}</ol></nav>`
      : '';
  const disclosure = post.sponsored
    ? `<p class="affiliate-disclosure">${esc(AFFILIATE_DISCLOSURE)}</p>`
    : '';
  return `${disclosure}${cover(post, true)}${toc}<div class="prose post-body">${post.html}</div>`;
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

export function postListHtml(posts, games) {
  if (!posts.length) return '<p class="empty-state">No posts yet.</p>';
  return `<div class="post-grid">${posts.map((p) => postCardHtml(p, games)).join('\n')}</div>`;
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
