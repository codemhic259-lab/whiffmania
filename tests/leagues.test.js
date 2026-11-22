import { describe, expect, it } from 'vitest';
import leagues from '../src/data/leagues.json';
import games from '../src/data/games.json';
import { leagueHtml } from '../build/league-html.js';
import { buildSearchIndex } from '../build/search-index.js';
import { search } from '../src/lib/search.js';

describe('team leagues data', () => {
  it('belongs to real games and sources every region', () => {
    const gameIds = games.map((g) => g.id);
    for (const l of leagues) {
      expect(gameIds).toContain(l.game);
      expect(l.regions.length).toBeGreaterThan(0);
      for (const r of l.regions) {
        expect(['champion', 'in-progress'], `${l.id} ${r.region}`).toContain(r.status);
        expect(r.source.url.startsWith('https://'), r.region).toBe(true);
        expect(r.result, r.region).toBeTruthy();
        if (r.status === 'champion') expect(r.team, r.region).toBeTruthy();
      }
    }
  });
});

describe('league section', () => {
  const players = [{ name: 'AngryBird', slug: 'angrybird' }];
  const html = leagueHtml('street-fighter-6', leagues, players);

  it('shows each region with its team, status and source', () => {
    expect(html).toContain('id="league-title">Street Fighter League 2026<');
    expect(html.match(/class="card league-card"/g)).toHaveLength(3);
    expect(html).toContain('>2GAME<');
    expect(html).toContain('>RED DUNES<');
    expect(html).toContain('To be decided');
    expect(html).toContain('href="https://www.streetfighterleague.com/');
    expect(html).toContain('href="/events/capcom-cup-13/"');
  });

  it('links players who have a profile', () => {
    expect(html).toContain('<a class="text-link" href="/players/angrybird/">AngryBird</a>');
  });

  it('renders nothing for games without a league and escapes values', () => {
    expect(leagueHtml('tekken-8', leagues)).toBe('');
    const evil = [
      {
        game: 'x',
        name: '<b>L</b>',
        intro: 'i',
        regions: [{ region: 'R', status: 'champion', team: '<script>', result: 'r' }],
      },
    ];
    const out = leagueHtml('x', evil);
    expect(out).not.toContain('<script>');
    expect(out).not.toContain('<b>');
  });

  it('makes the SF6 hub findable by league and team names', () => {
    const index = buildSearchIndex();
    expect(search(index, 'street fighter league').map((e) => e.u)).toContain(
      '/games/street-fighter-6/',
    );
    expect(search(index, 'red dunes').map((e) => e.u)).toContain('/games/street-fighter-6/');
  });
});
