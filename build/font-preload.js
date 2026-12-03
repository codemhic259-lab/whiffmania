/**
 * Preloads the two web fonts every page shows above the fold, so the browser fetches them
 * alongside the stylesheet instead of only after parsing it. Without this the text paints in
 * the fallback font first and visibly reflows when the fonts arrive, which is what made the
 * home page's mobile Speed Index slow.
 *
 * The file names carry Vite's content hash, so they are looked up in the bundle.
 */
export const PRELOAD_FONTS = [
  /^inter-latin-wght-normal-[\w-]+\.woff2$/, // body text
  /^rajdhani-latin-700-normal-[\w-]+\.woff2$/, // headings
];

export function preloadTags(fileNames) {
  return PRELOAD_FONTS.map((re) => fileNames.find((f) => re.test(f.split('/').pop())))
    .filter(Boolean)
    .map((f) => ({
      tag: 'link',
      attrs: { rel: 'preload', href: `/${f}`, as: 'font', type: 'font/woff2', crossorigin: '' },
      injectTo: 'head',
    }));
}

export function fontPreload() {
  return {
    name: 'font-preload',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!ctx.bundle) return html;
        return { html, tags: preloadTags(Object.keys(ctx.bundle)) };
      },
    },
  };
}
