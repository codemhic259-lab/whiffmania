/**
 * Optional revenue and audience features, all driven by src/data/monetization.json and all
 * OFF until their field is filled in:
 *
 *   analytics.cloudflareToken  Cloudflare Web Analytics (cookie-free) beacon on every page
 *   support.kofi               "Support Whiffmania" link in the footer and on About
 *   newsletter.buttondown      email sign-up form (Buttondown) on home, blog and posts
 *   affiliate.amazonTag        Amazon Associates tag added to Amazon links in blog posts,
 *                              which are then marked rel="sponsored" with a disclosure
 *
 * The Content Security Policy only opens the extra hosts a feature needs once it is on.
 * Values are validated strictly because they end up in HTML attributes and URLs.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = join(
  dirname(fileURLToPath(import.meta.url)),
  '..',
  'src',
  'data',
  'monetization.json',
);

const RULES = {
  cloudflareToken: /^[a-f0-9]{32}$/,
  kofi: /^[A-Za-z0-9_]{3,40}$/,
  buttondown: /^[A-Za-z0-9_-]{1,64}$/,
  amazonTag: /^[a-z0-9-]{2,40}-\d{2}$/,
};

/** Read and validate the config. Unknown or malformed values fail the build. */
export function parseMonetization(raw = {}) {
  const pick = (value, rule, name) => {
    const v = typeof value === 'string' ? value.trim() : '';
    if (v && !RULES[rule].test(v)) throw new Error(`monetization.json: invalid ${name} "${v}"`);
    return v || null;
  };
  return {
    cloudflareToken: pick(
      raw.analytics?.cloudflareToken,
      'cloudflareToken',
      'analytics.cloudflareToken',
    ),
    kofi: pick(raw.support?.kofi, 'kofi', 'support.kofi'),
    buttondown: pick(raw.newsletter?.buttondown, 'buttondown', 'newsletter.buttondown'),
    amazonTag: pick(raw.affiliate?.amazonTag, 'amazonTag', 'affiliate.amazonTag'),
  };
}

export const MONETIZATION = parseMonetization(JSON.parse(readFileSync(FILE, 'utf8')));

/** Extra CSP sources each enabled feature needs (nothing when everything is off). */
export function cspExtras(m = MONETIZATION) {
  return {
    script: m.cloudflareToken ? ['https://static.cloudflareinsights.com'] : [],
    connect: m.cloudflareToken ? ['https://cloudflareinsights.com'] : [],
    form: m.buttondown ? ['https://buttondown.com'] : [],
  };
}

/** Cloudflare Web Analytics beacon (cookie-free, no personal data), or nothing. */
export function analyticsTag(m = MONETIZATION) {
  if (!m.cloudflareToken) return '';
  return `<script defer src="https://static.cloudflareinsights.com/beacon.min.js" data-cf-beacon='{"token": "${m.cloudflareToken}"}'></script>`;
}

const kofiUrl = (m) => `https://ko-fi.com/${m.kofi}`;

/** Footer list item linking to the support page, or nothing. */
export function supportLinkHtml(m = MONETIZATION) {
  if (!m.kofi) return '';
  return `<li><a href="${kofiUrl(m)}" rel="noopener">Support Whiffmania</a></li>`;
}

/** About page section explaining how the site is funded, or nothing. */
export function supportCardHtml(m = MONETIZATION) {
  if (!m.kofi && !m.amazonTag) return '';
  const parts = [];
  if (m.kofi) {
    parts.push(
      `<p>Whiffmania is free and independent. If it helps you follow the scene, you can support it on Ko-fi; every contribution goes towards keeping the site running.</p><p><a class="btn" href="${kofiUrl(m)}" rel="noopener">Support Whiffmania on Ko-fi</a></p>`,
    );
  }
  if (m.amazonTag) {
    parts.push(
      '<p>Some guides contain affiliate links. As an Amazon Associate, Whiffmania earns from qualifying purchases, at no extra cost to you. Affiliate links never influence our coverage, and every post that uses them says so at the top.</p>',
    );
  }
  return `<h2 id="support">How Whiffmania is funded</h2><div class="card support-card">${parts.join('')}</div>`;
}

/** Email sign-up form (plain HTML POST to Buttondown, no script), or nothing. */
export function newsletterHtml(m = MONETIZATION) {
  if (!m.buttondown) return '';
  const action = `https://buttondown.com/api/emails/embed-subscribe/${m.buttondown}`;
  return `<section class="section" aria-labelledby="newsletter-title"><div class="container container-narrow"><div class="card newsletter-card">
  <h2 id="newsletter-title">The weekly Whiffmania</h2>
  <p class="muted">Results, points races and the week's biggest fighting game news in one email. Free, no spam, unsubscribe any time.</p>
  <form class="newsletter-form" action="${action}" method="post" target="_blank">
    <label class="visually-hidden" for="newsletter-email">Email address</label>
    <input id="newsletter-email" type="email" name="email" required autocomplete="email" placeholder="you@example.com" />
    <input type="hidden" name="embed" value="1" />
    <button class="btn" type="submit">Subscribe</button>
  </form>
</div></div></section>`;
}

const AMAZON_HOST =
  /^(?:www\.|smile\.)?amazon\.(?:com|co\.uk|co\.jp|de|fr|it|es|ca|com\.au|in|sg|ae|sa|nl|se|pl|com\.mx|com\.br)$/;

/**
 * An outbound link in a post: Amazon product links get the associate tag and are marked
 * sponsored when a tag is configured, amzn.to short links are marked sponsored as they are;
 * everything else is unchanged.
 * @returns {{ href: string, sponsored: boolean }}
 */
export function affiliateLink(href, m = MONETIZATION) {
  if (!m.amazonTag) return { href, sponsored: false };
  let url;
  try {
    url = new URL(href);
  } catch {
    return { href, sponsored: false };
  }
  if (url.protocol !== 'https:') return { href, sponsored: false };
  // SiteStripe short links (amzn.to) already carry our tag; keep them as they are.
  if (url.hostname === 'amzn.to') return { href: url.toString(), sponsored: true };
  if (!AMAZON_HOST.test(url.hostname)) return { href, sponsored: false };
  url.searchParams.set('tag', m.amazonTag);
  return { href: url.toString(), sponsored: true };
}

export const AFFILIATE_DISCLOSURE =
  'This post contains affiliate links. As an Amazon Associate, Whiffmania earns from qualifying purchases, at no extra cost to you. It never affects what we recommend.';
