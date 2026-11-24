/**
 * Pure transforms for start.gg player data (no I/O, unit-tested).
 * Turns raw GraphQL responses into the compact shape stored in
 * src/data/players.startgg.json and merged into player profiles.
 */
import { playerKey } from '../../src/lib/players.js';
import { splitTag } from './transform.js';

const str = (v) => (typeof v === 'string' ? v.trim() : '');

// Region codes Intl knows that are not current ISO 3166-1 country codes.
const NOT_ISO = new Set(
  'AC AN BU CP CQ CS DD DG DY EA EU EZ FX HV IC NH QO RH SU TA TP UK UN VD XA XB YD YU ZR ZZ'.split(
    ' ',
  ),
);

let nameToCode;
/** "Pakistan" → "PK" (start.gg stores country names; flags use ISO codes). */
export function countryCode(name) {
  const n = str(name).toLowerCase();
  if (!n) return null;
  if (!nameToCode) {
    nameToCode = new Map();
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    const A = 65;
    for (let i = 0; i < 26; i++) {
      for (let j = 0; j < 26; j++) {
        const code = String.fromCharCode(A + i, A + j);
        let label;
        try {
          label = names.of(code);
        } catch {
          continue;
        }
        // Skip reserved and withdrawn codes (UK, DD, CS, …): they share a name with the
        // real ISO code (United Kingdom = GB) and have no flag file.
        if (NOT_ISO.has(code)) continue;
        if (label && label !== code) nameToCode.set(label.toLowerCase(), code);
      }
    }
    // Common spellings that differ from CLDR's English names.
    for (const [alias, code] of [
      ['united states of america', 'US'],
      ['usa', 'US'],
      ['korea, republic of', 'KR'],
      ['republic of korea', 'KR'],
      ['korea', 'KR'],
      ['uk', 'GB'],
      ['great britain', 'GB'],
    ]) {
      nameToCode.set(alias, code);
    }
  }
  return nameToCode.get(n) ?? null;
}

const SOCIAL_LABEL = { TWITTER: 'X', TWITCH: 'Twitch' };

/** Public social links a user connected on start.gg (https only). */
export function socialsOf(user) {
  return (user?.authorizations ?? [])
    .filter((a) => SOCIAL_LABEL[a?.type] && str(a?.externalUsername))
    .map((a) => {
      const handle = str(a.externalUsername);
      const url =
        a.type === 'TWITTER'
          ? `https://x.com/${encodeURIComponent(handle)}`
          : `https://www.twitch.tv/${encodeURIComponent(handle.toLowerCase())}`;
      return { type: SOCIAL_LABEL[a.type], handle, url };
    });
}

/**
 * Players in an event's top 8, with their start.gg ids and profile details.
 * @returns {Array<{ key, name, playerId, prefix, userSlug, country, socials, game, videogameId }>}
 */
export function entrantPlayers(event, config) {
  return (event?.standings?.nodes ?? []).flatMap((node) => {
    const participants = node?.entrant?.participants ?? [];
    if (participants.length !== 1) return []; // singles only
    const p = participants[0];
    if (!p?.player?.id) return [];
    const name = splitTag(node.entrant.name).player || str(p.player.gamerTag);
    return [
      {
        key: playerKey(name),
        name,
        playerId: String(p.player.id),
        prefix: str(p.player.prefix) || null,
        userSlug: str(p.user?.slug) || null,
        country: countryCode(p.user?.location?.country),
        socials: socialsOf(p.user),
        game: config.game,
        placement: Number.isInteger(node.placement) ? node.placement : null,
        videogameId: event.videogame?.id ? String(event.videogame.id) : null,
      },
    ];
  });
}

const dateOf = (unix) =>
  Number.isFinite(unix) ? new Date(unix * 1000).toISOString().slice(0, 10) : null;

const scoreOf = (slot) => slot?.standing?.stats?.score?.value;
const hasPlayer = (slot, playerId) =>
  (slot?.entrant?.participants ?? []).some((p) => String(p?.player?.id) === String(playerId));

