/**
 * Content Security Policy applied to the production build (also mirrored in
 * public/_headers). JSON-LD <script type="application/ld+json"> blocks are data, not
 * executed, so they are not affected by script-src.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  // Official trailers only, and only after the visitor presses play (src/sections/trailer.js).
  'frame-src https://www.youtube-nocookie.com',
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  'upgrade-insecure-requests',
].join('; ');

export const injectCsp = (html) =>
  html.replace('<!-- CSP -->', `<meta http-equiv="Content-Security-Policy" content="${CSP}" />`);

/** Vite plugin: inject the CSP <meta> into every page at build time only (dev HMR needs inline styles). */
export function cspPlugin() {
  return { name: 'inject-csp', apply: 'build', transformIndexHtml: (html) => injectCsp(html) };
}
