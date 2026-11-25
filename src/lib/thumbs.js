/**
 * Where generated thumbnails are published (rendered at build time by build/thumbnails.js).
 * Shared by the build and the browser, so news cards can point at their thumbnail.
 */

/** A news story's thumbnail: 1200×630 WebP plus a 640px copy for cards. */
export const newsThumbPaths = (item) => {
  const id = String(item?.id ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const base = `/og/news-${id}`;
  return { webp: `${base}.webp`, webpSmall: `${base}-640w.webp` };
};
