/**
 * Single source of truth for every page: URL, file, navigation label and SEO metadata.
 * Used by the HTML plugin (head tags, nav state, breadcrumbs), the prerenderer
 * (structured data) and site-files (sitemap, llms.txt).
 *
 * Game pages are generated from src/data/games.json: each game needs an HTML file at
 * games/<id>/index.html (copy an existing one and change data-game).
 */
import { loadBuildData, loadGames } from './data.js';
import {
  buildPlayerIndex,
  leagueFact,
  notablePlayers,
  qualificationFact,
} from '../src/lib/players.js';
import { loadPosts } from './blog.js';
import { loadEvents } from './events.js';
import { H2H_INDEX_MIN_SETS, h2hPairs, pairHistories } from '../src/lib/h2h.js';
import { h2hSummary } from './h2h-html.js';
import { characterPages } from '../src/lib/characters.js';
import { characterSummary } from './character-html.js';
import { currentTitle, readCaches, tierList } from './tier-list.js';
import { tierSummary } from './tier-list-html.js';
import { powerRankings, SHOWN } from './power-rankings.js';
import { powerSummary } from './power-rankings-html.js';
import { authorPath, loadAuthors } from './authors.js';
import { countryGroups, countrySummary } from './countries.js';
import {
  hubLastmod,
  hubSummary,
  hubTitle,
  patchHubs,
  patchPath,
  searchName,
} from './patch-notes.js';
import {
  MOVE_LIST_GAME,
  MOVE_LIST_PATH,
  moveListLastmod,
  moveListPosts,
  moveListSummary,
} from './move-lists.js';

/** All datasets needed to work out which players get a page. */
const loadSiteData = () => loadBuildData();

export const SITE_NAME = 'Whiffmania';
/** Public contact address (an alias of the site owner's Hostinger mailbox). */
export const CONTACT_EMAIL = 'contact@whiffmania.com';

/**
 * Whiffmania's own social profiles: footer "Follow us" links and the Organization's
 * sameAs in structured data. Official accounts only (never a person's own account).
 */
