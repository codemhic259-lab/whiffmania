/**
 * Answer-first content generated from the data: page summaries and FAQs.
 *
 * Pure functions (no DOM), so the same text is used for the visible page, for the
 * build-time HTML that crawlers and AI engines read, and for structured data. Because it
 * is computed from the datasets, it can never drift out of date with the rest of the page.
 */
import { formatNumber, toDate } from './format.js';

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

/** "14–17 January 2027" for the Global Finals, from the Finals entries in showdowns. */
export function finalsWindow(showdowns = []) {
  const finals = showdowns.filter((s) => s.tier === 'Finals');
  if (!finals.length) return null;
  const first = finals[0];
  const last = finals[finals.length - 1];
  const tz = first.timeZone ?? 'UTC';
  const end = longDate(last.startsAt, tz);
  const startDay = dayOf(first.startsAt, tz);
  return {
    label: finals.length > 1 ? `${startDay}–${end}` : end,
    city: first.city,
    venue: first.country,
    startsAt: first.startsAt,
  };
}

export const leaderOf = (rankings) => rankings?.standings?.[0] ?? null;

const pts = (s) => `${formatNumber(s.points)} points`;
const withTeam = (s) => (s.team ? `${s.player} (${s.team})` : s.player);

function nextEvent(showdowns = [], now = Date.now()) {
  return showdowns.find((s) => (toDate(s.startsAt)?.getTime() ?? 0) > now) ?? null;
}

/** Datasets each page summary / FAQ needs (used by the loader before rendering). */
export const CONTENT_NEEDS = {
  home: ['meta', 'rankings', 'showdowns', 'brackets', 'faq'],
  news: ['news'],
  rankings: ['meta', 'rankings', 'showdowns', 'faq'],
  events: ['showdowns', 'faq'],
  results: ['matches'],
  brackets: ['brackets'],
  interviews: ['interviews'],
};

/** One or two factual sentences that answer the page's main question up front. */
export function summaryFor(page, data, now = Date.now()) {
  const { rankings, showdowns, brackets, news, matches, interviews } = data;
  const finals = finalsWindow(showdowns);
  const finalsText = finals
    ? `The TWT 2026 Global Finals take place ${finals.label} at ${finals.venue}, ${finals.city}.`
    : '';

  switch (page) {
    case 'home': {
      const lead = leaderOf(rankings);
      const latest = brackets?.[0];
      return [
        lead &&
          `As of ${longDate(rankings.asOf)}, ${withTeam(lead)} leads the TEKKEN World Tour 2026 Global Leaderboard with ${pts(lead)}.`,
        latest?.champion && `${latest.champion} won ${latest.event} most recently.`,
        finalsText,
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'rankings': {
      const [a, b, c] = rankings?.standings ?? [];
      if (!a) return '';
      const chasers = [b, c].filter(Boolean).map((s) => `${s.player} (${formatNumber(s.points)})`);
      const cutoffs = (rankings.cutoffs ?? []).map((x) => `top ${x.rank}`).join(' and ');
      return [
        `As of ${longDate(rankings.asOf)}, ${withTeam(a)} leads the TEKKEN World Tour 2026 Global Leaderboard with ${pts(a)}${chasers.length ? `, ahead of ${list(chasers)}` : ''}.`,
        cutoffs && `Cutoff lines mark the ${cutoffs} Global Finals spots.`,
        finalsText,
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'events': {
      const next = nextEvent(showdowns, now);
      return [
        next &&
          `The next date on the calendar is ${next.name} (${next.city}) on ${longDate(next.startsAt, next.timeZone)}.`,
        finalsText,
      ]
        .filter(Boolean)
        .join(' ');
    }
    case 'news': {
      const top = news?.[0];
      return top
        ? `${news.length} recent Tekken stories, each linked to its source. Latest: “${top.title}” (${top.source.name}, ${longDate(top.publishedAt)}).`
        : '';
    }
    case 'results': {
      const m = matches?.[0];
      if (!m) return '';
      const [w, l] = m.p1.score > m.p2.score ? [m.p1, m.p2] : [m.p2, m.p1];
      return `Latest result: ${w.name} beat ${l.name} ${w.score}–${l.score} in the ${m.round} of ${m.event} on ${longDate(m.playedOn)}.`;
    }
    case 'brackets': {
      const b = brackets?.[0];
      return b
        ? `Top 8 brackets and final standings for ${brackets.length} TEKKEN World Tour 2026 events. Most recent: ${b.event}, won by ${b.champion}.`
        : '';
    }
    case 'interviews': {
      const names = (interviews ?? []).map((i) => i.player);
      return names.length
        ? `Verbatim, sourced quotes from ${list(names)}, from interviews and their own posts.`
        : '';
    }
    default:
      return '';
  }
}

/** Data-driven FAQ for a page: computed answers first, then curated ones from faq.json. */
export function faqFor(page, data, now = Date.now()) {
  const { rankings, showdowns, brackets, faq = [] } = data;
  const items = [];
  const lead = leaderOf(rankings);
  const finals = finalsWindow(showdowns);

  if (lead && (page === 'home' || page === 'rankings')) {
    const [, second] = rankings.standings;
    items.push({
      id: 'faq-leader',
      question: 'Who is leading the TEKKEN World Tour 2026 points race?',
      answer: `${withTeam(lead)} leads the TWT 2026 Global Leaderboard with ${pts(lead)} as of ${longDate(rankings.asOf)}${second ? `, ${formatNumber(lead.points - second.points)} ahead of ${second.player}` : ''}.`,
      source: rankings.source,
    });
  }

  if (finals && (page === 'home' || page === 'events' || page === 'rankings')) {
    items.push({
      id: 'faq-finals',
      question: 'When and where are the TEKKEN World Tour 2026 Global Finals?',
      answer: `The TWT 2026 Global Finals take place ${finals.label} at ${finals.venue}, ${finals.city}, alongside Evo Singapore 2027, with group stages first, a Last Chance Qualifier, then the Final Bracket.`,
      source: { name: 'TEKKEN World Tour', url: 'https://tekkenworldtour.com/finals' },
    });
  }

  const latest = brackets?.[0];
  if (latest?.champion && page === 'home') {
    items.push({
      id: 'faq-latest-winner',
      question: 'Who won the most recent TEKKEN World Tour event?',
      answer: `${latest.champion} won ${latest.event}${latest.dateLabel ? ` (${latest.dateLabel})` : ''}.`,
      source: latest.source,
    });
  }

  const next = nextEvent(showdowns, now);
  if (next && page === 'events') {
    items.push({
      id: 'faq-next',
      question: 'What is the next Tekken event?',
      answer: `${next.name} in ${next.city}, on ${longDate(next.startsAt, next.timeZone)}.`,
      source: next.url ? { name: next.name, url: next.url } : undefined,
    });
  }

  return [...items, ...faq.filter((f) => f.pages?.includes(page))];
}
