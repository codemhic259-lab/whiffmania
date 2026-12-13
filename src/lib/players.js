/**
 * Player index derived from the site's data.
 *
 * Players are not a hand-maintained list: anyone appearing in a points race, bracket,
 * match, interview or news story is collected here, with different spellings of the
 * same name merged ("ATIF", "Atif" and start.gg's "Falcons | ATIF" are one player).
 * Optional curated details (aliases, licensed photos) come from src/data/players.json.
 *
 * Pure functions (no DOM), shared by the browser and the build.
 */

/** Identity key: case-, accent-, space- and punctuation-insensitive. */
export const playerKey = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/** URL slug for a display name ("M. Zubair" → "m-zubair"). */
export const slugify = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

const isForGame = (item, id) => [].concat(item?.game ?? []).includes(id);
const firstGame = (item) => [].concat(item?.game ?? [])[0];

/** Where a spelling came from; higher = more trusted for the display name. */
const SPELLING_WEIGHT = {
  curated: 100,
  rankings: 50,
  league: 45,
  qualifier: 44,
  interview: 40,
  match: 30,
  bracket: 20,
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Build the player index.
 * @param {{ games?: Array, rankings?: Record<string, any>, brackets?: Array, matches?: Array,
 *   interviews?: Array, news?: Array, players?: Array, leagues?: Array,
 *   qualifiers?: Array }} data  site-wide (unscoped) datasets
 * @returns {{ list: Array, byKey: Map<string, any>, bySlug: Map<string, any>, find: (name: string) => any }}
 */
export function buildPlayerIndex(data) {
  const curated = data.players ?? [];
  const aliasToKey = new Map();
  for (const c of curated) {
    const key = playerKey(c.name);
    aliasToKey.set(key, key);
    for (const a of c.aliases ?? []) aliasToKey.set(playerKey(a), key);
  }
  const canonical = (name) => {
    const k = playerKey(name);
    return k ? (aliasToKey.get(k) ?? k) : null;
  };

  const records = new Map();
  const get = (name, source) => {
    const key = canonical(name);
    if (!key) return null;
    if (!records.has(key)) {
      records.set(key, {
        key,
        spellings: new Map(),
        teams: [],
        games: new Set(),
        characters: new Map(),
        rankings: [],
        placements: [],
        matches: [],
        quotes: [],
        leagues: [],
        qualifications: [],
        news: [],
      });
    }
    const r = records.get(key);
    const clean = String(name).trim();
    r.spellings.set(clean, (r.spellings.get(clean) ?? 0) + (SPELLING_WEIGHT[source] ?? 1));
    return r;
  };
  const addChars = (r, chars) => {
    for (const c of chars ?? []) r.characters.set(c, (r.characters.get(c) ?? 0) + 1);
  };

  for (const c of curated) get(c.name, 'curated');

  // Points races
  for (const [gameId, board] of Object.entries(data.rankings ?? {})) {
    for (const s of board?.standings ?? []) {
      const r = get(s.player, 'rankings');
      if (!r) continue;
      r.games.add(gameId);
      if (s.team) r.teams.push({ team: s.team, at: board.asOf ?? '' });
      r.rankings.push({
        game: gameId,
        title: board.title,
        rank: s.rank,
        points: s.points,
        asOf: board.asOf,
        source: board.source,
      });
    }
  }

  // Bracket placements and champions
  for (const b of data.brackets ?? []) {
    const gameId = firstGame(b);
    for (const p of b.placements ?? []) {
      const r = get(p.player, 'bracket');
      if (!r) continue;
      r.games.add(gameId);
      if (p.team) r.teams.push({ team: p.team, at: b.sortDate ?? '' });
      addChars(r, p.characters);
      r.placements.push({
        game: gameId,
        bracketId: b.id,
        event: b.event,
        place: p.place,
        characters: p.characters ?? [],
        team: p.team ?? null,
        dateLabel: b.dateLabel,
        sortDate: b.sortDate ?? '',
        entrants: Number.isInteger(b.entrants) ? b.entrants : null,
        source: b.source,
      });
    }
  }

  // Match results
  for (const m of data.matches ?? []) {
    const gameId = firstGame(m);
    for (const [me, them] of [
      [m.p1, m.p2],
      [m.p2, m.p1],
    ]) {
      const r = get(me.name, 'match');
      if (!r) continue;
      r.games.add(gameId);
      if (me.team) r.teams.push({ team: me.team, at: m.playedOn ?? '' });
      addChars(r, me.characters);
      r.matches.push({ ...m, won: me.score > them.score, opponent: them.name });
    }
  }

  // Team leagues: every player on a region's qualified team (e.g. a Street Fighter League
  // regional champion heading to the World Championship).
  for (const league of data.leagues ?? []) {
    for (const region of league.regions ?? []) {
      if (region.status !== 'champion' || !region.team) continue;
      for (const name of region.players ?? []) {
        const r = get(name, 'league');
        if (!r) continue;
        r.games.add(league.game);
        r.leagues.push({
          id: league.id,
          league: league.name,
          game: league.game,
          region: region.region,
          team: region.team,
          teammates: (region.players ?? []).filter((n) => n !== name),
          result: region.result,
          source: region.source ?? null,
          guide: league.worldChampionship?.guide ?? null,
        });
      }
    }
  }

  // World finals qualifiers (e.g. Capcom Cup 13): each player's sourced route in.
  for (const q of data.qualifiers ?? []) {
    for (const entry of q.players ?? []) {
      const r = get(entry.name, 'qualifier');
      if (!r) continue;
      r.games.add(q.game);
      r.qualifications.push({
        id: q.id,
        event: q.event,
        game: q.game,
        via: entry.via,
        source: entry.source ?? null,
        guide: q.guide ?? null,
      });
    }
  }

  // Interviews
  for (const iv of data.interviews ?? []) {
    const r = get(iv.player, 'interview');
    if (!r) continue;
    r.games.add(firstGame(iv));
    r.quotes.push(iv);
  }

  // start.gg profile data (fetched at build time for profiled players)
  const startgg = new Map();
  // Full start.gg data on profile pages; the slim version (name, country, record) elsewhere.
  const startggList = data.playersStartgg?.length
    ? data.playersStartgg
    : (data.playersStartggLite ?? []);
  for (const sg of startggList) {
    const key = canonical(sg?.key || sg?.name);
    if (key && !startgg.has(key)) startgg.set(key, sg);
  }
  const careers = new Map();
  for (const c of data.playersCareers ?? []) {
    const key = canonical(c?.key || c?.name);
    if (key && !careers.has(key)) careers.set(key, c);
  }

  // Finalise: display name, team, slug, characters, notability
  const list = [];
  const usedSlugs = new Set();
  for (const r of records.values()) {
    const c = curated.find((x) => playerKey(x.name) === r.key);
    const name = c?.name ?? [...r.spellings.entries()].sort((a, b) => b[1] - a[1])[0][0];
    const team =
      c?.team ??
      [...r.teams].sort((a, b) => String(b.at).localeCompare(String(a.at)))[0]?.team ??
      null;
    let slug = c?.slug ?? (slugify(name) || `player-${r.key}`);
    if (usedSlugs.has(slug)) slug = `${slug}-${[...r.games][0] ?? 'fgc'}`;
    usedSlugs.add(slug);

    r.placements.sort((a, b) => String(b.sortDate).localeCompare(String(a.sortDate)));
    r.matches.sort((a, b) => String(b.playedOn).localeCompare(String(a.playedOn)));
    const titles = r.placements.filter((p) => p.place === '1');

    const sg = startgg.get(r.key);
    const player = {
      key: r.key,
      slug,
      name,
      aliases: [...r.spellings.keys()].filter((s) => s !== name),
      team,
      // Curated (sourced) country first; start.gg profile country as a fallback.
      country: c?.country ?? sg?.country ?? null,
      photo: c?.photo ?? null,
      games: [...r.games].filter(Boolean),
      characters: [...r.characters.entries()].sort((a, b) => b[1] - a[1]).map(([ch]) => ch),
      rankings: r.rankings.sort((a, b) => a.rank - b.rank),
      placements: r.placements,
      titles,
      matches: r.matches,
      quotes: r.quotes,
      leagues: r.leagues,
      qualifications: r.qualifications,
      news: [],
      startgg: sg
        ? {
            profileUrl: sg.profileUrl ?? null,
            since: sg.since ?? null,
            socials: sg.socials ?? [],
            recentResults: sg.recentResults ?? [],
            record: sg.record ?? null,
            h2h: sg.h2h ?? [],
            characters: sg.characters ?? [],
          }
        : null,
      // Whole start.gg career (present only when the career dataset was loaded).
      career: careers.get(r.key) ?? null,
    };
    // Notable = enough real content for a useful page (curated details alone are not enough):
    // a ranking, a title, a quote, a team league qualification, a world finals qualification,
    // two top-8 finishes, or one top 8 at a major.
    player.notable =
      player.rankings.length > 0 ||
      player.leagues.length > 0 ||
      player.qualifications.length > 0 ||
      titles.length > 0 ||
      player.quotes.length > 0 ||
      player.placements.length >= 2 ||
      player.placements.some((x) => (x.entrants ?? 0) >= MAJOR_ENTRANTS);
    player.score =
      player.rankings.reduce((n, x) => n + 100 - x.rank, 0) +
      titles.length * 40 +
      player.placements.length * 5 +
      player.quotes.length * 10 +
      player.leagues.length * 15 +
      player.qualifications.length * 15;
    list.push(player);
  }

  // News that names the player (whole-word match on names of 4+ characters).
  for (const p of list) {
    const names = [p.name, ...p.aliases].filter((n) => n.length >= 4);
    if (!names.length) continue;
    const re = new RegExp(
      `(^|[^\\p{L}\\p{N}])(${names.map(escapeRe).join('|')})(?=$|[^\\p{L}\\p{N}])`,
      'u',
    );
    p.news = (data.news ?? []).filter((a) => re.test(`${a.title} ${a.summary}`));
  }

  list.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const byKey = new Map(list.map((p) => [p.key, p]));
  const bySlug = new Map(list.map((p) => [p.slug, p]));
  return {
    list,
    byKey,
    bySlug,
    /** Look up a player by any spelling (including start.gg team-tagged names). */
    find: (name) =>
      byKey.get(
        canonical(
          String(name ?? '')
            .split('|')
            .pop(),
        ),
      ) ?? null,
  };
}

/**
 * A top 8 at an event this size or bigger earns a profile on its own. 200 rather than the
 * usual 256 because smaller scenes (Fatal Fury, Guilty Gear) run majors of 200–250 players.
 */
export const MAJOR_ENTRANTS = 200;

/** Datasets the player index is built from. */
export const PLAYER_NEEDS = [
  'games',
  'rankings',
  'brackets',
  'matches',
  'interviews',
  'news',
  'players',
  'playersStartggLite',
  'leagues',
  'qualifiers',
];

/** Profile sections also need the full start.gg data (results, head-to-head, socials). */
export const PROFILE_NEEDS = [...PLAYER_NEEDS, 'playersStartgg'];

/** "Street Fighter League 2026 Americas champion with 2GAME" (for one-line facts). */
export const leagueFact = (l) => `${l.league} ${l.region} champion with ${l.team}`;

/** "Qualified for Capcom Cup 13: Capcom Cup 12 champion" (for one-line facts). */
export const qualificationFact = (q) => `Qualified for ${q.event}: ${q.via}`;

export const notablePlayers = (index) => index.list.filter((p) => p.notable);

/** Players of one game (for game-scoped lists). */
export const playersForGame = (index, gameId) =>
  notablePlayers(index).filter((p) => p.games.includes(gameId));

export { isForGame };
