/**
 * HTML for the tournament tier list pages (/tier-list/<game>/) and the index
 * (/tier-list/). Data comes from build/tier-list.js.
 */
import { escapeHtml as esc } from './blog.js';
import { promoHtml } from './promo.js';
import { readFileSync } from 'node:fs';
import { affiliateLink, MONETIZATION } from './monetization.js';
import { TIERS } from './tier-list.js';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const fmtDate = (iso) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
const pct = (share) => `${(share * 100).toFixed(1)}%`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "A, B and C". */
const andList = (names) =>
  names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : (names[0] ?? '');

/** One-sentence summary, used for the lede and the meta description. */
export function tierSummary(list, game) {
  const top = list.rows[0];
  if (!top) return `Not enough recent major results to rank ${game.name} characters yet.`;
  const s = list.rows.filter((r) => r.tier === 'S').map((r) => r.name);
  const lead =
    s.length > 1
      ? `${andList(s)} lead our ${game.name} tier list`
      : `${top.name} leads our ${game.name} tier list with ${plural(top.top8, 'top-8 finish', 'top-8 finishes')}`;
  return `${lead}, from ${plural(list.total, 'top-8 finish', 'top-8 finishes')} at offline events with ${list.minEntrants}+ entrants since ${fmtDate(list.since)}.`;
}

const characterLink = (name, characterPath) => {
  const path = characterPath(name);
  return path ? `<a class="text-link" href="${esc(path)}">${esc(name)}</a>` : esc(name);
};

const playerLink = (p, playerPath) => {
  const path = playerPath(p.playerId);
  return path ? `<a class="text-link" href="${esc(path)}">${esc(p.name)}</a>` : esc(p.name);
};

function tierRows(list, characterPath) {
  return `<div class="tier-board">${TIERS.map(([tier]) => {
    const rows = list.rows.filter((r) => r.tier === tier);
    if (!rows.length) return '';
    const chips = rows
      .map(
        (r) =>
          `<li class="tier-chip">${characterLink(r.name, characterPath)}<span class="tier-chip-count" title="Top-8 finishes">${r.top8}</span></li>`,
      )
      .join('');
    return `<div class="tier-row" data-tier="${tier}"><p class="tier-label" aria-label="${tier} tier">${tier}</p><ul class="tier-chips">${chips}</ul></div>`;
  }).join('')}</div>`;
}

const guideLink = (name, guidePath) => {
  const path = guidePath?.(name);
  return path
    ? ` <a class="tier-guide" href="${esc(path)}" aria-label="${esc(name)} guide">Guide</a>`
    : '';
};

function detailTable(list, characterPath, playerPath, guidePath) {
  const rows = list.rows
    .map((r, i) => {
      const who = r.players
        .slice(0, 4)
        .map((p) => `${playerLink(p, playerPath)}<span class="muted"> (${p.top8})</span>`)
        .join(', ');
      const more =
        r.players.length > 4 ? `<span class="muted"> +${r.players.length - 4} more</span>` : '';
      const solo =
        r.players.length === 1
          ? ' <span class="tier-note" title="Every top-8 finish comes from one player">1 player</span>'
          : '';
      return `<tr class="result-row">
<td data-label="Rank">${i + 1}</td>
<td data-label="Character"><strong>${characterLink(r.name, characterPath)}</strong>${guideLink(r.name, guidePath)}${solo}</td>
<td data-label="Tier"><span class="tier-badge" data-tier="${r.tier}">${r.tier}</span></td>
<td data-label="Top 8s">${r.top8} <span class="muted small">(${pct(r.share)})</span></td>
<td data-label="Wins">${r.wins}</td>
<td data-label="Players">${who}${more}</td>
</tr>`;
    })
    .join('');
  return `<div class="card table-card">
<table class="results-table tier-table">
<caption class="visually-hidden">Characters ranked by top-8 finishes at major offline events</caption>
<thead><tr><th scope="col">#</th><th scope="col">Character</th><th scope="col">Tier</th><th scope="col">Top 8s</th><th scope="col">Wins</th><th scope="col">Players (top 8s)</th></tr></thead>
<tbody>${rows}</tbody>
</table>
</div>`;
}

