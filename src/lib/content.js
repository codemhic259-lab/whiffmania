/**
 * Answer-first content generated from the data: page summaries and FAQs.
 *
 * Pure functions (no DOM), so the same text is used for the visible page, for the
 * build-time HTML that crawlers and AI engines read, and for structured data. Because it
 * is computed from the datasets, it never drifts out of date with the rest of the page.
 *
 * `data` is either site-wide (rankings keyed by game) or scoped to one game via
 * scopeToGame() (rankings is that game's leaderboard and `data.game` is set).
 */
import { formatNumber, toDate } from './format.js';
import { isForGame } from '../services/prepare.js';

export const SITE_NAME = 'Whiffmania';

const longDate = (value, timeZone = 'UTC') => {
  const d = toDate(value);
  return d
    ? new Intl.DateTimeFormat('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone,
      }).format(d)
    : '';
};

const dayOf = (value, timeZone) => {
  const d = toDate(value);
  return d ? Number(new Intl.DateTimeFormat('en-GB', { day: 'numeric', timeZone }).format(d)) : 0;
};

const list = (items) =>
  items.length <= 1
    ? (items[0] ?? '')
    : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const pts = (s) => `${formatNumber(s.points)} points`;
const withTeam = (s) => (s.team ? `${s.player} (${s.team})` : s.player);

/**
 * Finals date window for one game, from its "Finals" entries in showdowns
 * (e.g. "14–17 January 2027"). Entries may span days via `endsAt`. Returns null once the
 * finals are over (a day after their last date), so pages never say a past event "takes
 * place".
 */
const DAY_MS = 24 * 60 * 60 * 1000;

export function finalsWindow(showdowns = [], gameId, now = Date.now()) {
  // Without a game, use the earliest finals' game so dates from different games never mix.
  const allFinals = showdowns.filter((s) => s.tier === 'Finals');
  const target = gameId ?? [].concat(allFinals[0]?.game ?? [])[0];
  const finals = allFinals.filter((s) => !target || isForGame(s, target));
  if (!finals.length) return null;
  const first = finals[0];
  const tz = first.timeZone ?? 'UTC';
  const lastIso = finals
    .map((s) => s.endsAt ?? s.startsAt)
    .sort((a, b) => (toDate(a)?.getTime() ?? 0) - (toDate(b)?.getTime() ?? 0))
    .at(-1);
  if ((toDate(lastIso)?.getTime() ?? 0) + DAY_MS <= now) return null;
  const end = longDate(lastIso, tz);
  const sameDay = longDate(first.startsAt, tz) === end;
  return {
    label: sameDay ? end : `${dayOf(first.startsAt, tz)}–${end}`,
    city: first.city,
    venue: first.venue ?? first.country,
    startsAt: first.startsAt,
  };
}

const nextEvent = (showdowns = [], now = Date.now()) =>
  showdowns.find((s) => s.tier !== 'Deadline' && (toDate(s.startsAt)?.getTime() ?? 0) > now) ??
  null;

const gameOf = (data, id) => data.games?.find((g) => g.id === id);
const gamesWithRankings = (data) =>
  (data.games ?? []).filter((g) => data.rankings?.[g.id]?.standings?.length);

function leaderSentence(game, rankings) {
  const lead = rankings?.standings?.[0];
  if (!lead) return '';
  return `As of ${longDate(rankings.asOf)}, ${withTeam(lead)} leads the ${game.circuit} with ${pts(lead)}.`;
}

function finalsSentence(game, showdowns, now = Date.now()) {
  const w = finalsWindow(showdowns, game.id, now);
  return w && game.finalsName
    ? `${game.finalsName} takes place ${w.label} at ${w.venue}, ${w.city}.`
    : '';
}

/** Datasets each page summary / FAQ needs (loaded before rendering). */
export const CONTENT_NEEDS = {
  home: ['games', 'rankings', 'showdowns', 'brackets', 'faq'],
  game: ['games', 'rankings', 'showdowns', 'brackets', 'faq'],
  news: ['games', 'news'],
  rankings: ['games', 'rankings', 'showdowns', 'faq'],
  events: ['games', 'showdowns', 'faq'],
  results: ['games', 'matches', 'brackets'],
  brackets: ['games', 'brackets'],
  interviews: ['games', 'interviews'],
  players: ['games'],
  player: ['games'],
};

const ordinal = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n);
  const s = ['th', 'st', 'nd', 'rd'];
  return `${v}${s[(v % 100 > 10 && v % 100 < 14) || v % 10 > 3 ? 0 : v % 10] ?? 'th'}`;
};

