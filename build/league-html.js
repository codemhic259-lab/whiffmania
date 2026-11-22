/**
 * Team leagues on game hubs (e.g. Street Fighter League on the SF6 hub), rendered at
 * build time from src/data/leagues.json into the <!-- LEAGUE --> placeholder. Every
 * value is escaped, and every region card links to its source.
 */
import { escapeHtml as esc, safeHref } from './blog.js';

const STATUS = { champion: 'Qualified', 'in-progress': 'In progress' };

const sourceLink = (s) =>
  s && safeHref(s.url)
    ? `<a class="text-link" href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a>`
    : '';

/** Players with a profile page link to it; everyone else is plain text. */
const playerName = (name, players) => {
  const p = players.find((x) => x.name === name);
  return p ? `<a class="text-link" href="/players/${esc(p.slug)}/">${esc(name)}</a>` : esc(name);
};

function regionCard(r, players) {
  const done = r.status === 'champion';
  return `<li class="card league-card" data-status="${esc(r.status)}">
  <p class="league-region"><span>${esc(r.region)}</span><span class="tag ${done ? 'tag-success' : 'tag-muted'}">${esc(STATUS[r.status] ?? r.status)}</span></p>
  <h3 class="league-team">${done ? esc(r.team) : 'To be decided'}</h3>
  ${r.players?.length ? `<p class="league-players muted small">${r.players.map((n) => playerName(n, players)).join(' · ')}</p>` : ''}
  <p class="league-result">${esc(r.result)}</p>
  <p class="league-source muted small">Source: ${sourceLink(r.source)}</p>
</li>`;
}

/** The league section for one game, or '' when it has none. */
export function leagueHtml(gameId, leagues = [], players = []) {
  const league = leagues.find((l) => l.game === gameId);
  if (!league) return '';
  const wc = league.worldChampionship;
  return `<section class="section section-alt" aria-labelledby="league-title">
  <div class="container">
    <header class="section-head">
      <h2 id="league-title">${esc(league.name)}</h2>
      ${wc?.guide ? `<a class="section-link" href="${esc(wc.guide)}">World Championship guide <span aria-hidden="true">→</span></a>` : ''}
    </header>
    <p class="league-intro">${esc(league.intro)} <span class="muted small">(${sourceLink(wc?.source)})</span></p>
    <ul class="league-grid">${league.regions.map((r) => regionCard(r, players)).join('')}</ul>
    ${league.defendingChampion ? `<p class="league-note muted">${esc(league.defendingChampion.text)} <span class="small">(${sourceLink(league.defendingChampion.source)})</span></p>` : ''}
  </div>
</section>`;
}