export const SOCIAL_PROFILES = [
  { name: 'Bluesky', handle: '@whiffmania.com', url: 'https://bsky.app/profile/whiffmania.com' },
  { name: 'YouTube', handle: '@whiffmania', url: 'https://www.youtube.com/@whiffmania' },
  { name: 'X', handle: '@Whiffmania', url: 'https://x.com/Whiffmania' },
];
export const SITE_TAGLINE = 'We whiffed so you don’t have to';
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
    title: `Fighting Game News: Tekken 8, SF6, Fatal Fury & GGST | ${SITE_NAME}`,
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
    title: `Fighting Game Rankings: TWT & Capcom Pro Tour | ${SITE_NAME}`,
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
    title: `Fighting Game Tournaments & World Finals Schedule | ${SITE_NAME}`,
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
    title: `Fighting Game Tournament Results & Scores | ${SITE_NAME}`,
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
    id: 'contact',
    file: 'contact/index.html',
    path: '/contact/',
    footer: true,
    title: `Contact ${SITE_NAME}: Corrections, Players & Permissions`,
    description: `How to contact ${SITE_NAME}: report a correction, update a player profile, or reach us about game artwork and permissions. Email contact@whiffmania.com.`,
    heading: `Contact ${SITE_NAME}`,
    type: 'ContactPage',
  },
  {
    id: 'terms',
    file: 'terms/index.html',
    path: '/terms/',
    footer: true,
    title: `Terms of Use & Privacy | ${SITE_NAME}`,
    description: `How you may use ${SITE_NAME}'s fighting game esports content, who owns the games and artwork shown, and what the site does (and doesn't) collect about visitors.`,
    heading: 'Terms of use & privacy',
    type: 'WebPage',
  },
  {
    id: 'players',
    file: 'players/index.html',
    path: '/players/',
    nav: 'Players',
    title: `Pro Players: Tekken 8, SF6, Fatal Fury & GGST | ${SITE_NAME}`,
    description:
      'Profiles of top fighting game players: points-race standings, titles, top-8 finishes, results and quotes across Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear.',
    heading: 'Players',
    type: 'CollectionPage',
  },
  {
    // Template for /players/<slug>/ pages; build/virtual-pages.js renders one per player.
    id: 'player-template',
    kind: 'player-template',
    file: 'players/_profile/index.html',
    path: '/players/_profile/',
    title: SITE_NAME,
    description: 'Player profile template.',
    heading: 'Player',
    type: 'ProfilePage',
    noindex: true,
  },
  {
    id: 'blog',
    file: 'blog/index.html',
    path: '/blog/',
    nav: 'Blog',
    title: `Fighting Game Esports Blog: Previews & Analysis | ${SITE_NAME}`,
    description:
      'Tournament previews, road-to-finals explainers and analysis for Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive-, written from sourced facts.',
    heading: 'Blog',
    type: 'CollectionPage',
  },
  {
    // Template for /blog/<slug>/ pages; build/virtual-pages.js renders one per post.
    id: 'post-template',
    kind: 'post-template',
    file: 'blog/_post/index.html',
    path: '/blog/_post/',
    title: SITE_NAME,
    description: 'Blog post template.',
    heading: 'Post',
    type: 'WebPage',
    noindex: true,
  },
  {
    // Template for /events/<slug>/ guides; build/virtual-pages.js renders one per event.
    id: 'event-template',
    kind: 'event-template',
    file: 'events/_event/index.html',
    path: '/events/_event/',
    title: SITE_NAME,
    description: 'Event guide template.',
    heading: 'Event',
    type: 'WebPage',
    noindex: true,
  },
  {
    id: 'search',
    file: 'search/index.html',
    path: '/search/',
    footer: true,
    title: `Search ${SITE_NAME} — News, Players, Events & Guides`,
    description:
      'Search fighting game news, blog posts, event guides, player profiles and game hubs for Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive-.',
    heading: 'Search',
    type: 'SearchResultsPage',
    noindex: true,
  },
  {
    id: 'tier-list',
    file: 'tier-list/index.html',
    path: '/tier-list/',
    title: `Fighting Game Tier Lists from Tournament Results | ${SITE_NAME}`,
    description:
      'Tier lists for Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive- built from real results: top-8 finishes at major offline events in the last 12 months.',
    heading: 'Tier lists',
    type: 'CollectionPage',
  },
  {
    // Template for /authors/<slug>/ pages; one per author in src/data/authors.json.
    id: 'author-template',
    kind: 'author-template',
    file: 'authors/_author/index.html',
    path: '/authors/_author/',
    title: SITE_NAME,
    description: 'Author template.',
    heading: 'Author',
    type: 'WebPage',
    noindex: true,
  },
  {
    id: 'countries',
    file: 'countries/index.html',
    path: '/countries/',
    title: `Best Fighting Game Players by Country | ${SITE_NAME}`,
    description:
      'The top Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive- players from each country, ranked by current form, titles and top-8 finishes from start.gg.',
    heading: 'Players by country',
    nav: 'Countries',
    parent: { name: 'Players', path: '/players/' },
    type: 'CollectionPage',
  },
  {
    id: 'patch-notes',
    file: 'patch-notes/index.html',
    path: '/patch-notes/',
    title: `Fighting Game Patch Notes: Tekken 8, SF6, GGST | ${SITE_NAME}`,
    description:
      'Latest patch notes for Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive-, summarised: new characters, balance changes and links to the official notes.',
    heading: 'Patch notes',
    type: 'CollectionPage',
  },
  {
    // Template for /patch-notes/<game>/ pages; one per game with a patch post.
    id: 'patch-template',
    kind: 'patch-template',
    file: 'patch-notes/_game/index.html',
    path: '/patch-notes/_game/',
    title: SITE_NAME,
    description: 'Patch notes template.',
    heading: 'Patch notes',
    type: 'WebPage',
    noindex: true,
  },
  {
    // Template for /countries/<country>/ pages; one per country with enough players.
    id: 'country-template',
    kind: 'country-template',
    file: 'countries/_country/index.html',
    path: '/countries/_country/',
    title: SITE_NAME,
    description: 'Country template.',
    heading: 'Country',
    type: 'WebPage',
    noindex: true,
  },
  {
    id: 'power-rankings',
    file: 'power-rankings/index.html',
    path: '/power-rankings/',
    title: `Fighting Game Power Rankings: Best Players Right Now | ${SITE_NAME}`,
    description:
      'Who is in the best form in Tekken 8, Street Fighter 6, Fatal Fury and Guilty Gear -Strive-: power rankings from offline results in the last 90 days, updated daily.',
    heading: 'Power rankings',
    type: 'CollectionPage',
  },
  {
    // Template for /power-rankings/<game>/ pages; one per game.
    id: 'power-template',
    kind: 'power-template',
    file: 'power-rankings/_game/index.html',
    path: '/power-rankings/_game/',
    title: SITE_NAME,
    description: 'Power rankings template.',
    heading: 'Power rankings',
    type: 'WebPage',
    noindex: true,
  },
  {
    // Template for /tier-list/<game>/ pages; one per game.
    id: 'tier-template',
    kind: 'tier-template',
    file: 'tier-list/_game/index.html',
    path: '/tier-list/_game/',
    title: SITE_NAME,
    description: 'Tier list template.',
    heading: 'Tier list',
    type: 'WebPage',
    noindex: true,
  },
  {
    id: 'characters',
    file: 'characters/index.html',
    path: '/characters/',
    title: `Pro Character Picks: Tekken 8, SF6, FF & GGST | ${SITE_NAME}`,
    description:
      'Fighting game character pick rates among pro players: share of games, who plays each character regularly and whose main they are, in Tekken 8, SF6, Fatal Fury and GGST.',
    heading: 'Characters',
    type: 'CollectionPage',
  },
  {
    // Template for /characters/<game>/<character>/ pages; one per character page.
    id: 'character-template',
    kind: 'character-template',
    file: 'characters/_character/index.html',
    path: '/characters/_character/',
    title: SITE_NAME,
    description: 'Character template.',
    heading: 'Character',
    type: 'WebPage',
    noindex: true,
  },
  {
    // Template for /head-to-head/<a>-vs-<b>/ pages; build/virtual-pages.js renders one per pair.
    id: 'h2h-template',
    kind: 'h2h-template',
    file: 'head-to-head/_pair/index.html',
    path: '/head-to-head/_pair/',
    title: SITE_NAME,
    description: 'Head-to-head template.',
    heading: 'Head-to-head',
    type: 'WebPage',
    noindex: true,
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

/**
 * Search results show about 60–65 characters of a title. Use the first candidate that
 * fits with " | Whiffmania", then the first that fits on its own, then shorten the last.
 */
export const TITLE_MAX = 65;
/** Shorten at a word boundary: "… $1.5 million in…" rather than "… in Stoc…". */
const clipWords = (s, max) => {
  if (s.length <= max) return s;
  const cut = s.slice(0, max - 1);
  const space = cut.lastIndexOf(' ');
  return `${(space > max / 2 ? cut.slice(0, space) : cut).replace(/[s,:;–—-]+$/, '')}…`;
};
export function seoTitle(...candidates) {
  const branded = candidates.map((c) => `${c} | ${SITE_NAME}`).find((t) => t.length <= TITLE_MAX);
  return (
    branded ??
    candidates.find((c) => c.length <= TITLE_MAX) ??
    clipWords(candidates.at(-1), TITLE_MAX)
  );
}

/** One hub page per game: /games/<id>/ */
export const gamePage = (g) => ({
  id: `game-${g.id}`,
  kind: 'game',
  game: g,
  file: `games/${g.id}/index.html`,
  path: `/games/${g.id}/`,
  title: seoTitle(
    `${g.name} Esports: News, ${g.circuit} & Results`,
    `${g.name} Esports: News, Rankings & Results`,
    `${g.name} Esports: News & Results`,
  ),
  description: clip(
    `${g.name} esports hub: ${g.description} Updated daily, every fact sourced.`,
    170,
  ),
  heading: `${g.name} esports`,
  type: 'CollectionPage',
});

const ordinal = (n) => {
  const v = Number(n);
  const s = ['th', 'st', 'nd', 'rd'];
  return `${v}${s[(v % 100 > 10 && v % 100 < 14) || v % 10 > 3 ? 0 : v % 10] ?? 'th'}`;
};

/** One profile page per notable player: /players/<slug>/ (rendered from the template). */
export const playerPage = (p, games) => {
  const gameNames = p.games.map((id) => games.find((g) => g.id === id)?.name).filter(Boolean);
  const shortNames = p.games.map((id) => games.find((g) => g.id === id)?.short).filter(Boolean);
  const best = p.rankings[0];
  const fact = best
    ? `#${best.rank} in the ${best.title} with ${Number(best.points).toLocaleString('en-US')} points.`
    : p.titles.length
      ? `Champion of ${p.titles.map((t) => t.event).join(', ')}.`
      : p.leagues?.[0]
        ? `${leagueFact(p.leagues[0])}.`
        : p.qualifications?.[0]
          ? `${qualificationFact(p.qualifications[0])}.`
          : p.placements[0]
            ? `${ordinal(p.placements[0].place)} at ${p.placements[0].event}.`
            : '';
  return {
    id: `player-${p.slug}`,
    kind: 'player',
    virtual: true,
    player: p,
    file: `players/${p.slug}/index.html`,
    path: `/players/${p.slug}/`,
    parent: { name: 'Players', path: '/players/' },
    // Full game names read better in search results; short codes if the title gets long.
    title: seoTitle(
      `${p.name}: ${gameNames.join(' & ')} Player Profile & Results`,
      `${p.name}: ${shortNames.join(' & ')} Player Profile & Results`,
      `${p.name}: ${shortNames.join(' & ')} Player Profile`,
      `${p.name} Player Profile`,
    ),
    description: clip(
      [
        `${p.name}${p.team ? ` (${p.team})` : ''}, ${gameNames.join(' and ')} player.`,
        fact,
        'Results, rankings and quotes, every fact sourced.',
      ]
        .filter(Boolean)
        .join(' '),
      170,
    ),
    heading: p.name,
    type: 'ProfilePage',
  };
};

/** One page per blog post: /blog/<slug>/ (rendered from the template). */
export const postPage = (post) => ({
  id: `post-${post.slug}`,
  kind: 'post',
  virtual: true,
  post,
  file: `blog/${post.slug}/index.html`,
  path: `/blog/${post.slug}/`,
  parent: { name: 'Blog', path: '/blog/' },
  title: seoTitle(post.title),
  description: clip(post.description, 170),
  heading: post.title,
  type: 'WebPage',
  lastmod: post.updatedAt,
});

/** One guide per major event: /events/<slug>/ (rendered from the template). */
export const eventPage = (event) => ({
  id: `event-${event.slug}`,
  kind: 'event',
  virtual: true,
  event,
  file: `events/${event.slug}/index.html`,
  path: `/events/${event.slug}/`,
  parent: { name: 'Events', path: '/events/' },
  title: seoTitle(
    `${event.title}: Dates, Format & How to Watch`,
    `${event.title}: Dates & How to Watch`,
    `${event.title}: Dates & Guide`,
    event.title,
  ),
  description: clip(event.description, 170),
  heading: event.title,
  type: 'WebPage',
  lastmod: event.updatedAt,
});

/** One page per rivalry: /head-to-head/<a>-vs-<b>/ (rendered from the template). */
export const h2hPage = (pair) => ({
  id: `h2h-${pair.slug}`,
  kind: 'h2h',
  virtual: true,
  pair,
  file: `head-to-head/${pair.slug}/index.html`,
  path: `/head-to-head/${pair.slug}/`,
  // Short rivalries stay for readers but out of search engines (see H2H_INDEX_MIN_SETS).
  ...(pair.sets < H2H_INDEX_MIN_SETS ? { noindex: true } : {}),
  parent: { name: 'Players', path: '/players/' },
  title: seoTitle(
    `${pair.a.name} vs ${pair.b.name}: Head-to-Head Record & Stats`,
    `${pair.a.name} vs ${pair.b.name}: Head-to-Head Record`,
    `${pair.a.name} vs ${pair.b.name} Head-to-Head`,
  ),
  description: clip(
    `${h2hSummary(pair, GAMES)} Compare their career records, event wins and top-8 finishes.`,
    170,
  ),
  heading: `${pair.a.name} vs ${pair.b.name}`,
  type: 'WebPage',
  lastmod: [pair.a.career?.updatedAt, pair.b.career?.updatedAt].filter(Boolean).sort().at(-1),
});

/** The year of the site's data, for titles that should look current. */
const DATA_YEAR = new Date(loadSiteData().meta?.updatedAt ?? Date.now()).getUTCFullYear();

/**
 * Character page titles in searchers' words ("best Dragunov players"), with the year:
 * "Best Dragunov Players in Tekken 8 (2026) & Pick Rate".
 */
export function characterTitle(c, game, year = DATA_YEAR) {
  // The name people type: "Guilty Gear Strive", "Fatal Fury" (not "FF CotW").
  const name = game.name.replace(/\s-(\S+)-/, ' $1').replace(/:.*$/, '');
  return seoTitle(
    `Best ${c.name} Players in ${name} (${year}) & Pick Rate`,
    `Best ${c.name} Players in ${name} (${year})`,
  );
}

/** One page per character with enough players: /characters/<game>/<character>/. */
export const characterPage = (c) => {
  const game = GAMES.find((g) => g.id === c.gameId);
  return {
    id: `character-${c.gameId}-${c.slug}`,
    kind: 'character',
    virtual: true,
    character: c,
    game,
    file: `${c.path.slice(1)}index.html`,
    path: c.path,
    parent: { name: 'Characters', path: '/characters/' },
    title: characterTitle(c, game),
    description: clip(characterSummary(c, GAMES), 170),
    heading: `${c.name}`,
    type: 'WebPage',
  };
};

/** "December 2026": the month a tier list's data runs to. */
export const tierMonth = (until) =>
  new Date(`${until}T00:00:00Z`).toLocaleString('en-GB', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/**
 * Tier list titles in searchers' words, with the month so results look current
 * ("Guilty Gear Strive", not "-Strive-").
 */
export function tierTitle(game, list) {
  // The full name even if the brand has to go: people search "fatal fury city of the
  // wolves tier list", not "FF CotW".
  const name = game.name.replace(/\s-(\S+)-/, ' $1').replace(':', '');
  const month = list.until ? ` (${tierMonth(list.until)})` : '';
  return seoTitle(`${name} Tier List${month}: Tournament Results`, `${name} Tier List${month}`);
}

/** One tournament tier list page per game: /tier-list/<game>/. */
export const tierPage = ({ game, list }) => ({
  id: `tier-${game.id}`,
  kind: 'tier',
  virtual: true,
  game,
  tier: list,
  nav: `${game.short} tier list`,
  file: `tier-list/${game.id}/index.html`,
  path: `/tier-list/${game.id}/`,
  parent: { name: 'Tier lists', path: '/tier-list/' },
  title: tierTitle(game, list),
  description: clip(tierSummary(list, game), 170),
  heading: `${game.name} tier list`,
  type: 'WebPage',
  lastmod: list.until,
});

/** One page per author: /authors/<slug>/. */
export const AUTHORS = loadAuthors();
const authorPage = (author) => ({
  id: `author-${author.slug}`,
  kind: 'author',
  virtual: true,
  author,
  file: `${authorPath(author).slice(1)}index.html`,
  path: authorPath(author),
  parent: { name: 'About', path: '/about/' },
  title: `${author.name}: Fighting Game Esports News | ${SITE_NAME}`,
  description: clip(author.bio, 170),
  heading: author.name,
  type: 'ProfilePage',
  // An author with no posts would be an empty profile page: keep it reachable, but out of
  // search and the sitemap until a post carries the byline.
  ...(POSTS.some((p) => p.author === author.name) ? {} : { noindex: true }),
});

/** One power rankings page per game: /power-rankings/<game>/. */
const powerPage = ({ game, pr }) => ({
  id: `power-${game.id}`,
  kind: 'power',
  virtual: true,
  game,
  pr,
  nav: `${game.short} power rankings`,
  file: `power-rankings/${game.id}/index.html`,
  path: `/power-rankings/${game.id}/`,
  parent: { name: 'Power rankings', path: '/power-rankings/' },
  title: seoTitle(
    `${game.name} Power Rankings: Best Players Right Now`,
    `${game.name} Power Rankings`,
    `${game.short} Power Rankings`,
  ),
  description: clip(powerSummary(pr, game, rankedName), 170),
  heading: `${game.name} power rankings`,
  type: 'WebPage',
  lastmod: pr.until,
});

export const GAMES = loadGames();
const PLAYER_INDEX = buildPlayerIndex(loadSiteData());
export const PLAYERS = notablePlayers(PLAYER_INDEX);
export const H2H_PAIRS = h2hPairs(PLAYER_INDEX);
// Tournament tier lists and power rankings, from the committed start.gg history of every
// profiled player (plus the hand-checked brackets for the rankings).
const CAREER_CACHES = readCaches();
// Year-by-year set history for each head-to-head page, only where it adds up to the same
// total as the page's scoreboard (the two come from data refreshed at different times).
{
  const histories = pairHistories(CAREER_CACHES, PLAYER_INDEX, H2H_PAIRS);
  for (const pair of H2H_PAIRS) {
    const h = histories.get(pair.slug);
    if (h && h.sets === pair.sets) pair.history = h;
  }
}
export const TIER_LISTS = GAMES.map((game) => ({
  game,
  list: tierList(CAREER_CACHES, currentTitle(game)),
}));
/** Profiled player for a start.gg player id (power rankings link and name players). */
export const playerByStartggId = (() => {
  const map = new Map(
    PLAYERS.filter((p) => p.career?.startggPlayerId).map((p) => [
      String(p.career.startggPlayerId),
      p,
    ]),
  );
  return (id) => map.get(String(id)) ?? null;
})();
export const POWER_RANKINGS = (() => {
  const brackets = loadSiteData().brackets ?? [];
  const idForName = (name) => {
    const id = PLAYER_INDEX.find(name)?.career?.startggPlayerId;
    return id ? String(id) : null;
  };
  return GAMES.map((game) => ({
    game,
    pr: powerRankings(CAREER_CACHES, currentTitle(game), {
      curated: brackets.filter((b) => [].concat(b.game).includes(game.id)),
      idForName,
    }),
  }));
})();
const rankedName = (r) => playerByStartggId(r.playerId)?.name ?? r.name;
/** A player's place in a game's power rankings (top SHOWN only, as on the site), or null. */
export function powerRankOf(gameId, name) {
  const rows = POWER_RANKINGS.find((x) => x.game.id === gameId)?.pr.rows ?? [];
  const k = String(name ?? '').toLowerCase();
  return rows.find((r) => r.rank <= SHOWN && rankedName(r).toLowerCase() === k)?.rank ?? null;
}
export const COUNTRIES = countryGroups(PLAYERS, GAMES, POWER_RANKINGS);
const countryPage = (c) => ({
  id: `country-${c.slug}`,
  kind: 'country',
  virtual: true,
  country: c,
  file: `${c.path.slice(1)}index.html`,
  path: c.path,
  parent: { name: 'Countries', path: '/countries/' },
  title: seoTitle(
    `Best ${c.name} Fighting Game Players: Tekken, SF6 & More`,
    `Best Fighting Game Players from ${c.name}`,
    `${c.name} Fighting Game Players`,
  ),
  description: clip(countrySummary(c), 170),
  heading: `${c.name}'s best fighting game players`,
  type: 'CollectionPage',
});
export const CHARACTER_PAGES = characterPages(
  PLAYER_INDEX,
  GAMES.map((g) => g.id),
);
// Blog posts and event guides link the first mention of each player and character that has
// a page.
const linkable = { players: PLAYERS, characters: CHARACTER_PAGES };
export const POSTS = loadPosts(
  GAMES.map((g) => g.id),
  undefined,
  linkable,
);
export const EVENTS = loadEvents(
  GAMES.map((g) => g.id),
  undefined,
  linkable,
);
/** One patch notes hub per game with a patch post: /patch-notes/<game>/. */
export const PATCH_HUBS = patchHubs(POSTS, GAMES);
const patchPage = (hub) => ({
  id: `patch-${hub.game.id}`,
  kind: 'patch',
  virtual: true,
  hub,
  game: hub.game,
  file: `${patchPath(hub.game).slice(1)}index.html`,
  path: patchPath(hub.game),
  parent: { name: 'Patch notes', path: '/patch-notes/' },
  title: seoTitle(hubTitle(hub), `${searchName(hub.game)} Patch Notes`),
  description: clip(hubSummary(hub), 170),
  heading: `${hub.game.name} patch notes`,
  type: 'CollectionPage',
  lastmod: hubLastmod(hub),
});
/** GGST move list index: /move-lists/guilty-gear-strive/ (real file; lists every move list post). */
export const MOVE_LIST_POSTS = moveListPosts(POSTS);
const moveListPage = {
  id: 'move-lists-ggst',
  kind: 'move-lists',
  game: GAMES.find((g) => g.id === MOVE_LIST_GAME),
  file: `${MOVE_LIST_PATH.slice(1)}index.html`,
  path: MOVE_LIST_PATH,
  parent: { name: 'Guilty Gear -Strive-', path: `/games/${MOVE_LIST_GAME}/` },
  title: seoTitle('GGST Move Lists 2026: Specials, Overdrives & NEXUS Inputs'),
  description: clip(moveListSummary(MOVE_LIST_POSTS), 170),
  heading: 'GGST move lists',
  type: 'CollectionPage',
  lastmod: moveListLastmod(MOVE_LIST_POSTS),
};
export const PAGES = [
  ...STATIC_PAGES,
  ...(MOVE_LIST_POSTS.length ? [moveListPage] : []),
  ...GAMES.map(gamePage),
  ...PLAYERS.map((p) => playerPage(p, GAMES)),
  ...POSTS.map(postPage),
  ...EVENTS.map(eventPage),
  ...H2H_PAIRS.map(h2hPage),
  ...CHARACTER_PAGES.map(characterPage),
  ...TIER_LISTS.map(tierPage),
  ...POWER_RANKINGS.map(powerPage),
  ...AUTHORS.map(authorPage),
  ...COUNTRIES.map(countryPage),
  ...PATCH_HUBS.map(patchPage),
];

export const pageById = (id) => PAGES.find((p) => p.id === id);

export const indexablePages = () => PAGES.filter((p) => !p.noindex);
