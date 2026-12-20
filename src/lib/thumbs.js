/**
 * Where generated thumbnails are published (rendered at build time by build/thumbnails.js).
 * Shared by the build and the browser, so news cards can point at their thumbnail.
 */

/** A news story's thumbnail: 1200×630 WebP plus 400, 640 and 800px copies. */
export const newsThumbPaths = (item) => {
  const id = String(item?.id ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-');
  const base = `/og/news-${id}`;
  return {
    webp: `${base}.webp`,
    webpSmall: `${base}-640w.webp`,
    webp400: `${base}-400w.webp`,
    webp800: `${base}-800w.webp`,
  };
};

/** srcset for a generated thumbnail, smallest first. */
export const thumbSrcset = (p) =>
  `${p.webp400} 400w, ${p.webpSmall} 640w, ${p.webp800} 800w, ${p.webp} 1200w`;