/** FAQ entries (visible on the page and as FAQPage structured data). */
export function tierFaq(list, game) {
  const top = list.rows[0];
  const s = list.rows.filter((r) => r.tier === 'S');
  if (!top) return [];
  return [
    {
      id: 'faq-tier-best',
      question: `Who is the best character in ${game.name} right now?`,
      answer: `By tournament results, ${s.length ? andList(s.map((r) => r.name)) : top.name} ${s.length > 1 ? 'are' : 'is'} on top: ${top.name} has the most top-8 finishes (${top.top8}, ${pct(top.share)} of all counted) and ${plural(top.wins, 'win')} at offline events with ${list.minEntrants}+ entrants since ${fmtDate(list.since)}. Results also reflect who plays a character, so check how many different players are behind each one.`,
    },
    {
      id: 'faq-tier-method',
      question: 'How is this tier list made?',
      answer: `We count every top-8 finish by the players we track at offline ${game.name} events with ${list.minEntrants} or more entrants in the last 12 months, using start.gg results. Each finish goes to the character that player used most that year in start.gg's character data. Tiers are each character's share of all counted top-8 finishes: S is ${TIERS[0][1] * 100}% or more, A ${TIERS[1][1] * 100}%, B ${TIERS[2][1] * 100}%, and C the rest.`,
    },
    {
      id: 'faq-tier-updates',
      question: 'How often is it updated?',
      answer:
        'Every time the site rebuilds with new start.gg results, so new majors appear within a day or two of finishing.',
    },
  ];
}

const faqHtml = (items) =>
  `<div class="faq-list">${items
    .map(
      (f, i) =>
        `<details class="faq-item" id="${esc(f.id)}"${i === 0 ? ' open' : ''}><summary><h3 class="faq-q">${esc(f.question)}</h3></summary><div class="faq-a"><p>${esc(f.answer)}</p></div></details>`,
    )
    .join('')}</div>`;

export const NEW_FIGHTER_DAYS = 90;

/**
 * src/data/tier-guides.json: { games: { <gameId>: { links: [{ text, path }],
 * characters: { <name>: path }, guides: { <name>: path } } } }. 'guides' adds a "Guide" link
 * next to the character in the ranked table.
 */
export function loadTierGuides(file = new URL('../src/data/tier-guides.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).games ?? {};
  } catch {
    return {};
  }
}

/** Controller picks shown under every tier list (src/data/gear-picks.json). */
export function loadGearPicks(file = new URL('../src/data/gear-picks.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return [];
  }
}

/**
 * "Playing on a stick or leverless?" line: Amazon picks (tagged, marked sponsored) with the
 * Associates disclosure, plus links to our gear guides. Hidden without an Amazon tag.
 */
export function gearPicksHtml(picks = [], m = MONETIZATION) {
  if (!picks.length || !m.amazonTag) return '';
  const items = picks.map((p) => {
    const { href } = affiliateLink(p.href, m);
    return `<a class="text-link" href="${esc(href)}" rel="sponsored nofollow noopener">${esc(p.name)}</a> (${esc(p.kind)}; ${esc(p.platforms)})`;
  });
  const list =
    items.length > 1 ? `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}` : items[0];
  return `<p class="source-line">Playing on a stick or leverless? Popular picks: ${list}. Our <a class="text-link" href="/blog/best-arcade-sticks-tekken-8-street-fighter-6/">arcade stick</a> and <a class="text-link" href="/blog/best-leverless-controllers-tekken-8-street-fighter-6/">leverless</a> guides compare them.</p>
    <p class="muted small">As an Amazon Associate, Whiffmania earns from qualifying purchases.</p>`;
}

/** "More on <game>:" line under the tiers: power rankings and hand-picked guides. */
export function guideLinksHtml(game, links = []) {
  if (!links.length) return '';
  const items = links
    .map((l) => `<a class="text-link" href="${esc(l.path)}">${esc(l.text)}</a>`)
    .join(' · ');
  return `<p class="source-line">More on ${esc(game.name)}: ${items}</p>`;
}

/** src/data/new-fighters.json: { games: { <gameId>: [{ name, from?, released, path? }] } }. */
export function loadNewFighters(file = new URL('../src/data/new-fighters.json', import.meta.url)) {
  try {
    return JSON.parse(readFileSync(file, 'utf8')).games ?? {};
  } catch {
    return {};
  }
}

/**
 * "Not ranked yet" line for fighters released in the last NEW_FIGHTER_DAYS with no credited
 * top-8 finishes: a results tier list can't place them, so say so instead of leaving them out.
 * Never shown before the release date.
 */
export function newFightersHtml(fighters = [], list, now = Date.now()) {
  const ranked = new Set(list.rows.map((r) => r.name.toLowerCase()));
  const shown = fighters.filter((f) => {
    const t = new Date(`${f.released}T00:00:00Z`).getTime();
    return t <= now && now - t < NEW_FIGHTER_DAYS * 86_400_000 && !ranked.has(f.name.toLowerCase());
  });
  if (!shown.length) return '';
  const items = shown.map((f) => {
    const name = f.path
      ? `<a class="text-link" href="${esc(f.path)}">${esc(f.name)}</a>`
      : esc(f.name);
    return `${name}${f.from ? ` (from ${esc(f.from)})` : ''}, released ${fmtDate(f.released)}`;
  });
  return `<p class="source-line">Not ranked yet: ${items.join('; ')}. New fighters appear here once they have top-8 finishes at qualifying events.</p>`;
}

