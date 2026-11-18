/**
 * Single source of truth for every page: URL, file, navigation label and SEO metadata.
 * Used by the HTML plugin (head tags, nav state, breadcrumbs), the prerenderer
 * (structured data) and site-files (sitemap, llms.txt).
 *
 * Game pages are generated from src/data/games.json: each game needs an HTML file at
 * games/<id>/index.html (copy an existing one and change data-game).
 */
import { loadGames } from './data.js';

export const SITE_NAME = 'Whiffmania';
export const SITE_TAGLINE = 'Every hit. Every upset. Every point.';
export const SITE_DESCRIPTION =
  'Independent, fan-run fighting game esports coverage: Tekken 8, Street Fighter 6, Fatal Fury: City of the Wolves and Guilty Gear -Strive- news, rankings, results, brackets and events, with every fact linked to its source.';

/** @typedef {{ id: string, file: string, path: string, nav?: string, footer?: boolean,
 *   title: string, description: string, heading: string, type: string, noindex?: boolean,
 *   kind?: 'game', game?: object }} Page */

const STATIC_PAGES = [
  {
    id: 'home',
    file: 'index.html',
    path: '/',
    title: `${SITE_NAME} — Fighting Game Esports News, Rankings & Results`,
    description:
      'Fighting game esports news, rankings, results and brackets for Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive-, updated daily and fully sourced.',
    heading: 'Fighting game esports news, rankings & results',
    type: 'WebPage',
  },
  {
    id: 'news',
    file: 'news/index.html',
    path: '/news/',
    nav: 'News',
    title: `Fighting Game News — Tekken, SF6, Fatal Fury & Guilty Gear | ${SITE_NAME}`,
    description:
      'The latest fighting game news: tournament results, patches, DLC characters and community stories for Tekken 8, SF6, Fatal Fury and GGST, each linked to its source.',
    heading: 'Latest fighting game news',
    type: 'CollectionPage',
  },
  {
    id: 'rankings',
    file: 'rankings/index.html',
    path: '/rankings/',
    nav: 'Rankings',
    title: `Fighting Game Rankings — TEKKEN World Tour & Capcom Pro Tour | ${SITE_NAME}`,
    description:
      'Points races for the TEKKEN World Tour 2026 and Capcom Pro Tour 2026: player points, teams and world finals qualification cutoffs, from official sources.',
    heading: 'Points races & rankings',
    type: 'CollectionPage',
  },
  {
    id: 'events',
    file: 'events/index.html',
    path: '/events/',
    nav: 'Events',
    title: `Upcoming Fighting Game Tournaments & World Finals Schedule | ${SITE_NAME}`,
    description:
      'Upcoming fighting game tournaments and world finals: TWT Global Finals, Capcom Cup 13, SNK World Championship and more, with dates, formats and countdowns.',
    heading: 'Upcoming fighting game events',
    type: 'CollectionPage',
  },
  {
    id: 'results',
    file: 'results/index.html',
    path: '/results/',
    nav: 'Results',
    title: `Fighting Game Tournament Results — Recent Matches & Scores | ${SITE_NAME}`,
    description:
      'Recent fighting game tournament results: grand finals and top 8 sets from Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear events, with sources.',
    heading: 'Recent results',
    type: 'CollectionPage',
  },
  {
    id: 'brackets',
    file: 'brackets/index.html',
    path: '/brackets/',
    nav: 'Brackets',
    title: `Fighting Game Top 8 Brackets & Final Standings | ${SITE_NAME}`,
    description:
      'Top 8 brackets and final standings from Evo, Evo France, CEO, Thaiger Uppercut and more, across Tekken 8, SF6, Fatal Fury and Guilty Gear -Strive-.',
    heading: 'Top 8 brackets & standings',
    type: 'CollectionPage',
  },
  {
    id: 'interviews',
    file: 'interviews/index.html',
    path: '/interviews/',
    nav: 'Interviews',
    title: `Fighting Game Player Interviews & Quotes | ${SITE_NAME}`,
    description:
      'What top fighting game players are saying: verbatim, sourced quotes from champions and rising stars across Tekken, Street Fighter and more.',
    heading: 'Player interviews',
    type: 'CollectionPage',
  },
  {
    id: 'about',
    file: 'about/index.html',
    path: '/about/',
    footer: true,
    title: `About ${SITE_NAME} — Editorial Policy, Sources & Corrections`,
    description: `Who runs ${SITE_NAME}, how fighting game esports news is sourced and verified, and how to report a correction.`,
    heading: `About ${SITE_NAME}`,
    type: 'AboutPage',
  },
  {
    id: '404',
    file: '404.html',
    path: '/404.html',
    title: `Page not found | ${SITE_NAME}`,
    description: 'This page does not exist.',
    heading: 'Page not found',
    type: 'WebPage',
    noindex: true,
  },
];

const clip = (s, max) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

/** One hub page per game: /games/<id>/ */
export const gamePage = (g) => ({
  id: `game-${g.id}`,
  kind: 'game',
  game: g,
  file: `games/${g.id}/index.html`,
  path: `/games/${g.id}/`,
  title: clip(`${g.name} Esports — News, ${g.circuit}, Results | ${SITE_NAME}`, 80),
  description: clip(
    `${g.name} esports hub: ${g.description} Updated daily, every fact sourced.`,
    170,
  ),
  heading: `${g.name} esports`,
  type: 'CollectionPage',
});

export const GAMES = loadGames();
export const PAGES = [...STATIC_PAGES, ...GAMES.map(gamePage)];

export const pageById = (id) => PAGES.find((p) => p.id === id);

export const indexablePages = () => PAGES.filter((p) => !p.noindex);
