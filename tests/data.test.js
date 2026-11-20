import { describe, expect, it } from 'vitest';
import { safeUrl } from '../src/lib/safe-url.js';
import { existsSync } from 'node:fs';
import news from '../src/data/news.json';
import games from '../src/data/games.json';
import faq from '../src/data/faq.json';
import startggEvents from '../src/data/startgg-events.json';
import showdowns from '../src/data/showdowns.json';
import matches from '../src/data/matches.json';
import interviews from '../src/data/interviews.json';
import manualBrackets from '../src/data/brackets.json';
import generatedBrackets from '../src/data/brackets.startgg.json';

const brackets = [...generatedBrackets, ...manualBrackets];
const rankingFiles = import.meta.glob('../src/data/rankings/*.json', {
  eager: true,
  import: 'default',
});
const gameIds = new Set(games.map((g) => g.id));

describe('games', () => {
  it('each game has a unique id and a hub page', () => {
    expect(gameIds.size).toBe(games.length);
    for (const g of games) {
      expect(g.id, g.id).toMatch(/^[a-z0-9-]+$/);
      expect(existsSync(`games/${g.id}/index.html`), g.id).toBe(true);
    }
  });

  it('every content item belongs to a known game', () => {
    const lists = { news, showdowns, matches, interviews, manualBrackets, faq, startggEvents };
    for (const [name, list] of Object.entries(lists)) {
      for (const item of list) {
        const ids = [].concat(item.game ?? []);
        expect(ids.length, `${name}:${item.id}`).toBeGreaterThan(0);
        for (const id of ids) expect(gameIds.has(id), `${name}:${item.id}`).toBe(true);
      }
    }
  });

  it('each leaderboard file is named after its game', () => {
    for (const [path, r] of Object.entries(rankingFiles)) {
      expect(path.endsWith(`/${r.game}.json`), path).toBe(true);
      expect(gameIds.has(r.game), path).toBe(true);
    }
  });
});

/** Content guard-rails: catch broken or unsourced data before it ships. */
const unique = (list) => new Set(list.map((x) => x.id)).size === list.length;
const validDate = (v) => !Number.isNaN(new Date(v).getTime());

describe('content data', () => {
  it('has unique ids', () => {
    // Generated (start.gg) brackets may intentionally override a manual id, so each
    // bracket list is checked on its own.
    for (const list of [news, showdowns, matches, interviews, manualBrackets, generatedBrackets]) {
      expect(unique(list)).toBe(true);
    }
  });

  it('every news item has a safe source link and a valid date', () => {
    for (const a of news) {
      expect(safeUrl(a.source?.url), a.id).not.toBeNull();
      expect(validDate(a.publishedAt), a.id).toBe(true);
    }
  });

  it('every interview cites a source and has quotes', () => {
    for (const iv of interviews) {
      expect(safeUrl(iv.source?.url), iv.id).not.toBeNull();
      expect(iv.quotes.length, iv.id).toBeGreaterThan(0);
    }
  });

  it('standings are ranked, sorted and sourced', () => {
    for (const rankings of Object.values(rankingFiles)) {
      expect(safeUrl(rankings.source.url), rankings.game).not.toBeNull();
      rankings.standings.forEach((s, i) => {
        expect(s.rank).toBe(i + 1);
        if (i > 0) expect(s.points).toBeLessThanOrEqual(rankings.standings[i - 1].points);
      });
    }
  });

  it('matches and bracket sets have a winner and a source', () => {
    for (const m of matches) {
      expect(m.p1.score, m.id).not.toBe(m.p2.score);
      expect(safeUrl(m.source), m.id).not.toBeNull();
    }
    for (const b of brackets) {
      expect(safeUrl(b.source?.url), b.id).not.toBeNull();
      for (const section of b.sections ?? []) {
        for (const round of section.rounds) {
          for (const set of round.sets) expect(set.s1, b.id).not.toBe(set.s2);
        }
      }
    }
  });

  it('showdowns have valid dates, and all-day events a valid timezone', () => {
    for (const s of showdowns) {
      expect(validDate(s.startsAt), s.id).toBe(true);
      if (s.allDay) {
        expect(s.timeZone, s.id).toBeTruthy();
        expect(() => new Intl.DateTimeFormat('en', { timeZone: s.timeZone }), s.id).not.toThrow();
      }
    }
  });
});

describe('game photos', () => {
  it('are self-hosted, openly licensed, credited and present', () => {
    for (const g of games.filter((x) => x.photo)) {
      const p = g.photo;
      expect(p.src, g.id).toMatch(/^\/games\/images\/[a-z0-9-]+\.webp$/);
      for (const key of ['alt', 'credit', 'license']) expect(p[key], `${g.id} ${key}`).toBeTruthy();
      expect(safeUrl(p.sourceUrl), g.id).not.toBeNull();
      expect(Number.isInteger(p.width) && Number.isInteger(p.height), g.id).toBe(true);
      expect(existsSync(`public${p.src}`), g.id).toBe(true);
    }
  });
});

describe('image formats', () => {
  it('serves every page image as WebP (PNG/JPEG only for icons and share previews)', async () => {
    const { readdirSync } = await import('node:fs');
    const files = readdirSync('public', { recursive: true }).map((f) =>
      String(f).replaceAll('\\', '/'),
    );
    const allowed = (f) =>
      /^icons\/[a-z0-9-]+\.png$/.test(f) || // home-screen icons must be PNG
      f === 'og-image.png' || // default share preview
      // a blog or hub photo's .jpg is its share preview, next to the .webp the page uses
      (/^(blog|games)\/images\/[a-z0-9-]+\.jpg$/.test(f) &&
        files.includes(f.replace(/\.jpg$/, '.webp')));
    const raster = files.filter((f) => /\.(jpe?g|png|gif|bmp|tiff?)$/i.test(f));
    expect(raster.filter((f) => !allowed(f))).toEqual([]);
  });
});

describe('page banner photos', () => {
  it('are WebP, credited, licensed and present', async () => {
    const { PAGES } = await import('../build/pages.js');
    for (const page of PAGES.filter((p) => p.photo)) {
      const p = page.photo;
      expect(p.src, page.id).toMatch(/\.webp$/);
      for (const key of ['alt', 'credit', 'license'])
        expect(p[key], `${page.id} ${key}`).toBeTruthy();
      expect(safeUrl(p.sourceUrl), page.id).not.toBeNull();
      for (const f of [p.src, p.small?.src].filter(Boolean)) {
        expect(existsSync(`public${f}`), `${page.id}: ${f}`).toBe(true);
      }
    }
  });
});
