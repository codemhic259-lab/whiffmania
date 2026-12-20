/** Where a post's generated thumbnail is published (rendered by build/thumbnails.js). */
export const postThumbPaths = (post) => {
  const base = `/og/post-${post.slug}`;
  return {
    jpg: `${base}.jpg`,
    webp: `${base}.webp`,
    webpSmall: `${base}-640w.webp`,
    webp400: `${base}-400w.webp`,
    webp800: `${base}-800w.webp`,
  };
};

/** A character page's header and share image. */
export const characterThumbPaths = (gameId, slug) => {
  const base = `/og/character-${gameId}-${slug}`;
  return { jpg: `${base}.jpg`, webp: `${base}.webp`, webpSmall: `${base}-640w.webp` };
};

/** A character page's portrait (the official render, resized). */
export const characterPortraitPath = (gameId, slug) => `/characters/img/${gameId}-${slug}.webp`;