/**
 * Body of /tier-list/<game>/.
 * @param {{ characterPath: (name: string) => string|null, playerPath: (startggId: string) => string|null, others: Array<{ game: object }> }} links
 */
export function tierListBodyHtml(
  list,
  game,
  {
    characterPath,
    playerPath,
    guidePath = () => null,
    others = [],
    newFighters = [],
    guides = [],
    gear = [],
    promo = null,
    now = Date.now(),
  },
) {
  if (!list.rows.length) {
    return `<section class="section"><div class="container"><p class="empty-state">Not enough recent major results to rank ${esc(game.name)} characters yet.</p></div></section>`;
  }
  const otherLinks = others
    .map(
      (o) =>
        `<li><a class="text-link" href="/tier-list/${esc(o.game.id)}/">${esc(o.game.name)} tier list</a></li>`,
    )
    .join('');
  return `<section class="section section-tight" aria-labelledby="tier-board-title">
  <div class="container">
    <header class="section-head"><h2 id="tier-board-title">Tiers</h2></header>
    ${tierRows(list, characterPath)}
    ${newFightersHtml(newFighters, list, now)}
    ${guideLinksHtml(game, guides)}
    ${gearPicksHtml(gear)}
    ${promoHtml(promo, { now })}
    <p class="muted small">Number = top-8 finishes. ${plural(list.total, 'finish', 'finishes')} from ${plural(list.players, 'player')} across ${plural(list.events, 'event')}, ${fmtDate(list.since)} to ${fmtDate(list.until)}.</p>
  </div>
</section>
<section class="section section-alt" aria-labelledby="tier-table-title">
  <div class="container">
    <header class="section-head"><h2 id="tier-table-title">Every character, ranked</h2></header>
    ${detailTable(list, characterPath, playerPath, guidePath)}
  </div>
</section>
<section class="section" aria-labelledby="tier-method-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="tier-method-title">How this tier list works</h2></header>
    <div class="prose">
      <p>This is a <strong>results</strong> tier list: it shows which characters are winning, not a personal opinion of which are strongest.</p>
      <ul>
        <li><strong>What counts:</strong> top-8 finishes at <strong>offline</strong> ${esc(game.name)} events with <strong>${list.minEntrants}+ entrants</strong> since ${fmtDate(list.since)}, by the players we track (pros and regular top-8 finishers).</li>
        <li><strong>Which character:</strong> each finish goes to the character the player used most that year, from start.gg's character data. Players who switch characters mid-event, or whose events don't report characters, can be credited to their usual main.</li>
        <li><strong>Tiers:</strong> share of all counted top-8 finishes. S ${TIERS[0][1] * 100}%+, A ${TIERS[1][1] * 100}%+, B ${TIERS[2][1] * 100}%+, C the rest.</li>
        <li><strong>Read the players column:</strong> a character marked <em>1 player</em> ranks on one player's results. Many different players finishing well with a character is the stronger signal.</li>
        <li><strong>Not included:</strong> online events, smaller locals, and players we don't yet track${list.uncredited ? ` (plus ${plural(list.uncredited, 'finish', 'finishes')} with no character data)` : ''}.</li>
      </ul>
      <p class="source-line">Source: <a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a> tournament results. Spotted a mistake? <a class="text-link" href="/about/#corrections">Let us know</a>.</p>
    </div>
  </div>
</section>
<section class="section section-alt" aria-labelledby="tier-faq-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="tier-faq-title">FAQ</h2></header>
    ${faqHtml(tierFaq(list, game))}
  </div>
</section>
${
  otherLinks
    ? `<section class="section" aria-labelledby="tier-more-title"><div class="container"><header class="section-head"><h2 id="tier-more-title">Other tier lists</h2><a class="section-link" href="/characters/">Character pick rates <span aria-hidden="true">→</span></a></header><ul class="h2h-links">${otherLinks}</ul></div></section>`
    : ''
}`;
}

/** Cards for /tier-list/: each game's S tier and a link. */
export function tierIndexHtml(entries) {
  const cards = entries
    .map(({ game, list }) => {
      const s = list.rows.filter((r) => r.tier === 'S').map((r) => r.name);
      const lead = s.length ? s.join(', ') : (list.rows[0]?.name ?? '—');
      return `<li class="card guide-card" data-game="${esc(game.id)}"><a class="guide-link" href="/tier-list/${esc(game.id)}/"><span class="guide-game">${esc(game.short)}</span><span class="guide-title">${esc(game.name)} tier list</span><span class="muted small">S tier: ${esc(lead)} · ${plural(list.total, 'top-8 finish', 'top-8 finishes')}</span></a></li>`;
    })
    .join('');
  return `<ul class="guide-list">${cards}</ul>`;
}
