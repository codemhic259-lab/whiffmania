import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { PAGES, indexablePages, pageById } from '../build/pages.js';
import { breadcrumbs, headTags, pageForPath, transformPage } from '../build/html.js';
import { jsonLdScript, structuredData } from '../build/structured-data.js';
import { buildLlmsTxt, buildNewsSitemap, buildRobots, AI_CRAWLERS } from '../build/site-files.js';
import { loadBuildData } from '../build/data.js';
import { prerenderPage } from '../build/prerender.js';
import { faqFor, finalsWindow, summaryFor } from '../src/lib/content.js';
import { scopeToGame } from '../src/services/prepare.js';

const SITE = 'https://site.example';
const data = loadBuildData();
const T8 = 'tekken-8';
const t8Rankings = data.rankings[T8];
const allRankedRows = Object.values(data.rankings).reduce((n, r) => n + r.standings.length, 0);

describe('page registry', () => {
  it('has unique ids, paths and files, and an HTML file for each page', () => {
    for (const key of ['id', 'path', 'file']) {
      expect(new Set(PAGES.map((p) => p[key])).size).toBe(PAGES.length);
    }
    // Player profiles are generated from players/_profile/ at build time.
    for (const p of PAGES.filter((x) => !x.virtual)) {
      expect(() => readFileSync(p.file, 'utf8')).not.toThrow();
    }
  });

  it('keeps titles and descriptions within search-friendly lengths', () => {
    for (const p of indexablePages()) {
      expect(p.title.length, p.id).toBeLessThanOrEqual(80);
      expect(p.description.length, p.id).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.id).toBeLessThanOrEqual(170);
    }
  });

  it('maps Vite request paths to pages', () => {
    expect(pageForPath('/index.html').id).toBe('home');
    expect(pageForPath('/news/index.html').id).toBe('news');
    expect(pageForPath('/games/tekken-8/index.html')).toMatchObject({ kind: 'game' });
    expect(() => pageForPath('/nope.html')).toThrow();
  });
});

describe('head tags', () => {
  it('adds canonical, og:url and og:image only when a site URL is known', () => {
    const page = pageById('rankings');
    const withUrl = headTags(page, SITE);
    expect(withUrl).toContain(`<link rel="canonical" href="${SITE}/rankings/" />`);
    // Each page shares its own generated card.
    expect(withUrl).toContain(`<meta property="og:image" content="${SITE}/og/rankings.png" />`);
    expect(headTags(page, '')).not.toContain('canonical');
  });

  it('marks the 404 page noindex and gives it no canonical', () => {
    const tags = headTags(pageById('404'), SITE);
    expect(tags).toContain('content="noindex, follow"');
    expect(tags).not.toContain('canonical');
  });

  it('escapes attribute values', () => {
    const tags = headTags({ ...pageById('news'), description: 'a "quote" & <tag>' }, SITE);
    expect(tags).toContain('content="a &quot;quote&quot; &amp; &lt;tag&gt;"');
  });
});

describe('page transform', () => {
  it('includes partials, fills the h1, breadcrumbs and current nav item', () => {
    const page = pageById('events');
    const html = transformPage(readFileSync(page.file, 'utf8'), page, SITE);
    expect(html).not.toMatch(/<!-- (include:|HEAD|H1|BREADCRUMBS)/);
    expect(html).toContain(`>${page.heading}</h1>`);
    expect(html).toContain('data-nav-link="events" aria-current="page"');
    expect((html.match(/<h1[\s>]/g) ?? []).length).toBe(1);
  });

  it('has no breadcrumbs on the home page', () => {
    expect(breadcrumbs(pageById('home'))).toBe('');
    expect(breadcrumbs(pageById('news'))).toContain('aria-current="page"');
  });
});

