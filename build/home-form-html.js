/**
 * Home page "Form guide": one card per game with the power rankings' top 3 and the tier
 * list's S tier, linking to both full pages. Rendered at build time.
 */
import { escapeHtml as esc } from './blog.js';

/**
 * @param {Array<{ game: object, pr: object }>} power   POWER_RANKINGS
 * @param {Array<{ game: object, list: object }>} tiers TIER_LISTS
 * @param {(id: string) => ({ name: string, path: string|null }|null)} player
 */
export function homeFormHtml(power, tiers, player) {
  const cards = power
    .map(({ game, pr }) => {
      const tier = tiers.find((t) => t.game.id === game.id)?.list;
      const top = pr.rows.slice(0, 3);
      if (!top.length && !tier?.rows.length) return '';
      const names = top
        .map((r) => {
          const p = player(r.playerId);
          const name = esc(p?.name ?? r.name);
          return `<li><span class="form-rank">${r.rank}</span>${p?.path ? `<a class="text-link" href="${esc(p.path)}">${name}</a>` : name}</li>`;
        })
        .join('');
      const s = (tier?.rows ?? []).filter((r) => r.tier === 'S').map((r) => r.name);
      const sLine = s.length ? s.join(', ') : (tier?.rows[0]?.name ?? '');
      return `<article class="card form-card" data-game="${esc(game.id)}">
  <p class="form-game"><span class="game-tag" data-game-tag="${esc(game.id)}">${esc(game.short)}</span> ${esc(game.name)}</p>
  ${top.length ? `<h3 class="form-title">In form</h3><ol class="form-list">${names}</ol><a class="section-link" href="/power-rankings/${esc(game.id)}/">Power rankings <span aria-hidden="true">→</span></a>` : ''}
  ${sLine ? `<h3 class="form-title">Winning characters</h3><p class="form-tier"><span class="tier-badge" data-tier="S">S</span> ${esc(sLine)}</p><a class="section-link" href="/tier-list/${esc(game.id)}/">Tier list <span aria-hidden="true">→</span></a>` : ''}
</article>`;
    })
    .join('');
  return cards ? `<div class="form-grid-home">${cards}</div>` : '';
}
