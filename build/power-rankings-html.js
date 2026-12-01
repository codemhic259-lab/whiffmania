/**
 * HTML for the power rankings (/power-rankings/<game>/) and their index. Data comes from
 * build/power-rankings.js.
 */
import { escapeHtml as esc } from './blog.js';
import {
  MAX_WEIGHT,
  MIN_ENTRANTS,
  PLACE_POINTS,
  PREMIER_WEIGHT,
  SHOWN,
  WINDOW_DAYS,
} from './power-rankings.js';

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const fmtDate = (iso) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  return `${n}${s[(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10] ?? 'th'}`;
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** "won Evo France 2026" / "2nd at Evo France 2026". */
const bestText = (b) => (b.place === 1 ? `won ${b.name}` : `${ordinal(b.place)} at ${b.name}`);

/** One-sentence summary, used for the lede and the meta description. */
export function powerSummary(pr, game, nameOf = (r) => r.name) {
  const top = pr.rows[0];
  if (!top) return `Not enough recent offline results to rank ${game.name} players yet.`;
  const why = top.best.place === 1 ? ` after winning ${top.best.name}` : '';
  return `${nameOf(top)} tops our ${game.name} power rankings${why}, ranked from offline results in the last ${WINDOW_DAYS} days. Updated daily.`;
}

const movement = (r) => {
  if (r.previous === null) return '<span class="pr-move is-new" title="New this week">New</span>';
  const d = r.previous - r.rank;
  if (!d) return '<span class="pr-move" title="No change this week">–</span>';
  return d > 0
    ? `<span class="pr-move is-up" title="Up ${d} this week"><span aria-hidden="true">▲</span>${d}<span class="visually-hidden"> up</span></span>`
    : `<span class="pr-move is-down" title="Down ${-d} this week"><span aria-hidden="true">▼</span>${-d}<span class="visually-hidden"> down</span></span>`;
};

const link = (href, label) =>
  href
    ? `<a class="text-link" href="${esc(href)}"${href.startsWith('http') ? ' rel="noopener"' : ''}>${esc(label)}</a>`
    : esc(label);

/**
 * @param {{ player: (id: string) => ({ name: string, path: string|null, team: string|null }|null),
 *   characterPath: (name: string) => string|null, others?: Array<{ game: object }> }} links
 */
