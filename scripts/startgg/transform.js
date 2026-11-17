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

/** Section a set belongs to, based on start.gg's signed round numbers. */
function sectionOf(set) {
  const text = str(set.fullRoundText).toLowerCase();
  if (text.startsWith('grand final')) return 'Grand Final';
  return set.round < 0 ? 'Losers side' : 'Winners side';
}

/**
 * Builds bracket sections from the sets of the event's final phase, keeping only sets
 * where both players finished in the top cut (i.e. the top-cut bracket itself).
 */
export function buildSections(sets, topCutNames) {
  const valid = sets.filter((set) => {
    const [a, b] = set.slots ?? [];
    const names = [str(a?.entrant?.name), str(b?.entrant?.name)];
    const scores = [scoreOf(a), scoreOf(b)];
    return (
      names.every((n) => n && topCutNames.has(n)) &&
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
      p1: str(a.entrant.name),
      p2: str(b.entrant.name),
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

/**
 * @param {object} event  `event` object from the start.gg query
 * @param {{ id: string, slug: string, tier?: string }} config
 */
export function toBracket(event, config) {
  if (!event || typeof event !== 'object') throw new Error(`No event data for ${config.slug}`);

  const placements = (event.standings?.nodes ?? [])
    .filter((n) => Number.isInteger(n?.placement) && str(n?.entrant?.name))
    .sort((a, b) => a.placement - b.placement)
    .map((n) => ({ place: String(n.placement), player: str(n.entrant.name), team: null }));

  // Only use sets from the last phase (the top cut), not pools.
  const sets = event.sets?.nodes ?? [];
  const lastPhase = Math.max(...sets.map((s) => s?.phaseGroup?.phase?.phaseOrder ?? 0), 0);
  const finalPhaseSets = sets.filter((s) => (s?.phaseGroup?.phase?.phaseOrder ?? 0) === lastPhase);

  const tournament = event.tournament ?? {};
  const location = [str(tournament.city), str(tournament.countryCode)].filter(Boolean).join(', ');
  const name = str(tournament.name) || str(event.name);

  return {
    id: config.id,
    event: name,
    tier: config.tier,
    location: location || undefined,
    dateLabel: dateLabelFromUnix(event.startAt),
    entrants: Number.isInteger(event.numEntrants) ? event.numEntrants : undefined,
    champion: placements.find((p) => p.place === '1')?.player,
    source: { name: 'start.gg', url: `https://www.start.gg/${config.slug}` },
    sections: buildSections(finalPhaseSets, new Set(placements.map((p) => p.player))),
    placements,
  };
}
