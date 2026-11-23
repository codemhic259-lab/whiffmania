/**
 * Static HTML for head-to-head pages (/head-to-head/<a>-vs-<b>/), filled into
 * head-to-head/_pair/index.html at build time. Every value is escaped. Facts come from
 * start.gg career data (players.careers.json) and the site's own sourced data (rankings,
 * games), and the page says so.
 */
import { escapeHtml as esc } from './blog.js';
import { formatDate } from '../src/lib/format.js';
import { leadText, pairPath, winRate } from '../src/lib/h2h.js';

const n = (v) => Number(v ?? 0).toLocaleString('en-US');
const regionName = (code) => {
  try {
    return code ? new Intl.DisplayNames(['en'], { type: 'region' }).of(code) : null;
  } catch {
    return null;
  }
};
const ordinal = (v) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const x = Number(v);
  return `${x}${s[(x % 100 > 10 && x % 100 < 14) || x % 10 > 3 ? 0 : x % 10] ?? 'th'}`;
};

const gamesOf = (p, games) =>
  (p.games ?? []).map((id) => games.find((g) => g.id === id)).filter(Boolean);

const recordText = (r) => (r ? `${n(r.wins)}–${n(r.losses)} (${winRate(r)}%)` : '—');

function rankingText(p) {
  const r = p.rankings?.[0];
  return r ? `#${r.rank} · ${r.title} · ${n(r.points)} pts` : '—';
}

function bestFinish(p) {
  const h = p.career?.highlights?.[0];
  if (!h) return '—';
  return `${ordinal(h.placement)} at ${h.tournament}${h.date ? ` (${formatDate(h.date, 'UTC')})` : ''}`;
}

/** Date the start.gg data behind the page was last refreshed. */
export const pairUpdated = (pair) =>
  [pair.a.career?.updatedAt, pair.b.career?.updatedAt].filter(Boolean).sort().at(-1) ?? null;

export function sharedGames(pair, games) {
  const b = new Set(pair.b.games ?? []);
  return gamesOf(pair.a, games).filter((g) => b.has(g.id));
}

