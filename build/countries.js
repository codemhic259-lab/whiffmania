/**
 * Country pages (/countries/<country>/): the tracked players from one country, per game,
 * ranked by current form (power rankings), then career titles, then career top-8s, all from
 * start.gg. A country gets a page only with MIN_PLAYERS tracked players, so no thin pages.
 */
import { escapeHtml as esc } from './blog.js';
import { countryName } from '../src/sections/player-link.js';

export const MIN_PLAYERS = 3;

export const countrySlug = (code) =>
  countryName(code)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/**
 * @param {Array} players       notable players (PLAYERS)
 * @param {Array} games
 * @param {Array<{ game: object, pr: object }>} power  POWER_RANKINGS
 * @returns {Array<{ code, name, slug, path, players, games: Array<{ game, rows }> }>}
 */
export function countryGroups(players, games, power = []) {
  const byCode = new Map();
  for (const p of players) {
    const code = String(p.country ?? '').toUpperCase();
    if (!/^[A-Z]{2}$/.test(code)) continue;
    const list = byCode.get(code) ?? [];
    list.push(p);
    byCode.set(code, list);
  }
  const prRank = new Map();
  for (const { game, pr } of power) {
    for (const r of pr.rows) prRank.set(`${game.id}|${r.playerId}`, r.rank);
  }
  return [...byCode]
    .filter(([, list]) => list.length >= MIN_PLAYERS)
    .map(([code, list]) => {
      const perGame = games
        .map((game) => {
          const rows = list
            .filter((p) => p.games.includes(game.id))
            .map((p) => {
              const id = p.career?.startggPlayerId;
              // The current version only (Tekken 8, not Tekken 7).
              const current = game.startggTitles?.[0]?.short;
              const title = p.career?.byTitle?.find((t) => t.short === current);
              return {
                player: p,
                power: id ? (prRank.get(`${game.id}|${id}`) ?? null) : null,
                titles: title?.titles ?? 0,
                top8: title?.top8 ?? 0,
              };
            })
            .sort(
              (a, b) =>
                (a.power ?? Infinity) - (b.power ?? Infinity) ||
                b.titles - a.titles ||
                b.top8 - a.top8 ||
                a.player.name.localeCompare(b.player.name),
            );
          return { game, rows };
        })
        .filter((g) => g.rows.length);
      const slug = countrySlug(code);
      return {
        code,
        name: countryName(code),
        slug,
        path: `/countries/${slug}/`,
        players: list.length,
        games: perGame,
      };
    })
    .sort((a, b) => b.players - a.players || a.name.localeCompare(b.name));
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** One-sentence summary (lede and meta description). */
export function countrySummary(c) {
  const top = c.games
    .map((g) => ({ g, r: g.rows[0] }))
    .filter((x) => x.r)
    .slice(0, 2)
    .map((x) => `${x.r.player.name} in ${x.g.game.name}`);
  return `${plural(c.players, 'player')} from ${c.name} we track across ${plural(c.games.length, 'game')}${top.length ? `, led by ${top.join(' and ')}` : ''}. Ranked by current form, titles and top-8 finishes from start.gg.`;
}

const flagImg = (code, name) =>
  `<img class="flag-img" src="/flags/${esc(code.toLowerCase())}.svg" alt="" width="20" height="15" loading="lazy" decoding="async"> ${esc(name)}`;

export function countryBodyHtml(c) {
  const sections = c.games
    .map(({ game, rows }, i) => {
      const trs = rows
        .map(
          (r, n) => `<tr class="result-row">
<td class="result-place" data-label="Rank">${n + 1}</td>
<td data-label="Player"><strong><a class="text-link" href="/players/${esc(r.player.slug)}/">${esc(r.player.name)}</a></strong>${r.player.team ? `<span class="muted small"> ${esc(r.player.team)}</span>` : ''}</td>
<td data-label="Power ranking">${r.power ? `<a class="text-link" href="/power-rankings/${esc(game.id)}/">#${r.power}</a>` : '—'}</td>
<td data-label="Titles">${r.titles}</td>
<td data-label="Top 8s">${r.top8}</td>
</tr>`,
        )
        .join('');
      return `<section class="section${i % 2 ? ' section-alt' : ''}" aria-labelledby="c-${esc(game.id)}">
  <div class="container">
    <header class="section-head"><h2 id="c-${esc(game.id)}">${esc(game.name)}</h2><a class="section-link" href="/games/${esc(game.id)}/">${esc(game.short)} hub <span aria-hidden="true">→</span></a></header>
    <div class="card table-card"><table class="results-table country-table">
      <caption class="visually-hidden">${esc(c.name)} players in ${esc(game.name)}</caption>
      <thead><tr><th scope="col">#</th><th scope="col">Player</th><th scope="col">Power ranking</th><th scope="col">Titles</th><th scope="col">Top 8s</th></tr></thead>
      <tbody>${trs}</tbody>
    </table></div>
  </div>
</section>`;
    })
    .join('');
  return `${sections}
<section class="section" aria-labelledby="c-method">
  <div class="container container-narrow">
    <header class="section-head"><h2 id="c-method">How players are ranked</h2></header>
    <div class="prose"><p>Players we track whose country is listed on their profile, ranked first by our <a class="text-link" href="/power-rankings/">power rankings</a> (offline form in the last 90 days), then by career titles and top-8 finishes in that game on <a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a>. Players we don't yet track, or whose country isn't known, aren't listed. <a class="text-link" href="/countries/">All countries</a> · <a class="text-link" href="/about/#corrections">Report a correction</a>.</p></div>
  </div>
</section>`;
}

export function countryIndexHtml(groups) {
  if (!groups.length)
    return '<p class="empty-state">No countries with enough tracked players yet.</p>';
  return `<ul class="guide-list">${groups
    .map(
      (c) =>
        `<li class="card guide-card"><a class="guide-link" href="${esc(c.path)}"><span class="guide-game">${flagImg(c.code, c.code)}</span><span class="guide-title">${esc(c.name)}</span><span class="muted small">${plural(c.players, 'player')} · ${c.games.map((g) => esc(g.game.short)).join(', ')}</span></a></li>`,
    )
    .join('')}</ul>`;
}

export { flagImg };