/** One to three factual sentences that answer the page's main question up front. */
export function summaryFor(page, data, now = Date.now()) {
  const { showdowns = [], brackets = [], news, matches, interviews } = data;
  const games = data.games ?? [];

  switch (page) {
    case 'home': {
      const next = nextEvent(showdowns, now);
      return [
        `${SITE_NAME} covers ${list(games.map((g) => g.name))}: news, rankings, results and brackets, with every fact sourced.`,
        ...gamesWithRankings(data).map((g) => leaderSentence(g, data.rankings[g.id])),
        next &&
          `Next up: ${next.name} (${gameOf(data, [].concat(next.game)[0])?.short ?? ''}) on ${longDate(next.startsAt, next.timeZone)}.`,
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'game': {
      const game = data.game;
      if (!game) return '';
      const latest = brackets.find((b) => b.champion); // newest finished event
      const next = nextEvent(showdowns, now);
      return [
        leaderSentence(game, data.rankings),
        latest?.champion && `${latest.champion} won ${latest.event} most recently.`,
        finalsSentence(game, showdowns, now),
        !finalsSentence(game, showdowns, now) &&
          next &&
          `Next up: ${next.name} on ${longDate(next.startsAt, next.timeZone)}.`,
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'rankings': {
      const ranked = gamesWithRankings(data);
      return ranked.length
        ? `Points races for ${list(ranked.map((g) => g.circuit))}. ${ranked
            .map((g) => leaderSentence(g, data.rankings[g.id]))
            .join(' ')}`
        : '';
    }
    case 'events': {
      const next = nextEvent(showdowns, now);
      // World finals in date order; skip the "next date" line when it is one of them.
      const finals = games
        .map((g) => ({ g, w: finalsWindow(showdowns, g.id, now) }))
        .filter(({ g, w }) => w && g.finalsName)
        .sort(
          (a, b) => (toDate(a.w.startsAt)?.getTime() ?? 0) - (toDate(b.w.startsAt)?.getTime() ?? 0),
        );
      const nextIsFinals = next?.tier === 'Finals' && finals.some(({ g }) => isForGame(next, g.id));
      return [
        next &&
          !nextIsFinals &&
          `The next date on the calendar is ${next.name} (${next.city}) on ${longDate(next.startsAt, next.timeZone)}.`,
        ...finals.map(({ g }) => finalsSentence(g, showdowns, now)),
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'news': {
      const top = news?.[0];
      return top
        ? `${news.length} recent fighting game stories across ${games.length} games, each linked to its source. Latest: “${top.title}” (${top.source.name}, ${longDate(top.publishedAt)}).`
        : '';
    }
    case 'results': {
      const m = matches?.[0];
      if (!m) return '';
      const [w, l] = m.p1.score > m.p2.score ? [m.p1, m.p2] : [m.p2, m.p1];
      return `Latest result: ${w.name} beat ${l.name} ${w.score}–${l.score} in the ${m.round} of ${m.event} on ${longDate(m.playedOn)}. Full brackets are on the Brackets page.`;
    }
    case 'brackets': {
      if (!brackets[0]) return '';
      // The newest bracket may still be running (no champion yet): name the latest
      // finished one, and say which event is in progress.
      const done = brackets.find((x) => x.champion);
      const live = brackets[0].champion ? null : brackets[0];
      return [
        `Top 8 brackets and final standings for ${brackets.length} events across ${games.length} games.`,
        live ? `${live.event} is in progress.` : '',
        done ? `Most recent winner: ${done.champion} at ${done.event}.` : '',
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'interviews': {
      const names = [...new Set((interviews ?? []).map((i) => i.player))];
      return names.length
        ? `Verbatim, sourced quotes from ${list(names)}, from interviews and their own posts.`
        : '';
    }
    case 'players': {
      const profiles = (data.playerIndex?.list ?? []).filter((p) => p.notable);
      const top = profiles.slice(0, 3).map((p) => p.name);
      return profiles.length
        ? `Profiles of ${profiles.length} fighting game players across ${games.length} games, built from points races, top-8 brackets, results and interviews. Most prominent right now: ${list(top)}.`
        : '';
    }
    case 'player': {
      const p = data.player;
      if (!p) return '';
      const names = p.games.map((id) => gameOf(data, id)?.name).filter(Boolean);
      const best = p.rankings[0];
      const recent = p.placements.find((x) => x.place !== '1');
      return [
        `${withTeam({ player: p.name, team: p.team })} competes in ${list(names)}.`,
        best &&
          `${p.name} is ranked #${best.rank} in the ${best.title} with ${pts(best)} as of ${longDate(best.asOf)}.`,
        p.titles.length > 0 && `Titles: ${list(p.titles.map((t) => t.event))}.`,
        ...(p.leagues ?? []).map(
          (l) =>
            `${p.name} won the ${l.league} ${l.region} title with ${l.team}${l.teammates.length ? ` (${list(l.teammates)})` : ''}.`,
        ),
        ...(p.qualifications ?? []).map(
          (q) => `${p.name} has qualified for ${q.event}. Route: ${q.via}.`,
        ),
        recent && `Also finished ${ordinal(recent.place)} at ${recent.event}.`,
      ]
        .filter(Boolean)
        .join(' ');
    }
    default:
      return '';
  }
}

function leaderFaq(game, rankings) {
  const lead = rankings?.standings?.[0];
  if (!lead) return null;
  const second = rankings.standings[1];
  return {
    id: `faq-leader-${game.id}`,
    question: `Who is leading the ${game.circuit} points race?`,
    answer: `${withTeam(lead)} leads the ${game.circuit} with ${pts(lead)} as of ${longDate(rankings.asOf)}${second ? `, ${formatNumber(lead.points - second.points)} ahead of ${second.player}` : ''}.`,
    source: rankings.source,
  };
}

function finalsFaq(game, showdowns, now = Date.now()) {
  const w = finalsWindow(showdowns, game.id, now);
  if (!w || !game.finalsName) return null;
  const event = showdowns.find((s) => s.tier === 'Finals' && isForGame(s, game.id));
  return {
    id: `faq-finals-${game.id}`,
    question: `When and where is ${game.finalsName}?`,
    answer: `${game.finalsName} takes place ${w.label} at ${w.venue}, ${w.city}${game.finalsNote ? `, ${game.finalsNote}` : ''}.`,
    source: event?.url ? { name: event.name, url: event.url } : undefined,
  };
}

/** Data-driven FAQ for a page: computed answers first, then curated ones from faq.json. */
export function faqFor(page, data, now = Date.now()) {
  const { showdowns = [], brackets = [], faq = [] } = data;
  const games = data.games ?? [];
  const items = [];

  if (page === 'game' && data.game) {
    const game = data.game;
    items.push(leaderFaq(game, data.rankings), finalsFaq(game, showdowns, now));
    const latest = brackets.find((b) => b.champion); // newest finished event
    if (latest?.champion) {
      items.push({
        id: `faq-latest-winner-${game.id}`,
        question: `Who won the most recent major ${game.name} tournament?`,
        answer: `${latest.champion} won ${latest.event}${latest.dateLabel ? ` (${latest.dateLabel})` : ''}.`,
        source: latest.source,
      });
    }
    const next = nextEvent(showdowns, now);
    if (next) {
      items.push({
        id: `faq-next-${game.id}`,
        question: `What is the next big ${game.name} event?`,
        answer: `${next.name} in ${next.city}, on ${longDate(next.startsAt, next.timeZone)}.`,
        source: next.url ? { name: next.name, url: next.url } : undefined,
      });
    }
    return [
      ...items.filter(Boolean),
      ...faq.filter((f) => f.pages?.includes('game') && isForGame(f, game.id)),
    ];
  }

  if (page === 'home') {
    items.push({
      id: 'faq-coverage',
      question: `Which fighting games does ${SITE_NAME} cover?`,
      answer: `${list(games.map((g) => `${g.name} (${g.circuit})`))}. Each game has its own page with news, rankings, events and brackets.`,
    });
    for (const g of gamesWithRankings(data)) items.push(leaderFaq(g, data.rankings[g.id]));
    const next = nextEvent(showdowns, now);
    if (next) {
      items.push({
        id: 'faq-next',
        question: 'What is the next big fighting game event?',
        answer: `${next.name} (${gameOf(data, [].concat(next.game)[0])?.name ?? 'multiple games'}) in ${next.city}, on ${longDate(next.startsAt, next.timeZone)}.`,
        source: next.url ? { name: next.name, url: next.url } : undefined,
      });
    }
  }

  if (page === 'rankings') {
    for (const g of gamesWithRankings(data)) items.push(leaderFaq(g, data.rankings[g.id]));
  }

  if (page === 'events') {
    for (const g of games) items.push(finalsFaq(g, showdowns, now));
  }

  return [...items.filter(Boolean), ...faq.filter((f) => f.pages?.includes(page))];
}
