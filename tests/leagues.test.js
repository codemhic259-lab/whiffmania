import { describe, expect, it } from 'vitest';
import leagues from '../src/data/leagues.json';
import games from '../src/data/games.json';
import { leagueHtml } from '../build/league-html.js';
import { buildSearchIndex } from '../build/search-index.js';
import { search } from '../src/lib/search.js';
import { buildPlayerIndex, leagueFact } from '../src/lib/players.js';
import { loadBuildData } from '../build/data.js';
import { PLAYERS } from '../build/pages.js';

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

describe('league rosters in the player index', () => {
  const league = {
    id: 'l',
    game: 'g',
    name: 'Test League',
    worldChampionship: { guide: '/events/x/' },
    regions: [
      {
        region: 'West',
        status: 'champion',
        team: 'ACES',
        players: ['Alpha', 'Bravo'],
        result: 'Won the final.',
        source: { name: 'Recap', url: 'https://example.com/recap' },
      },
      {
        region: 'East',
        status: 'in-progress',
        team: null,
        players: ['Charlie'],
        result: 'Ongoing.',
      },
    ],
  };
  const index = buildPlayerIndex({ leagues: [league] });

  it('gives every qualified roster player a profile with the league result', () => {
    const alpha = index.find('alpha');
    expect(alpha.notable).toBe(true);
    expect(alpha.games).toEqual(['g']);
    expect(alpha.leagues).toEqual([
      expect.objectContaining({
        league: 'Test League',
        region: 'West',
        team: 'ACES',
        teammates: ['Bravo'],
        guide: '/events/x/',
      }),
    ]);
    expect(leagueFact(alpha.leagues[0])).toBe('Test League West champion with ACES');
  });

  it('skips regions that have not finished', () => {
    expect(index.find('Charlie')).toBeNull();
  });

  it('adds the league to an existing player instead of a duplicate', () => {
    const both = buildPlayerIndex({
      leagues: [league],
      brackets: [
        { id: 'b', game: 'g', event: 'Cup', placements: [{ place: '2', player: 'ALPHA' }] },
      ],
    });
    expect(both.list.filter((p) => p.key === 'alpha')).toHaveLength(1);
    expect(both.find('Alpha').placements).toHaveLength(1);
    expect(both.find('Alpha').leagues).toHaveLength(1);
  });

  it('builds profile pages for the real SFL regional champions', () => {
    const real = buildPlayerIndex(loadBuildData());
    for (const r of leagues[0].regions.filter((x) => x.status === 'champion')) {
      for (const name of r.players) {
        const p = real.find(name);
        expect(p?.notable, name).toBe(true);
        expect(
          p.leagues.map((l) => l.team),
          name,
        ).toContain(r.team);
        expect(
          PLAYERS.some((x) => x.slug === p.slug),
          name,
        ).toBe(true);
      }
    }
  });
});
