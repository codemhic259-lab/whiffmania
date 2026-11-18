import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildPlayerIndex, notablePlayers, playerKey, slugify } from '../src/lib/players.js';
import { safeUrl } from '../src/lib/safe-url.js';
import { loadBuildData } from '../build/data.js';
import { PAGES } from '../build/pages.js';
import { transformPage } from '../build/html.js';
import { prerenderPage } from '../build/prerender.js';
import { structuredData } from '../build/structured-data.js';
import curated from '../src/data/players.json';

const SITE = 'https://site.example';
const data = loadBuildData();
const index = buildPlayerIndex(data);

describe('player identity', () => {
  it('normalises spellings to one key', () => {
    expect(playerKey('ATIF')).toBe(playerKey('Atif'));
    expect(playerKey('M. Zubair')).toBe(playerKey('M.Zubair'));
    expect(playerKey('Meo-IL')).toBe(playerKey('meo il'));
  });

  it('makes clean slugs', () => {
    expect(slugify('M. Zubair')).toBe('m-zubair');
    expect(slugify('Arslan Ash')).toBe('arslan-ash');
    expect(slugify('御傍 GOBOU')).toBe('gobou');
  });
});

describe('player index', () => {
  const small = buildPlayerIndex({
    games: [{ id: 'g' }],
    rankings: {
      g: {
        title: 'Tour',
        asOf: '2026-01-01',
        standings: [{ rank: 1, player: 'Atif', team: 'Falcons', points: 10 }],
      },
    },
    brackets: [
      {
        id: 'b1',
        game: 'g',
        event: 'Cup',
        sortDate: '2026-02-01',
        placements: [
          { place: '1', player: 'ATIF', team: 'Falcons', characters: ['Bob'] },
          { place: '2', player: 'Once', team: null },
        ],
      },
    ],
    matches: [],
    interviews: [],
    news: [{ title: 'Atif wins the Cup', summary: 'x' }],
    players: [],
  });

  it('merges spellings, keeps the most trusted name and links news', () => {
    const atif = small.find('Falcons | ATIF');
    expect(atif.name).toBe('Atif');
    expect(atif.aliases).toContain('ATIF');
    expect(atif.titles).toHaveLength(1);
    expect(atif.characters).toEqual(['Bob']);
    expect(atif.news).toHaveLength(1);
  });

  it('only marks players with enough content as notable', () => {
    expect(small.find('Atif').notable).toBe(true);
    expect(small.find('Once').notable).toBe(false);
  });

  it('gives every real notable player a unique slug and a page', () => {
    const notable = notablePlayers(index);
    expect(notable.length).toBeGreaterThan(10);
    expect(new Set(notable.map((p) => p.slug)).size).toBe(notable.length);
    const pages = PAGES.filter((p) => p.kind === 'player');
    expect(pages.map((p) => p.player.slug).sort()).toEqual(notable.map((p) => p.slug).sort());
  });
});

describe('curated players.json', () => {
  it('only allows self-hosted photos with credit, license and source', () => {
    for (const c of curated) {
      if (!c.photo) continue;
      expect(c.photo.src, c.name).toMatch(/^\/players\/photos\/[a-z0-9-]+\.(jpe?g|png|webp|avif)$/);
      expect(c.photo.credit, c.name).toBeTruthy();
      expect(c.photo.license, c.name).toBeTruthy();
      expect(safeUrl(c.photo.sourceUrl), c.name).not.toBeNull();
      expect(() => readFileSync(`public${c.photo.src}`), c.name).not.toThrow();
    }
  });
});

describe('player pages', () => {
  const page = PAGES.find((p) => p.kind === 'player' && p.player.slug === 'atif');
  const template = PAGES.find((p) => p.kind === 'player-template');

  it('fills the template with the player and renders their content', async () => {
    const html = transformPage(readFileSync(template.file, 'utf8'), template, SITE);
    const filled = transformPage(html, page, SITE);
    expect(filled).toContain('data-player="atif"');
    expect(filled).toContain('>Atif</h1>');
    expect(filled).toContain(`<link rel="canonical" href="${SITE}/players/atif/" />`);
    expect(filled).toMatch(/href="\/players\/"[^>]*>Players<\/a>/);

    const out = await prerenderPage(filled, page, SITE, data);
    expect(out).toContain('class="player-header"');
    expect(out).toMatch(/class="result-row/);
    expect(out).toContain('"@type":"ProfilePage"');
    expect(out).toContain('"@type":"Person"');
    expect(out).not.toMatch(/\sstyle="/);
  });

  it('describes the player as a Person with titles and a 3-level breadcrumb', () => {
    const ld = structuredData(page, data, SITE);
    const profile = ld['@graph'].find((n) => n['@type'] === 'ProfilePage');
    expect(profile.mainEntity).toMatchObject({ '@type': 'Person', name: 'Atif' });
    const crumbs = ld['@graph'].find((n) => n['@type'] === 'BreadcrumbList');
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(['Home', 'Players', 'Atif']);
  });

  it('links player names to profiles elsewhere on the site', async () => {
    const rankings = PAGES.find((p) => p.id === 'rankings');
    const html = transformPage(readFileSync(rankings.file, 'utf8'), rankings, SITE);
    const out = await prerenderPage(html, rankings, SITE, data);
    expect(out).toContain('href="/players/farzeen/"');
  });
});
