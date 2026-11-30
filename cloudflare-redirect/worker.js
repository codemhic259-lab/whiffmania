/**
 * The old Cloudflare address (whiffmania.codemhic259.workers.dev) since the move to
 * Hostinger on 30 November 2026: every URL redirects permanently to the same path on
 * whiffmania.com, so old links and bookmarks keep working and search engines move over.
 * Deployed by .github/workflows/cloudflare-redirect.yml.
 */
export const SITE = 'https://whiffmania.com';

export function redirectUrl(requestUrl) {
  const url = new URL(requestUrl);
  return `${SITE}${url.pathname}${url.search}`;
}

export default {
  fetch(request) {
    return Response.redirect(redirectUrl(request.url), 301);
  },
};
