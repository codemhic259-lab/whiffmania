/**
 * Static HTML for character pages (/characters/<game>/<character>/) and the /characters/
 * index, filled into templates at build time. Every value is escaped. The numbers come
 * from profiled players' start.gg character picks (src/lib/characters.js), and the page
 * says so.
 */
import { escapeHtml as esc } from './blog.js';
import { formatShare } from '../src/lib/characters.js';
import { characterPortraitPath } from './thumb-paths.js';

const n = (v) => Number(v ?? 0).toLocaleString('en-US');
const gameOf = (games, id) => games.find((g) => g.id === id);

const listNames = (names) =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** The page's opening answer (also its meta description). */
export function characterSummary(page, games) {
  const game = gameOf(games, page.gameId);
  const { row, stats, rank, name } = page;
  const mains = row.mains.map((p) => p.name);
  return [
    `${name} is played regularly by ${row.players.length} of the ${stats.players} profiled ${game?.name ?? ''} players we track (${formatShare(row.playerShare)}) and makes up ${formatShare(row.share)} of their recorded games on start.gg, the #${rank} pick among them.`,
    mains.length
      ? `${name} is the main of ${listNames(mains.slice(0, 4))}${mains.length > 4 ? ` and ${mains.length - 4} more` : ''}.`
      : '',
  ]
    .filter(Boolean)
    .join(' ');
}

export function characterFaq(page, games) {
  const game = gameOf(games, page.gameId);
  const { row, stats, rank, name, players } = page;
  const top = players.slice(0, 5).map((x) => x.player.name);
  const items = [
    {
      id: 'faq-char-who',
      question: `Which pro players play ${name} in ${game?.name}?`,
      answer: `Among the players we profile, ${listNames(top)} ${top.length === 1 ? 'plays' : 'play'} ${name} regularly, by their start.gg character picks${players.length > 5 ? `, along with ${players.length - 5} more listed on this page` : ''}.`,
    },
    {
      id: 'faq-char-popular',
      question: `How popular is ${name} in ${game?.name} esports?`,
      answer: `${name} is the #${rank} pick, by number of players, among the ${stats.players} profiled ${game?.name} players we track, with ${formatShare(row.share)} of their recorded games and ${row.players.length} players (${formatShare(row.playerShare)}) picking ${name} regularly.`,
    },
  ];
  if (row.mains.length) {
    items.push({
      id: 'faq-char-main',
      question: `Who mains ${name} in ${game?.name}?`,
      answer: `${name} is the most-picked character of ${listNames(row.mains.map((p) => p.name))}, among the players we profile.`,
    });
  }
  return items;
}

function faqHtml(items) {
  return `<div class="faq-list">${items
    .map(
      (f, i) =>
        `<details class="faq-item" id="${esc(f.id)}"${i === 0 ? ' open' : ''}><summary><h3 class="faq-q">${esc(f.question)}</h3></summary><div class="faq-a"><p>${esc(f.answer)}</p></div></details>`,
    )
    .join('')}</div>`;
}

function statCards(page) {
  const { row, stats, rank } = page;
  const card = (label, value, note) =>
    `<div class="card stat-tile"><dt class="stat-label">${esc(label)}</dt><dd class="stat-value">${esc(value)}</dd><dd class="stat-note muted small">${esc(note)}</dd></div>`;
  return `<dl class="stat-tiles">${[
    card('Pick rank', `#${rank}`, `by players, of ${stats.rows.length} picked`),
    card('Share of games', formatShare(row.share), `${n(row.games)} of ${n(stats.games)} games`),
    card(
      'Players',
      `${row.players.length} of ${stats.players}`,
      `${formatShare(row.playerShare)} play them regularly`,
    ),
    card('Mains', String(row.mains.length), 'their most-picked character'),
  ].join('')}</dl>`;
}

function playersTable(page) {
  const rows = page.players
    .map(
      ({ player, games, share, main }) =>
        `<tr><td data-label="Player"><a class="text-link" href="/players/${esc(player.slug)}/">${esc(player.name)}</a>${main ? ' <span class="tag">Main</span>' : ''}</td><td data-label="Team">${esc(player.team ?? '—')}</td><td data-label="Games as ${esc(page.name)}">${n(games)}</td><td data-label="Share of their games">${esc(formatShare(share))}</td></tr>`,
    )
    .join('');
  return `<div class="card table-card"><div class="table-scroll"><table class="results-table is-labelled"><caption class="visually-hidden">Players who play ${esc(page.name)}</caption><thead><tr><th scope="col">Player</th><th scope="col">Team</th><th scope="col">Games as ${esc(page.name)}</th><th scope="col">Share of their games</th></tr></thead><tbody>${rows}</tbody></table></div></div>`;
}

function otherCharacters(page, all) {
  const others = all.filter((x) => x.gameId === page.gameId && x.path !== page.path);
  if (!others.length) return '';
  return `<ul class="h2h-links">${others
    .map(
      (x) =>
        `<li><a class="h2h-link" href="${esc(x.path)}">${esc(x.name)}</a><span class="muted small">${x.row.players.length} players · ${esc(formatShare(x.row.share))}</span></li>`,
    )
    .join('')}</ul>`;
}

/** The character's official render, with its credit (no image when we have no art). */
function portrait(page, art) {
  if (!art) return '';
  return `<figure class="character-portrait" data-game="${esc(page.gameId)}"><img src="${esc(characterPortraitPath(page.gameId, page.slug))}" alt="${esc(`${art.character}, official ${art.kit.name.replace(/ official site$/, '')} art`)}" decoding="async" fetchpriority="high" /><figcaption>Art: <a class="text-link" href="${esc(art.kit.url)}" rel="noopener">${esc(art.kit.name)}</a> ${esc(art.kit.notice)}</figcaption></figure>`;
}

export function characterBodyHtml(page, games, all = [], art = null) {
  const game = gameOf(games, page.gameId);
  const more = otherCharacters(page, all);
  return `<section class="section section-tight" aria-labelledby="char-stats-title">
  <div class="container container-narrow">
    <h2 id="char-stats-title" class="visually-hidden">${esc(page.name)} at a glance</h2>
    <div class="character-top${art ? ' has-portrait' : ''}">
      ${portrait(page, art)}
      ${statCards(page)}
    </div>
  </div>
