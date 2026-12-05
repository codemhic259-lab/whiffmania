/**
 * Pure transforms from start.gg GraphQL responses to the site's bracket schema
 * (see src/data/brackets.json). Kept free of I/O so it can be unit tested.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const str = (v) => (typeof v === 'string' ? v.trim() : '');

/** start.gg timestamps are unix seconds. */
export function dateLabelFromUnix(seconds) {
  if (!Number.isFinite(seconds)) return undefined;
  const d = new Date(seconds * 1000);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

const scoreOf = (slot) => slot?.standing?.stats?.score?.value;

/**
 * start.gg entrant names carry sponsor tags: "VIT | JeonDDing", "TM | RB | Arslan Ash".
 * The last segment is the player; anything before it is the team.
 */
export function splitTag(name) {
  const parts = str(name)
    .split('|')
    .map((p) => p.trim())
    .filter(Boolean);
  const player = parts.pop() ?? '';
  return { player, team: parts.length ? parts.join(' | ') : null };
}

const playerOf = (name) => splitTag(name).player;

const nameKey = (name) =>
  String(name ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

/**
 * Display names as the site writes them. start.gg shows tags exactly as each player typed
 * them ("ATIF", "MulGold"); when a name matches a known player (profiles, aliases,
 * leaderboards) ignoring case and punctuation, use the site's spelling. Unknown names are
 * left as they are.
 * @param {Array<string | { name: string, aliases?: string[] }>} known
 */
export function displayNames(known = []) {
  const byKey = new Map();
  for (const k of known) {
    const name = typeof k === 'string' ? k : k?.name;
    if (!name) continue;
    for (const alias of [name, ...(typeof k === 'object' ? (k.aliases ?? []) : [])]) {
      const key = nameKey(alias);
      if (key && !byKey.has(key)) byKey.set(key, name);
    }
  }
  return (name) => byKey.get(nameKey(name)) ?? name;
}

/** Section a set belongs to, based on start.gg's signed round numbers. */
function sectionOf(set) {
  const text = str(set.fullRoundText).toLowerCase();
  if (text.startsWith('grand final')) return 'Grand Final';
  return set.round < 0 ? 'Losers side' : 'Winners side';
}

/**
 * Builds bracket sections from the sets of the event's final phase, keeping only sets
 * where both players finished in the top cut (i.e. the top-cut bracket itself). With no
 * top cut yet (`topCutNames` null, an event still being played), every finished set counts.
 */
export function buildSections(sets, topCutNames, display = (n) => n) {
  const valid = sets.filter((set) => {
    const [a, b] = set.slots ?? [];
    const names = [str(a?.entrant?.name), str(b?.entrant?.name)];
    const scores = [scoreOf(a), scoreOf(b)];
    return (
      names.every((n) => n && (!topCutNames || topCutNames.has(n))) &&
      scores.every((s) => Number.isInteger(s) && s >= 0) &&
      scores[0] !== scores[1]
    );
  });

  const order = ['Winners side', 'Losers side', 'Grand Final'];
  const sections = new Map(order.map((name) => [name, new Map()]));

  // Earlier rounds first: |round| ascending; grand final before the reset.
  const sorted = [...valid].sort(
    (x, y) => Math.abs(x.round) - Math.abs(y.round) || Number(x.id) - Number(y.id),
  );

  for (const set of sorted) {
    const [a, b] = set.slots;
    const rounds = sections.get(sectionOf(set));
    const roundName = str(set.fullRoundText) || `Round ${set.round}`;
    if (!rounds.has(roundName)) rounds.set(roundName, []);
    rounds.get(roundName).push({
      p1: display(playerOf(a.entrant.name)),
      p2: display(playerOf(b.entrant.name)),
      s1: scoreOf(a),
      s2: scoreOf(b),
    });
  }

  return order
    .map((name) => ({
      name,
      rounds: [...sections.get(name)].map(([roundName, roundSets]) => ({
        name: roundName,
        sets: roundSets,
      })),
    }))
    .filter((section) => section.rounds.length > 0);
}

/** A set with a winner, two players and a real score (no DQs or unreported sets). */
function isFinished(set) {
  const [a, b] = set?.slots ?? [];
  const scores = [scoreOf(a), scoreOf(b)];
  return Boolean(
    set.winnerId !== null &&
    set.winnerId !== undefined &&
    str(a?.entrant?.name) &&
    str(b?.entrant?.name) &&
    scores.every((s) => Number.isInteger(s) && s >= 0) &&
    scores[0] !== scores[1],
  );
}

/**
 * The latest finished sets of an event still being played, newest first (start.gg returns
 * them most recent first): the live blog's "latest results".
 */
export function recentSets(sets, display = (n) => n, limit = 12) {
  return sets
    .filter(isFinished)
    .slice(0, limit)
    .map((set) => {
      const [a, b] = set.slots;
      return {
        round: str(set.fullRoundText) || `Round ${set.round}`,
        p1: display(playerOf(a.entrant.name)),
        p2: display(playerOf(b.entrant.name)),
        s1: scoreOf(a),
        s2: scoreOf(b),
      };
    });
}

/** "Bracket" + "A1" → "Bracket A1"; a phase with a single group is just its name. */
function poolOf(set) {
  const phase = str(set.phaseGroup?.phase?.name);
  const group = str(set.phaseGroup?.displayIdentifier);
  return [phase, group && group !== '1' ? group : ''].filter(Boolean).join(' ') || undefined;
}

/**
 * Finished sets that were played on stream, newest first, with what start.gg records about
 * them: the pool and round, the score, which side of the bracket, and both seeds. The live
 * blog writes each one up.
 */
export function streamedSets(sets, display = (n) => n) {
  return sets
    .filter((set) => set?.stream?.streamName && isFinished(set))
    .map((set) => {
      const [a, b] = set.slots;
      const seed = (slot) => slot.entrant?.initialSeedNum;
      return {
        pool: poolOf(set),
        round: str(set.fullRoundText) || `Round ${set.round}`,
        losersSide: Number(set.round) < 0,
        stream: str(set.stream.streamName),
        p1: display(playerOf(a.entrant.name)),
        p2: display(playerOf(b.entrant.name)),
        s1: scoreOf(a),
        s2: scoreOf(b),
        ...(Number.isInteger(seed(a)) && { seed1: seed(a) }),
        ...(Number.isInteger(seed(b)) && { seed2: seed(b) }),
      };
    });
}

/**
 * @param {object} event  `event` object from the start.gg query
 * @param {{ id: string, slug: string, tier?: string, name?: string }} config  `name`
 *   overrides start.gg's tournament name (e.g. "Thaiger Uppercut 2026" for "TGU 2026")
 * @param {(name: string) => string} [display]  site spelling for player names
 */
export function toBracket(event, config, display = (n) => n) {
  if (!event || typeof event !== 'object') throw new Error(`No event data for ${config.slug}`);

  // While an event is being played, start.gg's standings are provisional, so no champion
  // or placings are shown until it is completed: only the sets played so far.
  const inProgress = Boolean(event.state) && event.state !== 'COMPLETED';
  const standings = (inProgress ? [] : (event.standings?.nodes ?? []))
    .filter((n) => Number.isInteger(n?.placement) && str(n?.entrant?.name))
    .sort((a, b) => a.placement - b.placement);
  const placements = standings.map((n) => {
    const { player, team } = splitTag(n.entrant.name);
    return { place: String(n.placement), player: display(player), team };
  });
  // Sets are matched on the full start.gg names, then displayed without team tags.
  const topCutNames = inProgress ? null : new Set(standings.map((n) => str(n.entrant.name)));

  // Only use sets from the last phase (the top cut), not pools.
  const sets = event.sets?.nodes ?? [];
  const lastPhase = Math.max(...sets.map((s) => s?.phaseGroup?.phase?.phaseOrder ?? 0), 0);
  const finalPhaseSets = sets.filter((s) => (s?.phaseGroup?.phase?.phaseOrder ?? 0) === lastPhase);

  const tournament = event.tournament ?? {};
  const location = [str(tournament.city), str(tournament.countryCode)].filter(Boolean).join(', ');
  const name = str(config.name) || str(tournament.name) || str(event.name);

  return {
    id: config.id,
    game: config.game,
    event: name,
    tier: config.tier,
    location: location || undefined,
    dateLabel: dateLabelFromUnix(event.startAt),
    sortDate: Number.isFinite(event.startAt)
      ? new Date(event.startAt * 1000).toISOString().slice(0, 10)
      : undefined,
    entrants: Number.isInteger(event.numEntrants) ? event.numEntrants : undefined,
    champion: placements.find((p) => p.place === '1')?.player,
    ...(inProgress && {
      inProgress: true,
      recent: recentSets(event.doneSets?.nodes ?? [], display),
    }),
    ...(event.doneSets?.nodes?.some((x) => x?.stream) && {
      streamed: streamedSets(event.doneSets.nodes, display),
    }),
    source: { name: 'start.gg', url: `https://www.start.gg/${config.slug}` },
    sections: buildSections(finalPhaseSets, topCutNames, display),
    placements,
  };
}