export function powerBodyHtml(pr, game, { player, characterPath, others = [] }) {
  if (!pr.rows.length) {
    return `<section class="section"><div class="container"><p class="empty-state">Not enough recent offline results to rank ${esc(game.name)} players yet.</p></div></section>`;
  }
  const rows = pr.rows
    .slice(0, SHOWN)
    .map((r) => {
      const p = player(r.playerId);
      const name = p?.name ?? r.name;
      const team = p?.team ? `<span class="muted small"> ${esc(p.team)}</span>` : '';
      return `<tr class="result-row${r.rank <= 3 ? ' is-title' : ''}">
<td class="result-place" data-label="Rank">${r.rank}</td>
<td data-label="Move">${movement(r)}</td>
<td data-label="Player"><strong>${link(p?.path, name)}</strong>${team}</td>
<td data-label="Main">${r.main ? link(characterPath(r.main), r.main) : '—'}</td>
<td data-label="Points">${r.points}</td>
<td data-label="Events">${r.events}</td>
<td data-label="Best result">${ordinal(r.best.place)} · ${link(r.best.url, r.best.name)}</td>
</tr>`;
    })
    .join('');
  const pts = PLACE_POINTS.map(([p, n], i) => {
    const from = i ? PLACE_POINTS[i - 1][0] + 1 : 1;
    return `${from === p ? ordinal(p) : `${ordinal(from)}–${ordinal(p)}`} ${n}`;
  }).join(', ');
  const otherLinks = others
    .map(
      (o) =>
        `<li><a class="text-link" href="/power-rankings/${esc(o.game.id)}/">${esc(o.game.name)} power rankings</a></li>`,
    )
    .join('');
  return `<section class="section section-tight" aria-labelledby="pr-table-title">
  <div class="container">
    <header class="section-head"><h2 id="pr-table-title">Top ${Math.min(SHOWN, pr.rows.length)}</h2><a class="section-link" href="/tier-list/${esc(game.id)}/">${esc(game.short)} tier list <span aria-hidden="true">→</span></a></header>
    <div class="card table-card">
      <table class="results-table pr-table">
        <caption class="visually-hidden">${esc(game.name)} power rankings</caption>
        <thead><tr><th scope="col">#</th><th scope="col">Move</th><th scope="col">Player</th><th scope="col">Main</th><th scope="col">Points</th><th scope="col">Events</th><th scope="col">Best result</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
    <p class="muted small">${plural(pr.total, 'ranked player')}. Results from ${fmtDate(pr.since)} to ${fmtDate(pr.until)}; movement compares with 7 days earlier.</p>
  </div>
</section>
<section class="section section-alt" aria-labelledby="pr-method-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="pr-method-title">How the power rankings work</h2></header>
    <div class="prose">
      <p>A form guide built from results, not opinion: who is placing best at offline ${esc(game.name)} events <strong>right now</strong>. The <a class="text-link" href="/rankings/">official circuit standings</a> measure a whole season instead.</p>
      <ul>
        <li><strong>What counts:</strong> every offline finish in the last ${WINDOW_DAYS} days at events with ${MIN_ENTRANTS}+ entrants, by the players we track.</li>
        <li><strong>Placement points:</strong> ${esc(pts)}.</li>
        <li><strong>Event weight:</strong> points are multiplied by √(entrants ÷ 64), up to ×${MAX_WEIGHT}, so a 256-player bracket counts double a 64-player one. Championship events (world championships, Capcom Cup, the World Tour finals, the Esports World Cup) count ×${PREMIER_WEIGHT} whatever their size.</li>
        <li><strong>Sources:</strong> <a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a> results, plus our own hand-checked <a class="text-link" href="/brackets/">brackets</a>, which take priority for the same event.</li>
        <li><strong>Main:</strong> the character the player used most this year in start.gg's character data.</li>
        <li><strong>Not included:</strong> online events and players we don't yet track.</li>
      </ul>
      <p class="source-line">Spotted a mistake? <a class="text-link" href="/about/#corrections">Let us know</a>.</p>
    </div>
  </div>
</section>
<section class="section" aria-labelledby="pr-faq-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="pr-faq-title">FAQ</h2></header>
    ${faqHtml(powerFaq(pr, game, (r) => player(r.playerId)?.name ?? r.name))}
  </div>
</section>${
    otherLinks
      ? `
<section class="section section-alt" aria-labelledby="pr-more-title"><div class="container"><header class="section-head"><h2 id="pr-more-title">Other games</h2><a class="section-link" href="/power-rankings/">All power rankings <span aria-hidden="true">→</span></a></header><ul class="h2h-links">${otherLinks}</ul></div></section>`
      : ''
  }`;
}

/** FAQ entries (visible, and FAQPage structured data). */
export function powerFaq(pr, game, nameOf = (r) => r.name) {
  const top = pr.rows[0];
  if (!top) return [];
  const next = pr.rows
    .slice(1, 3)
    .map((r) => nameOf(r))
    .join(' and ');
  return [
    {
      id: 'faq-pr-best',
      question: `Who is the best ${game.name} player right now?`,
      answer: `On recent offline results, ${nameOf(top)} is number one in our power rankings with ${top.points} points from ${plural(top.events, 'event')}; their best result in that time: ${bestText(top.best)}.${next ? ` ${next} follow.` : ''} The rankings cover the last ${WINDOW_DAYS} days and update daily.`,
    },
    {
      id: 'faq-pr-method',
      question: 'How are the power rankings calculated?',
      answer: `Each offline finish in the last ${WINDOW_DAYS} days at an event with ${MIN_ENTRANTS}+ entrants earns placement points (100 for a win, 75 for 2nd, down to 1 for top 33), multiplied by the square root of entrants divided by 64 (up to ×${MAX_WEIGHT}). Championship events count ×${PREMIER_WEIGHT}. Results come from start.gg and our hand-checked brackets.`,
    },
    {
      id: 'faq-pr-official',
      question: 'How is this different from the official rankings?',
      answer:
        'Official circuit standings add up points over a whole season under each circuit’s own rules. Our power rankings only look at the last few months, across every major offline event, so they show current form.',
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

/** Cards for /power-rankings/: each game's top 3. */
export function powerIndexHtml(entries, nameOf) {
  const cards = entries
    .map(({ game, pr }) => {
      const top = pr.rows
        .slice(0, 3)
        .map((r) => `${r.rank}. ${nameOf(r)}`)
        .join(' · ');
      return `<li class="card guide-card" data-game="${esc(game.id)}"><a class="guide-link" href="/power-rankings/${esc(game.id)}/"><span class="guide-game">${esc(game.short)}</span><span class="guide-title">${esc(game.name)} power rankings</span><span class="muted small">${esc(top || 'Not enough results yet')}</span></a></li>`;
    })
    .join('');
  return `<ul class="guide-list">${cards}</ul>`;
}
