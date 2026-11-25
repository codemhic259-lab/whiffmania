/** Where a post's generated thumbnail is published (rendered by build/thumbnails.js). */
export const postThumbPaths = (post) => {
  const base = `/og/post-${post.slug}`;
  return { jpg: `${base}.jpg`, webp: `${base}.webp`, webpSmall: `${base}-640w.webp` };
};
