/**
 * Live blogs: a post with `live: <bracket ids>` in its front matter gets a "Live updates"
 * section at the top, built from those start.gg brackets on every build. During an event
 * the live-results workflow rebuilds the site hourly, so the section keeps itself current
 * with no one editing the post: for each bracket, the champion and top 8 once it is over,
 * or the latest finished sets while it is being played. Every match played on stream also
 * gets a short write-up (writeUp below): the score, upsets by seeding, deciding games, what
 * the result means in the bracket, and what the site knows about both players. Every line
 * comes from start.gg or the site's own data; nothing is described that start.gg doesn't
 * record (no characters or moments from the stream itself).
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

const ordinal = (n) => {
  const v = Number(n) % 100;
  return `${n}${v >= 11 && v <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][Number(n) % 10] || 'th'}`;
};

/**
 * A streamed match as a few factual sentences.
 * @param {{ round: string, pool?: string, losersSide: boolean, p1: string, p2: string,
 *   s1: number, s2: number, seed1?: number, seed2?: number }} set
 * @param {(name: string) => string} who  a player's name as HTML (linked to the profile)
 * @param {(name: string) => string | null} context  what the site knows about a player
 */
export function writeUp(set, who, context = () => null) {
  const p1Won = set.s1 > set.s2;
  const [w, l] = p1Won ? [set.p1, set.p2] : [set.p2, set.p1];
  const [ws, ls] = p1Won ? [set.s1, set.s2] : [set.s2, set.s1];
  const [wSeed, lSeed] = p1Won ? [set.seed1, set.seed2] : [set.seed2, set.seed1];
  const lines = [];
  if (wSeed && lSeed && wSeed > lSeed) {
    if (lSeed === 1) lines.push(`${who(w)}, seeded ${ordinal(wSeed)}, beat the top seed.`);
    else if (wSeed - lSeed >= 8) {
      lines.push(
        `An upset on seeding: ${who(w)} was seeded ${ordinal(wSeed)}, ${who(l)} ${ordinal(lSeed)}.`,
      );
    }
  }
  if (ls === 0) lines.push(`${who(w)} didn't drop a game.`);
  else if (ws - ls === 1) lines.push('It went to a deciding game.');
  if (!/grand final/i.test(set.round)) {
    lines.push(
      set.losersSide ? `${who(l)} is out.` : `${who(l)} drops to the losers side of the bracket.`,
    );
  }
  for (const name of [w, l]) {
    const known = context(name);
    if (known) lines.push(`${who(name)} ${esc(known)}.`);
  }
  const where = [set.pool, set.round].filter(Boolean).map(esc).join(', ');
  return `<li class="live-match"><p><span class="muted small">${where}</span><br /><strong>${who(w)} ${ws}-${ls} ${who(l)}</strong></p><p>${lines.join(' ')}</p></li>`;
}

/**
 * What the site knows about a player, for match write-ups: their finishes at the earlier
 * stages of the same series (series.json, e.g. the league stages before its finale) and
 * their power ranking. "was 3rd at Stage 4 this season, and is #12 in our power rankings".
 * @param {{ live: string[] }} post
 * @param {Array} brackets  every loaded bracket
 * @param {Array<{ brackets: string[] }>} series
 * @param {(name: string) => number | null} rankOf
 */
export function liveContext(post, brackets, series, rankOf = () => null) {
  const lower = (n) => String(n ?? '').toLowerCase();
  const stages = series
    .filter((s) => s.brackets.some((id) => post.live.includes(id)))
    .flatMap((s) => s.brackets.filter((id) => !post.live.includes(id)))
    .map((id) => brackets.find((b) => b.id === id))
    .filter(Boolean);
  return (name) => {
    const k = lower(name);
    const finishes = stages
      .map((b) => ({
        stage: shortName(b.event),
        place: Number(b.placements?.find((p) => lower(p.player) === k)?.place),
      }))
      .filter((f) => f.place > 0)
      .sort((a, b) => a.place - b.place)
      .slice(0, 2);
    const parts = [];
    if (finishes.length) {
      const said = finishes.map((f) =>
        f.place === 1 ? `won ${f.stage}` : `was ${ordinal(f.place)} at ${f.stage}`,
      );
      parts.push(`${said.join(' and ')} this season`);
    }
    const rank = rankOf(name);
    if (rank) parts.push(`is #${rank} in our power rankings`);
    return parts.length ? parts.join(', and ') : null;
  };
}

/**
 * @param {{ live: string[] }} post
 * @param {Array} brackets  every loaded bracket
 * @param {Array<{ name: string, slug: string, aliases?: string[] }>} players
 * @param {Date} now  build time, shown as "last updated"
 * @param {(name: string) => string | null} context  what the site knows about a player
 */
export function liveBlogHtml(post, brackets, players = [], now = new Date(), context = () => null) {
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

  const onStream = (b) =>
    b.streamed?.length
      ? `<h4>On stream</h4><ol class="live-matches">${b.streamed.map((m) => writeUp(m, who, context)).join('')}</ol>`
      : '';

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
  ${onStream(b)}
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
  ${onStream(b)}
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