</section>
<section class="section section-alt" aria-labelledby="char-players-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="char-players-title">Who plays ${esc(page.name)}</h2></header>
    <p class="muted">Profiled ${esc(game?.name ?? '')} players who pick ${esc(page.name)} regularly: their main, or at least a tenth of their recorded games.</p>
    ${playersTable(page)}
    <p class="source-line">Counts come from each player's start.gg character picks: their whole start.gg career where we have it, otherwise their most recent sets. Not every set records characters, so these are a sample. See all characters on the <a class="text-link" href="/games/${esc(page.gameId)}/">${esc(game?.name ?? '')} hub</a>.</p>
  </div>
</section>
<section class="section" aria-labelledby="char-faq-title">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="char-faq-title">FAQ</h2></header>
    ${faqHtml(characterFaq(page, games))}
    <section class="post-sources-block" aria-labelledby="char-sources-title">
      <h2 id="char-sources-title">Sources</h2>
      <ul class="post-sources"><li><a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a>: character picks recorded in tournament sets</li><li>The profiles of the players listed above, with every result linked to its source</li></ul>
      <p class="source-line">Spotted a mistake? <a class="text-link" href="/about/#corrections">Let us know</a> and we'll correct it.</p>
    </section>
  </div>
</section>${
    more
      ? `
<section class="section section-alt" aria-labelledby="char-more-title">
  <div class="container">
    <header class="section-head"><h2 id="char-more-title">More ${esc(game?.short ?? '')} characters</h2></header>
    ${more}
  </div>
</section>`
      : ''
  }`;
}

/** The /characters/ index: every character page, grouped by game. */
/** One character as a card: official art (when we have it), name and headline stats. */
function characterCard(x, art) {
  const mains = x.row.mains.map((p) => p.name);
  const img = art
    ? `<img src="${esc(characterPortraitPath(x.gameId, x.slug))}" alt="" width="240" height="300" loading="lazy" decoding="async" />`
    : `<span class="character-card-blank" aria-hidden="true">${esc(x.name.slice(0, 1))}</span>`;
  return `<li><a class="card character-card" href="${esc(x.path)}" data-game="${esc(x.gameId)}"><span class="character-card-art">${img}</span><span class="character-card-body"><span class="character-card-name">${esc(x.name)}</span><span class="muted small">#${x.rank} pick · ${esc(formatShare(x.row.share))} of games</span><span class="muted small">${x.row.players.length} players${mains.length ? ` · main of ${esc(mains.slice(0, 2).join(', '))}${mains.length > 2 ? ` +${mains.length - 2}` : ''}` : ''}</span></span></a></li>`;
}

/**
 * The /characters/ index: every character page as a card, grouped by game, so the
 * characters are visible without opening each page.
 * @param {(page: object) => object|null} [artFor]  official art for a character page
 */
export function characterListHtml(all, games, artFor = () => null) {
  if (!all.length) return '<p class="empty-state">No character pages yet.</p>';
  return games
    .map((g) => {
      const list = all.filter((x) => x.gameId === g.id);
      if (!list.length) return '';
      return `<section class="section section-tight" aria-labelledby="chars-${esc(g.id)}">
  <div class="container">
    <header class="section-head"><h2 id="chars-${esc(g.id)}">${esc(g.name)}</h2></header>
    <ul class="character-grid">${list.map((x) => characterCard(x, artFor(x))).join('')}</ul>
  </div>
</section>`;
    })
    .join('\n');
}
