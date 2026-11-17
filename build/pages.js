/**
 * Single source of truth for every page: URL, file, navigation label and SEO metadata.
 * Used by the HTML plugin (head tags, nav state, breadcrumbs), the prerenderer
 * (structured data) and site-files (sitemap, llms.txt).
 *
 * To add a page: create `<dir>/index.html` from an existing page, then add an entry here.
 */

export const SITE_NAME = 'Iron Fist Wire';
export const SITE_TAGLINE = 'Every hit. Every upset. Every point.';
export const SITE_DESCRIPTION =
  'Independent, fan-run coverage of Tekken 8 esports: the TEKKEN World Tour points race, tournament results, brackets, upcoming events and player interviews, with every fact linked to its source.';

/** @typedef {{ id: string, file: string, path: string, nav?: string, footer?: boolean,
 *   title: string, description: string, heading: string, type: string, noindex?: boolean }} Page */

/** @type {Page[]} */
export const PAGES = [
  {
    id: 'home',
    file: 'index.html',
    path: '/',
    title: `${SITE_NAME} — Tekken 8 Esports News, TWT 2026 Rankings & Results`,
    description:
      'Tekken 8 esports news, the TEKKEN World Tour 2026 points race, results, brackets and the Global Finals schedule, updated daily and fully sourced.',
    heading: 'Tekken 8 esports news, rankings & results',
    type: 'WebPage',
  },
  {
    id: 'news',
    file: 'news/index.html',
    path: '/news/',
    nav: 'News',
    title: `Tekken News — Latest Tekken 8 Esports & Game Updates | ${SITE_NAME}`,
    description:
      'The latest Tekken 8 news: tournament results, patches, DLC characters and community stories, each linked to its original source.',
    heading: 'Latest Tekken news',
    type: 'CollectionPage',
  },
  {
    id: 'rankings',
    file: 'rankings/index.html',
    path: '/rankings/',
    nav: 'Rankings',
    title: `TWT 2026 Points Race — TEKKEN World Tour Global Leaderboard | ${SITE_NAME}`,
    description:
      'The TEKKEN World Tour 2026 Global Leaderboard: player points, teams and Global Finals qualification cutoffs, from the official TWT rankings.',
    heading: 'TEKKEN World Tour 2026 points race',
    type: 'CollectionPage',
  },
  {
    id: 'events',
    file: 'events/index.html',
    path: '/events/',
    nav: 'Events',
    title: `Upcoming Tekken Tournaments & TWT 2026 Global Finals Schedule | ${SITE_NAME}`,
    description:
      'Upcoming Tekken 8 tournaments and the TEKKEN World Tour 2026 Global Finals schedule at Evo Singapore, with dates, formats and countdowns.',
    heading: 'Upcoming Tekken events',
    type: 'CollectionPage',
  },
  {
    id: 'results',
    file: 'results/index.html',
    path: '/results/',
    nav: 'Results',
    title: `Tekken 8 Tournament Results — Recent Matches & Scores | ${SITE_NAME}`,
    description:
      'Recent Tekken 8 tournament results: grand finals and top 8 sets from TEKKEN World Tour events, with scores, characters and sources.',
    heading: 'Recent Tekken 8 results',
    type: 'CollectionPage',
  },
  {
    id: 'brackets',
    file: 'brackets/index.html',
    path: '/brackets/',
    nav: 'Brackets',
    title: `Tekken 8 Top 8 Brackets & Final Standings | ${SITE_NAME}`,
    description:
      'Top 8 brackets and final standings from TEKKEN World Tour 2026 events, including Evo, Evo France, CEO and Thaiger Uppercut.',
    heading: 'Top 8 brackets & standings',
    type: 'CollectionPage',
  },
  {
    id: 'interviews',
    file: 'interviews/index.html',
    path: '/interviews/',
    nav: 'Interviews',
    title: `Tekken Player Interviews & Quotes | ${SITE_NAME}`,
    description:
      'What top Tekken 8 players are saying: verbatim, sourced quotes from champions and rising stars.',
    heading: 'Player interviews',
    type: 'CollectionPage',
  },
  {
    id: 'about',
    file: 'about/index.html',
    path: '/about/',
    footer: true,
    title: `About ${SITE_NAME} — Editorial Policy, Sources & Corrections`,
    description: `Who runs ${SITE_NAME}, how Tekken esports news is sourced and verified, and how to report a correction.`,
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

export const pageById = (id) => PAGES.find((p) => p.id === id);

/** Map a Vite HTML entry filename (absolute or relative) to its page config. */
export function pageForFile(filename, root) {
  const rel = filename.replaceAll('\\', '/').replace(`${root.replaceAll('\\', '/')}/`, '');
  return PAGES.find((p) => p.file === rel || rel.endsWith(`/${p.file}`) || rel === `/${p.file}`);
}

export const indexablePages = () => PAGES.filter((p) => !p.noindex);
