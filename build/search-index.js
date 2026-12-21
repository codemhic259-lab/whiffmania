/**
 * Builds /search-index.json: one small entry per indexable page plus every news story,
 * for the in-browser site search (src/lib/search.js, src/sections/search.js).
 * URLs are site paths, so the file needs no site URL and works on every deployment.
 */
import { PAGES, indexablePages } from './pages.js';
import { loadBuildData, loadLeagues } from './data.js';

const KIND = {
  game: 'Game',
  player: 'Player',
  post: 'Blog',
  event: 'Event guide',
  h2h: 'Head-to-head',
  character: 'Character',
};

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v));

export function buildSearchIndex(
  // Every head-to-head page stays searchable on the site, even those kept out of Google.
  pages = [...indexablePages(), ...PAGES.filter((p) => p.kind === 'h2h' && p.noindex)],
  data = loadBuildData(),
  leagues = loadLeagues(),
) {
  // Team leagues shown on a game hub: league name and qualified teams.
  const leagueWords = (gameId) =>
    leagues
      .filter((l) => l.game === gameId)
      .flatMap((l) => [l.name, ...l.regions.map((r) => r.team)])
      .filter(Boolean)
      .join(' ');
  const games = data.games ?? [];
  const gameName = (id) => games.find((g) => g.id === id);
  const gameWords = (ids) =>
    ids
      .map(gameName)
      .filter(Boolean)
      .map((g) => `${g.name} ${g.short}`)
      .join(' ');

  const pageEntries = pages
    .filter((p) => p.id !== 'home' && p.id !== 'search')
    .map((p) => {
      const kind = KIND[p.kind] ?? 'Page';
      if (p.kind === 'player') {
        const pl = p.player;
        return clean({
          t: pl.name,
          d: p.description,
          u: p.path,
          k: kind,
          g: pl.games[0],
          w: [...pl.aliases, pl.team, ...pl.characters.slice(0, 3), gameWords(pl.games)].join(' '),
        });
      }
      const game = p.game?.id ?? p.post?.game ?? p.event?.game;
      // Players linked in an article, so searching a name finds the posts about them.
      const html = p.post?.html ?? p.event?.html ?? '';
      const mentioned = [
        ...new Set([...html.matchAll(/href="\/players\/[^"]+">([^<]+)</g)].map((m) => m[1])),
      ];
      return clean({
        t: p.post?.title ?? p.event?.title ?? p.game?.name ?? p.heading,
        d: p.description,
        u: p.path,
        k: kind,
        g: game,
        w: [
          game && gameWords([game]),
          p.game?.circuit,
          p.game && leagueWords(p.game.id),
          p.pair && `${p.pair.a.name} ${p.pair.b.name} head to head versus rivalry`,
          ...mentioned,
        ]
          .filter(Boolean)
          .join(' '),
        at: p.post?.publishedAt ?? p.event?.updatedAt,
      });
    });

  const newsEntries = (data.news ?? []).map((n) =>
    clean({
      t: n.title,
      d: n.summary,
      u: `/news/#${n.id}`,
      k: 'News',
      g: n.game,
      w: [n.source?.name, n.category, n.game && gameWords([n.game])].filter(Boolean).join(' '),
      at: n.publishedAt,
    }),
  );

  return [...pageEntries, ...newsEntries];
}

/** Emits search-index.json in builds and serves it from the dev server. */
export function searchIndex() {
  return {
    name: 'whiffmania-search-index',
    configureServer(server) {
      server.middlewares.use('/search-index.json', (_req, res) => {
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify(buildSearchIndex()));
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'search-index.json',
        source: JSON.stringify(buildSearchIndex()),
      });
    },
  };
}