/** The page's opening answer (also its meta description). */
export function h2hSummary(pair, games) {
  const shared = sharedGames(pair, games);
  return [
    `${leadText(pair)} in their ${pair.sets} sets on start.gg.`,
    shared.length ? `Both compete in ${shared.map((g) => g.name).join(' and ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function h2hFaq(pair, games) {
  const { a, b } = pair;
  const titles = (p) => p.career?.titles ?? 0;
  const shared = sharedGames(pair, games);
  const items = [
    {
      id: 'faq-h2h-lead',
      question: `Who leads the head-to-head between ${a.name} and ${b.name}?`,
      answer: `${leadText(pair)} in sets played on start.gg, across all games, online and offline.`,
    },
    {
      id: 'faq-h2h-sets',
      question: `How many times have ${a.name} and ${b.name} played?`,
      answer: `${a.name} and ${b.name} have played ${pair.sets} sets against each other in start.gg tournaments.`,
    },
    {
      id: 'faq-h2h-titles',
      question: `Who has won more tournaments, ${a.name} or ${b.name}?`,
      answer:
        titles(a) === titles(b)
          ? `They have won the same number of start.gg events: ${titles(a)} each.`
          : `${titles(a) > titles(b) ? a.name : b.name} has more start.gg event wins: ${Math.max(titles(a), titles(b))} to ${Math.min(titles(a), titles(b))}.`,
    },
  ];
  if (shared.length) {
    items.push({
      id: 'faq-h2h-games',
      question: `Which games do ${a.name} and ${b.name} both play?`,
      answer: `Both compete in ${shared.map((g) => g.name).join(' and ')}.`,
    });
  }
  return items;
}

function scoreboard(pair) {
  const side = (p, wins, lead) =>
    `<div class="h2h-side${lead ? ' is-leader' : ''}"><a class="h2h-name" href="/players/${esc(p.slug)}/">${esc(p.name)}</a>${p.team ? `<span class="muted small">${esc(p.team)}</span>` : ''}<span class="h2h-wins" aria-label="${esc(`${p.name}: ${wins} set wins`)}">${wins}</span></div>`;
  return `<div class="card h2h-board">${side(pair.a, pair.aWins, pair.aWins > pair.bWins)}<span class="h2h-vs" aria-hidden="true">vs</span>${side(pair.b, pair.bWins, pair.bWins > pair.aWins)}</div>`;
}

function compareTable(pair, games) {
  const { a, b } = pair;
  const rows = [
    ['Team', (p) => p.team ?? '—'],
    ['Country', (p) => regionName(p.country) ?? '—'],
    [
      'Games',
      (p) =>
        gamesOf(p, games)
          .map((g) => g.short)
          .join(', ') || '—',
    ],
    ['Circuit ranking', rankingText],
    ['Career sets (start.gg)', (p) => recordText(p.career?.record)],
    ['start.gg events', (p) => n(p.career?.events)],
    ['Event wins', (p) => n(p.career?.titles)],
    ['Top-8 finishes', (p) => n(p.career?.top8)],
    ['On start.gg since', (p) => (p.career?.since ? String(p.career.since).slice(0, 4) : '—')],
    ['Latest top-8 finish', bestFinish],
  ];
  const body = rows
    .map(([label, fn]) => [label, fn(a), fn(b)])
    // Skip rows with nothing to compare (e.g. no data for either player).
    .filter(([, x, y]) => x !== '—' || y !== '—')
    .map(
      ([label, x, y]) =>
        `<tr><th scope="row">${esc(label)}</th><td>${esc(x)}</td><td>${esc(y)}</td></tr>`,
    )
    .join('');
  return `<div class="table-scroll"><table class="h2h-compare"><caption class="visually-hidden">${esc(a.name)} and ${esc(b.name)} compared</caption><thead><tr><th scope="col"><span class="visually-hidden">Stat</span></th><th scope="col"><a href="/players/${esc(a.slug)}/">${esc(a.name)}</a></th><th scope="col"><a href="/players/${esc(b.slug)}/">${esc(b.name)}</a></th></tr></thead><tbody>${body}</tbody></table></div>`;
}

function faqHtml(items) {
  return `<div class="faq-list">${items
    .map(
      (f, i) =>
        `<details class="faq-item" id="${esc(f.id)}"${i === 0 ? ' open' : ''}><summary><h3 class="faq-q">${esc(f.question)}</h3></summary><div class="faq-a"><p>${esc(f.answer)}</p></div></details>`,
    )
    .join('')}</div>`;
}

/** Other rivalries of either player that have their own page. */
function moreRivalries(pair, allPairs) {
  const others = allPairs
    .filter(
      (x) =>
        x.slug !== pair.slug &&
        [x.a.slug, x.b.slug].some((s) => s === pair.a.slug || s === pair.b.slug),
    )
    .slice(0, 8);
  if (!others.length) return '';
  return `<ul class="h2h-links">${others
    .map(
      (x) =>
        `<li><a class="h2h-link" href="${esc(pairPath(x.a.slug, x.b.slug))}">${esc(x.a.name)} <span aria-hidden="true">vs</span><span class="visually-hidden">versus</span> ${esc(x.b.name)}</a><span class="muted small">${x.sets} sets</span></li>`,
    )
    .join('')}</ul>`;
}

export function h2hBodyHtml(pair, games, allPairs = []) {
  const updated = pairUpdated(pair);
  const more = moreRivalries(pair, allPairs);
  return `<section class="section section-tight" aria-labelledby="h2h-record-title">
  <div class="container container-narrow">
    <h2 id="h2h-record-title" class="visually-hidden">Head-to-head record</h2>
    ${scoreboard(pair)}
    <p class="muted small h2h-note">Sets won against each other in start.gg tournaments, across all games, online and offline${updated ? `. Updated ${esc(formatDate(updated, 'UTC'))}` : ''}.</p>
  </div>
</section>
<section class="section section-alt" aria-labelledby="h2h-compare-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="h2h-compare-title">Side by side</h2></header>
    ${compareTable(pair, games)}
    <p class="source-line">Career figures count every start.gg event each player has entered, across all games. Circuit rankings come from the official standings on our <a class="text-link" href="/rankings/">rankings page</a>.</p>
  </div>
</section>
<section class="section" aria-labelledby="h2h-faq-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="h2h-faq-title">FAQ</h2></header>
    ${faqHtml(h2hFaq(pair, games))}
    <section class="post-sources-block" aria-labelledby="h2h-sources-title">
      <h2 id="h2h-sources-title">Sources</h2>
      <ul class="post-sources"><li><a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a>: tournament sets and results for both players</li><li><a class="text-link" href="/players/${esc(pair.a.slug)}/">${esc(pair.a.name)}'s profile</a> and <a class="text-link" href="/players/${esc(pair.b.slug)}/">${esc(pair.b.name)}'s profile</a>, with every result linked to its source</li></ul>
      <p class="source-line">Spotted a mistake? <a class="text-link" href="/about/#corrections">Let us know</a> and we'll correct it.</p>
    </section>
  </div>
</section>${
    more
      ? `
<section class="section section-alt" aria-labelledby="h2h-more-title">
  <div class="container">
    <header class="section-head"><h2 id="h2h-more-title">More rivalries</h2></header>
    ${more}
  </div>
</section>`
      : ''
  }`;
}

/** "Head-to-head records" list for /players/: the most-played rivalries. */
export function h2hListHtml(allPairs, limit = 24) {
  if (!allPairs.length) return '';
  return `<section class="section section-alt" aria-labelledby="h2h-list-title">
  <div class="container">
    <header class="section-head"><h2 id="h2h-list-title">Head-to-head records</h2></header>
    <p class="muted">The most-played rivalries between profiled players, from their start.gg sets.</p>
    <ul class="h2h-links">${allPairs
      .slice(0, limit)
      .map(
        (x) =>
          `<li><a class="h2h-link" href="${esc(pairPath(x.a.slug, x.b.slug))}">${esc(x.a.name)} <span aria-hidden="true">vs</span><span class="visually-hidden">versus</span> ${esc(x.b.name)}</a><span class="muted small">${x.sets} sets · ${x.aWins}–${x.bWins}</span></li>`,
      )
      .join('')}</ul>
  </div>
</section>`;
}
