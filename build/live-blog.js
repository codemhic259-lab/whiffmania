/**
 * Live blogs: a post with `live: <bracket ids>` in its front matter gets a "Live updates"
 * section at the top, built from those start.gg brackets on every build. During an event
 * the live-results workflow rebuilds the site hourly, so the section keeps itself current
 * with no one editing the post: for each bracket, the champion and top 8 once it is over,
 * or the latest finished sets while it is being played. Every line comes from start.gg.
 */
import { escapeHtml as esc } from './blog.js';

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000; // Pakistan Standard Time, UTC+5, no daylight saving

const hhmm = (d) => d.toISOString().slice(11, 16);
const pkt = (d) => {
  const t = new Date(d.getTime() + PKT_OFFSET_MS);
  const h = t.getUTCHours();
  return `${h % 12 || 12}:${String(t.getUTCMinutes()).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

/** "Pakistan Tekken League 2026 – Finale LCQ" → "Finale LCQ". */
const shortName = (event) => String(event).split(' – ').pop();

/**
 * @param {{ live: string[] }} post
 * @param {Array} brackets  every loaded bracket
 * @param {Array<{ name: string, slug: string, aliases?: string[] }>} players
 * @param {Date} now  build time, shown as "last updated"
 */
export function liveBlogHtml(post, brackets, players = [], now = new Date()) {
  const profile = (name) => {
    const k = String(name ?? '').toLowerCase();
    return players.find(
      (p) => p.name.toLowerCase() === k || (p.aliases ?? []).some((a) => a.toLowerCase() === k),
    );
  };
  const who = (name) => {
    const p = profile(name);
    return p ? `<a class="text-link" href="/players/${esc(p.slug)}/">${esc(name)}</a>` : esc(name);
  };

  // Newest stage first: the one being played (or just finished) is what readers want.
  const shown = post.live
    .map((id) => brackets.find((b) => b.id === id))
    .filter(Boolean)
    .reverse();

  const blocks = shown.map((b) => {
    const link = `<a class="text-link" href="/brackets/#${esc(b.id)}">Full bracket</a>`;
    const entrants = Number.isInteger(b.entrants) ? ` · ${b.entrants} entrants` : '';
    if (b.inProgress) {
      const sets = (b.recent ?? [])
        .map((s) => {
          const [w, l, ws, ls] = s.s1 > s.s2 ? [s.p1, s.p2, s.s1, s.s2] : [s.p2, s.p1, s.s2, s.s1];
          return `<li><span class="muted small">${esc(s.round)}</span> <strong>${who(w)}</strong> beat ${who(l)} ${ws}-${ls}</li>`;
        })
        .join('');
      return `<section class="live-block" data-status="in-progress">
  <h3>${esc(shortName(b.event))} <span class="live-badge">Live</span></h3>
  <p class="muted small">In progress${entrants} · ${link}</p>
  ${sets ? `<p class="small">Latest results, newest first:</p><ol class="live-sets">${sets}</ol>` : '<p>No sets finished yet.</p>'}
</section>`;
    }
    const top = (b.placements ?? [])
      .slice(0, 8)
      .map((p) => `<li><span class="placement-rank">${esc(p.place)}</span> ${who(p.player)}</li>`)
      .join('');
    return `<section class="live-block" data-status="champion">
  <h3>${esc(shortName(b.event))}: ${b.champion ? `${who(b.champion)} wins` : 'finished'}</h3>
  <p class="muted small">Final${entrants} · ${link}</p>
  ${top ? `<ol class="live-top8">${top}</ol>` : ''}
</section>`;
  });

  const body = blocks.length
    ? blocks.join('')
    : '<p>Results appear here as soon as the first sets are played.</p>';
  return `<aside class="live-blog card" aria-labelledby="live-title">
  <h2 id="live-title">Live updates</h2>
  <p class="muted small">From <a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a>, checked hourly during the event. Last update <time datetime="${now.toISOString()}">${hhmm(now)} UTC (${pkt(now)} in Pakistan)</time>.</p>
  ${body}
</aside>`;
}
