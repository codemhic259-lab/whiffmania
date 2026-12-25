/**
 * Patch notes hubs: /patch-notes/ and /patch-notes/<game>/.
 *
 * Each game's hub is one permanent URL for "<game> patch notes" searches. It shows the
 * newest patch post's key facts at the top and lists every earlier patch post, so it stays
 * current without hand edits: a blog post is a patch post when its slug contains
 * "patch-notes" or its front matter has `patch: true` (for update posts named after
 * their content, like Fatal Fury's "ver-3-5-3-gao-boss"). A game gets a hub once it has
 * at least one.
 */

const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );

/** What people type: "GGST patch notes", "Tekken 8 patch notes", "SF6 patch notes". */
const SEARCH_NAMES = {
  'tekken-8': 'Tekken 8',
  'street-fighter-6': 'SF6',
  'fatal-fury-city-of-the-wolves': 'Fatal Fury',
  'guilty-gear-strive': 'GGST',
};
export const searchName = (game) => SEARCH_NAMES[game.id] ?? game.short ?? game.name;

export const isPatchPost = (post) => post.patch === true || post.slug.includes('patch-notes');

export const patchPath = (game) => `/patch-notes/${game.id}/`;

const newestFirst = (a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt));

/** [{ game, posts }] for every game with a patch post, games in site order. */
export function patchHubs(posts, games) {
  return games
    .map((game) => ({
      game,
      posts: posts.filter((p) => p.game === game.id && isPatchPost(p)).sort(newestFirst),
    }))
    .filter((h) => h.posts.length);
}

/** The hub a post belongs to, if it is a patch post. */
export const hubForPost = (post, hubs) =>
  isPatchPost(post) ? (hubs.find((h) => h.game.id === post.game) ?? null) : null;

/** The "Key facts" list from a post's rendered HTML, or ''. */
export function keyFactsHtml(post) {
  const m = String(post.html).match(/<h2 id="key-facts">[^<]*<\/h2>\s*(<ul>[\s\S]*?<\/ul>)/);
  return m ? m[1] : '';
}

const day = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

const monthYear = (iso) =>
  new Date(iso).toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Version number in a patch post's title ("Ver. 2.05", "3.03.06", "v3.03.01"), if any. */
export const patchVersion = (post) =>
  String(post.title).match(/(?:^|[\s(])(?:Ver\.?\s*|v)?(\d+\.\d+(?:\.\d+)*)\b/i)?.[1];

// Searchers compare version numbers, so lead with the latest one when we know it.
export const hubTitle = (hub) => {
  const [latest] = hub.posts;
  const version = patchVersion(latest);
  const when = monthYear(latest.publishedAt);
  return version
    ? `${searchName(hub.game)} Patch Notes Ver. ${version} (${when})`
    : `${searchName(hub.game)} Patch Notes: Latest Update (${when})`;
};

/** One-sentence summary: the lede and the meta description. */
export function hubSummary(hub) {
  const { description } = hub.posts[0];
  // Patch post descriptions usually open with the patch itself; don't say it twice.
  return /patch/i.test(description.slice(0, 40)) || description.startsWith(hub.game.name)
    ? `Latest update: ${description}`
    : `Latest ${hub.game.name} patch notes: ${description}`;
}

export const hubLastmod = (hub) =>
  hub.posts
    .map((p) => p.updatedAt ?? p.publishedAt)
    .sort()
    .at(-1);

/** Body of /patch-notes/<game>/: latest patch with its key facts, then earlier patches. */
export function hubBodyHtml(hub, { postList, links = [] }) {
  const [latest, ...older] = hub.posts;
  const facts = keyFactsHtml(latest);
  const more = links.length
    ? `<p class="source-line">More on ${esc(hub.game.name)}: ${links
        .map((l) => `<a class="text-link" href="${esc(l.path)}">${esc(l.label)}</a>`)
        .join(' · ')}</p>`
    : '';
  return `<section class="section section-tight" aria-labelledby="patch-latest-title">
        <div class="container container-narrow">
          <header class="section-head"><h2 id="patch-latest-title">Latest patch: ${esc(latest.title)}</h2></header>
          <div class="prose">
            <p>Summary posted ${esc(day(latest.publishedAt))}.</p>
            ${facts}
            <p><a class="text-link" href="/blog/${esc(latest.slug)}/">Read the full patch notes summary <span aria-hidden="true">→</span></a></p>
          </div>
        </div>
      </section>
      <section class="section section-alt" aria-labelledby="patch-history-title">
        <div class="container">
          ${older.length ? `<header class="section-head"><h2 id="patch-history-title">Earlier patches</h2></header>${postList(older)}` : `<header class="section-head"><h2 id="patch-history-title">Patch history</h2></header><p>This is the first ${esc(hub.game.name)} patch we have summarised. Earlier patches are on the publisher's site.</p>`}
          <p class="source-line">Every summary links to the publisher's official patch notes in its sources. New patches are added here as we cover them.</p>
          ${more}
        </div>
      </section>`;
}

/** Cards for /patch-notes/: one per game (same card style as the event and country lists). */
export function hubIndexHtml(hubs) {
  if (!hubs.length) return '<p class="empty-state">No patch notes yet.</p>';
  return `<ul class="guide-list">${hubs
    .map((hub) => {
      const latest = hub.posts[0];
      const n = hub.posts.length;
      return `<li class="card guide-card"><a class="guide-link" href="${patchPath(hub.game)}"><span class="guide-game">${esc(hub.game.name)}</span><span class="guide-title">${esc(searchName(hub.game))} patch notes</span><span class="muted small">Latest: ${esc(latest.title)} · posted ${esc(day(latest.publishedAt))} · ${n} ${n === 1 ? 'patch' : 'patches'} covered</span></a></li>`;
    })
    .join('')}</ul>`;
}

/** Line under a patch post linking to its game's hub. */
export const postHubLinkHtml = (hub) =>
  `<p class="source-line">See every ${esc(hub.game.name)} update on our <a class="text-link" href="${patchPath(hub.game)}">${esc(searchName(hub.game))} patch notes page</a>.</p>`;
