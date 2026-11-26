/**
 * "Live now" strip under the header on every page while a world finals is on: the event,
 * which day it is, and links to the stream, the event guide and the brackets. It works
 * out "now" in the browser, so it appears and disappears on its own (the build's copy is
 * replaced as soon as the page loads).
 */
import { h, mount } from '../lib/dom.js';
import { calendarSpan, localDay } from '../lib/calendar.js';

const LIVE_TIERS = new Set(['Finals', 'Team finals']);

const dayNumber = (yyyymmdd) =>
  Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8)) / 86_400_000;

/**
 * Events running right now, the main one first (events with a guide, then the longest).
 * All-day events are live for every day they cover in their own time zone.
 * @returns {Array<{ event: object, day: number, days: number }>}
 */
export function liveEvents(showdowns = [], now = new Date()) {
  const live = [];
  for (const s of showdowns) {
    if (!LIVE_TIERS.has(s.tier) || !s.startsAt) continue;
    const span = calendarSpan(s);
    if (span.allDay) {
      const today = localDay(now.toISOString(), s.timeZone);
      if (today < span.start || today >= span.end) continue;
      live.push({
        event: s,
        day: dayNumber(today) - dayNumber(span.start) + 1,
        days: dayNumber(span.end) - dayNumber(span.start),
      });
    } else {
      const start = Date.parse(s.startsAt);
      const end = s.endsAt ? Date.parse(s.endsAt) : start + 2 * 3_600_000;
      if (now.getTime() >= start && now.getTime() < end) live.push({ event: s, day: 1, days: 1 });
    }
  }
  return live.sort(
    (a, b) => Number(Boolean(b.event.guide)) - Number(Boolean(a.event.guide)) || b.days - a.days,
  );
}

/** @param {{ showdowns?: Array, games?: Array }} data */
export function renderLiveBanner(container, { showdowns = [], games = [] } = {}, now = new Date()) {
  const [main] = liveEvents(showdowns, now);
  if (!main) {
    mount(container, []);
    return;
  }
  const { event: s, day, days } = main;
  const game = games.find((g) => g.id === s.game);
  const links = [
    s.stream?.url &&
      h('a', { class: 'live-banner-link live-banner-watch', href: s.stream.url }, 'Watch live'),
    s.guide && h('a', { class: 'live-banner-link', href: s.guide }, 'Event guide'),
    h('a', { class: 'live-banner-link', href: '/brackets/' }, 'Brackets'),
  ].filter(Boolean);

  mount(
    container,
    h(
      'div',
      {
        class: 'live-banner',
        dataset: { game: s.game ?? '' },
        role: 'region',
        'aria-label': 'Live now',
      },
      h(
        'div',
        { class: 'container live-banner-inner' },
        h(
          'span',
          { class: 'live-banner-badge' },
          h('span', { class: 'live-dot', 'aria-hidden': 'true' }),
          'Live now',
        ),
        h(
          'p',
          { class: 'live-banner-text' },
          h('strong', {}, s.name),
          days > 1 ? ` · Day ${day} of ${days}` : '',
          s.city && s.city !== 'Online' ? ` · ${s.city}` : '',
          game ? h('span', { class: 'live-banner-game' }, ` · ${game.short}`) : '',
        ),
        h('div', { class: 'live-banner-links' }, links),
      ),
    ),
  );
}
