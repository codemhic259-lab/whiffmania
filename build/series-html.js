/**
 * Tournament series on game hubs (e.g. the Pakistan Tekken League's stages on the Tekken 8
 * hub), rendered at build time into the <!-- SERIES --> placeholder from
 * src/data/series.json. Every fact (stage, champion, date, entrants, location) comes from
 * the stage brackets themselves (start.gg via startgg-events.json, or hand-checked), and
 * each card links to its bracket. Stages whose bracket isn't loaded are left out.
 */
import { escapeHtml as esc } from './blog.js';

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const fmt = (n) => Number(n).toLocaleString('en-US');

/** "Pakistan Tekken League 2026 – Stage 3" → "Stage 3"; otherwise the event name. */
const stageName = (event, series) =>
  String(event).startsWith(series.name)
    ? String(event)
        .slice(series.name.length)
        .replace(/^[\s–-]+/, '') || event
    : event;

/**
 * @param {string} gameId
 * @param {Array<{ id: string, game: string, name: string, brackets: string[] }>} series
 * @param {Array} brackets  every loaded bracket (generated + hand-checked)
 * @param {Array<{ name: string, slug: string, aliases?: string[] }>} players
 */
export function seriesHtml(gameId, series, brackets, players = []) {
  const profile = (name) => {
    const k = String(name ?? '').toLowerCase();
    return players.find(
      (p) => p.name.toLowerCase() === k || (p.aliases ?? []).some((a) => a.toLowerCase() === k),
    );
  };
  return series
    .filter((s) => s.game === gameId)
    .map((s) => {
      const stages = s.brackets.map((id) => brackets.find((b) => b.id === id)).filter(Boolean);
      if (!stages.length) return '';
      const cities = [
        ...new Set(stages.map((b) => String(b.location ?? '').split(',')[0]).filter(Boolean)),
      ];
      // League stages ("Stage 1") are counted and summed; anything else (a finale's LCQ
      // and top 8) gets its own card but doesn't add to the stage count or entrant total.
      const legs = stages.filter((b) => /^Stage\b/.test(stageName(b.event, s)));
      const counted = legs.length ? legs : stages;
      const extra = stages.length - counted.length;
      const entrants = counted.reduce(
        (n, b) => n + (Number.isInteger(b.entrants) ? b.entrants : 0),
        0,
      );
      const cards = stages
        .map((b) => {
          const p = profile(b.champion);
          const champ = b.champion
            ? p
              ? `<a class="text-link" href="/players/${esc(p.slug)}/">${esc(b.champion)}</a>`
              : esc(b.champion)
            : 'To be decided';
          return `<li class="card league-card" data-status="${b.champion ? 'champion' : 'in-progress'}">
  <p class="league-region"><span>${esc(stageName(b.event, s))}</span><span class="muted small">${esc(b.dateLabel ?? '')}</span></p>
  <h3 class="league-team">${champ}</h3>
  <p class="league-result muted small">${b.inProgress ? 'In progress' : 'Champion'}${Number.isInteger(b.entrants) ? ` · ${fmt(b.entrants)} entrants` : ''}</p>
  <p class="league-source small"><a class="text-link" href="/brackets/#${esc(b.id)}">Top 8 and bracket</a></p>
</li>`;
        })
        .join('');
      const where = cities.length === 1 ? ` in ${esc(cities[0])}` : '';
      return `<section class="section" aria-labelledby="series-${esc(s.id)}-title">
  <div class="container">
    <header class="section-head">
      <h2 id="series-${esc(s.id)}-title">${esc(s.name)}</h2>
      <a class="section-link" href="/brackets/">All brackets <span aria-hidden="true">→</span></a>
    </header>
    <p class="league-intro">${plural(counted.length, 'offline stage')}${where}${entrants ? `, ${fmt(entrants)} entrants in total` : ''}${extra ? ', then the finale' : ''}. Results from <a class="text-link" href="https://www.start.gg/" rel="noopener">start.gg</a>.</p>
    <ul class="league-grid">${cards}</ul>
  </div>
</section>`;
    })
    .join('');
}