describe('answer-first content', () => {
  it("derives each game's finals window without mixing games", () => {
    expect(finalsWindow(data.showdowns, T8)).toMatchObject({
      label: '14–17 January 2027',
      city: 'Singapore',
      venue: 'Marina Bay Sands Expo & Convention Centre',
    });
    expect(finalsWindow(data.showdowns, 'street-fighter-6')).toMatchObject({
      label: '10–13 March 2027',
      city: 'Tokyo',
    });
    expect(finalsWindow(data.showdowns, 'guilty-gear-strive')).toMatchObject({
      label: '5–7 March 2027',
      city: 'New York City',
      venue: 'Terminal 5',
    });
  });

  it('states every circuit leader in the rankings summary', () => {
    const text = summaryFor('rankings', data);
    for (const r of Object.values(data.rankings)) {
      expect(text).toContain(r.standings[0].player);
      expect(text).toContain(r.standings[0].points.toLocaleString('en-US'));
    }
  });

  it("builds a game hub summary from that game's data only", () => {
    const text = summaryFor('game', scopeToGame(data, T8));
    expect(text).toContain(t8Rankings.standings[0].player);
    expect(text).toContain('TEKKEN World Tour 2026 Global Finals');
    expect(text).not.toContain('Capcom');
  });

  it('builds page FAQs with computed and curated answers', () => {
    const home = faqFor('home', data);
    expect(home.map((f) => f.id)).toEqual(
      expect.arrayContaining(['faq-coverage', `faq-leader-${T8}`, 'faq-leader-street-fighter-6']),
    );
    const t8 = faqFor('game', scopeToGame(data, T8));
    expect(t8.map((f) => f.id)).toEqual(
      expect.arrayContaining([`faq-leader-${T8}`, `faq-finals-${T8}`]),
    );
    const sf6 = faqFor('game', scopeToGame(data, 'street-fighter-6'));
    expect(sf6.map((f) => f.id)).toContain('faq-capcom-cup-qualify');
    expect(sf6.map((f) => f.id)).not.toContain('faq-qualify');
    expect(faqFor('news', data)).toEqual([]);
  });
});

describe('structured data', () => {
  it('builds a linked graph with breadcrumbs and FAQ', () => {
    const page = pageById('rankings');
    const ld = structuredData(page, data, SITE, faqFor('rankings', data));
    const types = ld['@graph'].map((n) => n['@type']);
    expect(types).toEqual(
      expect.arrayContaining([
        'Organization',
        'WebSite',
        'CollectionPage',
        'BreadcrumbList',
        'FAQPage',
      ]),
    );
    const web = ld['@graph'].find((n) => n['@type'] === 'CollectionPage');
    expect(web.url).toBe(`${SITE}/rankings/`);
    expect(web.mainEntity.itemListElement).toHaveLength(Object.keys(data.rankings).length);
  });

  it('describes a game hub as a VideoGame with its standings', () => {
    const page = pageById(`game-${T8}`);
    const ld = structuredData(page, data, SITE);
    const web = ld['@graph'].find((n) => n['@type'] === 'CollectionPage');
    expect(web.about).toMatchObject({ '@type': 'VideoGame', name: 'Tekken 8' });
    expect(web.mainEntity.itemListElement).toHaveLength(t8Rankings.standings.length);
  });

  it('describes upcoming events as SportsEvent with location and date', () => {
    const ld = structuredData(pageById('events'), data, SITE);
    const list = ld['@graph'].find((n) => n['@type'] === 'CollectionPage').mainEntity;
    for (const { item } of list.itemListElement) {
      expect(item['@type']).toBe('SportsEvent');
      expect(item.startDate).toMatch(/^\d{4}-\d{2}-\d{2}/);
      expect(item.location).toBeTruthy();
    }
  });

  it('gives every event Google could show a date and a location, on every page', () => {
    // Google's Event rich results reject events without startDate or location.
    const events = [];
    const visit = (o) => {
      if (!o || typeof o !== 'object') return;
      if (Array.isArray(o)) return o.forEach(visit);
      if ([].concat(o['@type'] ?? []).some((t) => /Event$/.test(t))) events.push(o);
      Object.values(o).forEach(visit);
    };
    for (const page of indexablePages()) visit(structuredData(page, data, SITE));
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) {
      expect(e.startDate, e.name).toBeTruthy();
      expect(e.location, e.name).toBeTruthy();
    }
  });

  it('lists match results without marking each set up as an event', () => {
    const ld = structuredData(pageById('results'), data, SITE);
    const list = ld['@graph'].find((n) => n['@type'] === 'CollectionPage').mainEntity;
    expect(list.itemListElement.length).toBeGreaterThan(0);
    for (const entry of list.itemListElement) {
      expect(entry.item).toBeUndefined();
      expect(entry.name).toBeTruthy();
    }
  });

  it('lists finished brackets as plain entries, not events', () => {
    const ld = structuredData(pageById('brackets'), data, SITE);
    const list = ld['@graph'].find((n) => n['@type'] === 'CollectionPage').mainEntity;
    expect(list.itemListElement).toHaveLength(data.brackets.length);
    for (const entry of list.itemListElement) {
      expect(entry.item).toBeUndefined();
      expect(entry.name).toBeTruthy();
    }
  });

  it("names each world finals' publisher as its organiser", () => {
    const ld = structuredData(pageById('events'), data, SITE);
    const list = ld['@graph'].find((n) => n['@type'] === 'CollectionPage').mainEntity;
    const publisherOf = Object.fromEntries(data.games.map((g) => [g.id, g.publisher]));
    for (const { item } of list.itemListElement) {
      const s = data.showdowns.find((x) => x.name === item.name);
      if (s?.tier === 'Finals' || s?.tier === 'Team finals') {
        expect(item.organizer?.name, item.name).toBe(publisherOf[[].concat(s.game)[0]]);
        expect(item.organizer?.url, item.name).toMatch(/^https:\/\//);
      } else if (s?.tier === 'Evo') {
        expect(item.organizer?.name, item.name).toBe('Evo');
      } else {
        expect(item.organizer, item.name).toBeUndefined();
      }
    }
  });

  it('cannot break out of its script tag', () => {
    const script = jsonLdScript({ text: '</script><script>alert(1)</script>' });
    expect(script.match(/<\/script>/g)).toHaveLength(1);
  });
});