/**
 * Summarise one player's start.gg data.
 * @param {object} args
 * @param {string} args.playerId
 * @param {Array} args.standings  player.recentStandings
 * @param {Array} args.sets       player.sets.nodes (with slots and scores)
 * @param {Array} args.charSets   player.sets.nodes (with games/selections)
 * @param {Map<string, string>} args.gameByVideogame  start.gg videogame id → our game id
 * @param {Set<string>} args.notableKeys  playerKey()s of players with profiles (for head-to-head)
 */
export function summarisePlayer({
  playerId,
  standings = [],
  sets = [],
  charSets = [],
  gameByVideogame = new Map(),
  notableKeys = new Set(),
}) {
  // Recent results, newest first, only for games the site covers.
  const recentResults = standings
    .map((s) => {
      const e = s?.entrant?.event;
      const game = gameByVideogame.get(String(e?.videogame?.id));
      if (!e || !game || !Number.isInteger(s.placement)) return null;
      return {
        game,
        tournament: str(e.tournament?.name) || null,
        event: str(e.name) || null,
        date: dateOf(e.startAt),
        placement: s.placement,
        entrants: Number.isInteger(e.numEntrants) ? e.numEntrants : null,
        online: Boolean(e.isOnline),
        url: str(e.slug) ? `https://www.start.gg/${str(e.slug)}` : null,
      };
    })
    .filter(Boolean)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));

  // Set record and head-to-head against other profiled players.
  let wins = 0;
  let losses = 0;
  const h2h = new Map();
  for (const set of sets) {
    const game = gameByVideogame.get(String(set?.event?.videogame?.id));
    if (!game || set?.winnerId === null || set?.winnerId === undefined) continue;
    const slots = set.slots ?? [];
    if (slots.length !== 2) continue;
    const mine = slots.find((s) => hasPlayer(s, playerId));
    const theirs = slots.find((s) => s !== mine);
    if (!mine || !theirs?.entrant) continue;
    // Skip disqualifications / forfeits (score -1).
    if ([scoreOf(mine), scoreOf(theirs)].some((v) => typeof v === 'number' && v < 0)) continue;
    const won = String(set.winnerId) === String(mine.entrant.id);
    if (won) wins += 1;
    else losses += 1;

    const opp = theirs.entrant.participants?.[0]?.player?.gamerTag;
    const key = playerKey(opp);
    if (opp && notableKeys.has(key)) {
      const row = h2h.get(key) ?? { opponent: str(opp), wins: 0, losses: 0 };
      if (won) row.wins += 1;
      else row.losses += 1;
      h2h.set(key, row);
    }
  }

  // Characters picked, counted per game played, and per title: Terry and Mai, for example,
  // are in both Street Fighter 6 and Fatal Fury. Sets from games the site doesn't cover
  // are skipped; older data without the set's game keeps game: undefined.
  const chars = new Map();
  for (const set of charSets) {
    const videogame = set?.event?.videogame?.id;
    const game = videogame === undefined ? undefined : gameByVideogame.get(String(videogame));
    if (videogame !== undefined && !game) continue;
    const mine = (set?.slots ?? []).find((s) => hasPlayer(s, playerId));
    const entrantId = mine?.entrant?.id;
    if (!entrantId) continue;
    for (const g of set.games ?? []) {
      for (const sel of g?.selections ?? []) {
        if (String(sel?.entrant?.id) !== String(entrantId)) continue;
        const name = str(sel?.character?.name);
        if (!name) continue;
        const key = `${game ?? ''}|${name}`;
        const row = chars.get(key) ?? { name, games: 0, ...(game ? { game } : {}) };
        row.games += 1;
        chars.set(key, row);
      }
    }
  }

  return {
    recentResults,
    record: wins + losses > 0 ? { wins, losses } : null,
    h2h: [...h2h.values()].sort(
      (a, b) => b.wins + b.losses - (a.wins + a.losses) || a.opponent.localeCompare(b.opponent),
    ),
    characters: [...chars.values()].sort((a, b) => b.games - a.games),
  };
}