describe('crawler files', () => {
  it('robots.txt welcomes AI crawlers and lists the sitemap', () => {
    const robots = buildRobots(SITE);
    for (const bot of AI_CRAWLERS) expect(robots).toContain(`User-agent: ${bot}`);
    expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
    expect(robots).toContain(`Sitemap: ${SITE}/news-sitemap.xml`);
    expect(robots).not.toMatch(/Disallow: \/\s/);
  });

  it('news sitemap lists only posts from the last 48 hours, newest first', () => {
    const now = new Date('2026-12-07T12:00:00Z');
    const post = (slug, publishedAt, title = slug) => ({ slug, publishedAt, title });
    const xml = buildNewsSitemap(
      SITE,
      [
        post('old', '2026-12-05T11:59:00Z'),
        post('yesterday', '2026-12-06T09:00:00Z', 'Results: A & B'),
        post('today', '2026-12-07T08:00:00Z'),
        post('scheduled', '2026-12-08T08:00:00Z'),
      ],
      now,
    );
    expect(xml).toContain('xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toEqual([`${SITE}/blog/today/`, `${SITE}/blog/yesterday/`]);
    expect(xml).toContain('<news:title>Results: A &amp; B</news:title>');
    expect(xml).toContain(
      '<news:publication_date>2026-12-06T09:00:00.000Z</news:publication_date>',
    );
    expect(xml).toContain('<news:name>Whiffmania</news:name>');
    expect(buildNewsSitemap(SITE, [], now)).toMatch(/<urlset [^>]+>\n<\/urlset>/);
  });

  it('llms.txt lists pages and key facts', () => {
    const txt = buildLlmsTxt(SITE, data);
    expect(txt).toMatch(/^# Whiffmania/);
    expect(txt).toContain(`${SITE}/rankings/`);
    for (const g of data.games) expect(txt).toContain(`${SITE}/games/${g.id}/`);
    for (const r of Object.values(data.rankings)) expect(txt).toContain(r.standings[0].player);
  });
});

describe('prerendering', () => {
  it('writes section content and JSON-LD into the page HTML', async () => {
    const page = pageById('rankings');
    const html = transformPage(readFileSync(page.file, 'utf8'), page, SITE);
    const out = await prerenderPage(html, page, SITE, data);

    // Circuits show the top 3 on the podium and the rest in the table.
    const tableRows = Object.values(data.rankings).reduce(
      (n, r) => n + Math.max(0, Math.min(r.standings.length, 16) - 3),
      0,
    );
    expect((out.match(/class="rank-row/g) ?? []).length).toBe(tableRows);
    expect(out).toContain(t8Rankings.standings[0].player);
    expect(allRankedRows).toBeGreaterThan(0);
    expect(out).toContain('application/ld+json');
    expect(out).toContain('class="faq-item"');
    // No inline style attributes (strict CSP).
    expect(out).not.toMatch(/\sstyle="/);
  });

  it('renders every bracket on the brackets page', async () => {
    const page = pageById('brackets');
    const html = transformPage(readFileSync(page.file, 'utf8'), page, SITE);
    const out = await prerenderPage(html, page, SITE, data);
    expect((out.match(/class="card bracket-card"/g) ?? []).length).toBe(data.brackets.length);
  });
});

describe('game hubs', () => {
  it("prerender only that game's content and hide empty sections", async () => {
    const page = pageById('game-fatal-fury-city-of-the-wolves');
    const html = transformPage(readFileSync(page.file, 'utf8'), page, SITE);
    const out = await prerenderPage(html, page, SITE, data);
    expect(out).toContain('Fatal Fury: City of the Wolves esports</h1>');
    // Fatal Fury has no points race, so that section is hidden.
    expect(out).toMatch(
      /<section[^>]*hidden[^>]*aria-labelledby="standings-title"|<section[^>]*aria-labelledby="standings-title"[^>]*hidden/,
    );
    // No other game's cards leak in.
    expect(out).not.toMatch(/data-game="tekken-8"/);
    expect(out).toContain('games-nav');
    expect(out).toMatch(/href="\/games\/fatal-fury-city-of-the-wolves\/"[^>]*aria-current="page"/);
  });
});
