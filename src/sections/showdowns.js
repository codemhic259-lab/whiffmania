import { h, mount, emptyState } from '../lib/dom.js';
import {
  countdownParts,
  formatDate,
  formatDateTime,
  formatNumber,
  pad2,
  toDate,
} from '../lib/format.js';
import { gameData, gameTag } from './game-tag.js';
import { googleCalendarUrl, icsPath } from '../lib/calendar.js';

// All-day events stay "on" for 24h after their start before they drop off the list.
const ALL_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Upcoming events with live countdowns. Only the countdown text nodes update each
 * second; the cards are rendered once.
 * @param {{ limit?: number, now?: () => number }} [options]
 * @returns {() => void} cleanup function that stops the timer
 */
export function renderShowdowns(
  container,
  showdowns,
  { limit, games = [], now = () => Date.now() } = {},
) {
  const endOf = (s) =>
    (toDate(s.endsAt ?? s.startsAt)?.getTime() ?? 0) + (s.allDay ? ALL_DAY_MS : 0);
  const upcoming = showdowns.filter((s) => endOf(s) > now()).slice(0, limit ?? Infinity);

  if (!upcoming.length) {
    mount(container, emptyState('No events scheduled right now — check back soon.'));
    return () => {};
  }

  const timers = [];
  const cards = upcoming.map((s) => {
    const clock = h('span', { class: 'countdown-value' });
    timers.push({ target: toDate(s.startsAt).getTime(), end: endOf(s), clock });

    return h(
      'article',
      {
        class: ['card', 'showdown-card'],
        dataset: { tier: s.tier.toLowerCase(), ...gameData(s) },
        id: s.id,
      },
      h(
        'div',
        { class: 'card-tags' },
        h('span', { class: 'tag tier-tag' }, s.tier),
        gameTag(s, games),
      ),
      // Events with a Whiffmania guide link to it (it cites the official sources).
      h('h3', {}, h('a', { href: s.guide ?? s.url, class: 'stretched-link' }, s.name)),
      h('p', { class: 'muted' }, [s.city, s.venue ?? s.country].filter(Boolean).join(' · ')),
      h(
        'dl',
        { class: 'showdown-facts' },
        h(
          'div',
          {},
          h('dt', {}, 'Date'),
          h(
            'dd',
            {},
            h(
              'time',
              { datetime: s.startsAt },
              s.allDay
                ? [formatDate(s.startsAt, s.timeZone), s.endsAt && formatDate(s.endsAt, s.timeZone)]
                    .filter(Boolean)
                    .join(' – ')
                : formatDateTime(s.startsAt),
            ),
          ),
        ),
        typeof s.entrants === 'number'
          ? h('div', {}, h('dt', {}, 'Entrants'), h('dd', {}, formatNumber(s.entrants)))
          : s.detail && h('div', {}, h('dt', {}, 'Format'), h('dd', {}, s.detail)),
      ),
      h('p', { class: 'countdown' }, h('span', { class: 'countdown-label' }, 'Starts in'), clock),
      h(
        'p',
        { class: 'calendar-links' },
        h(
          'a',
          {
            href: icsPath(s),
            download: `${s.id}.ics`,
            'aria-label': `Add ${s.name} to your calendar`,
          },
          'Add to calendar',
        ),
        h(
          'a',
          {
            href: googleCalendarUrl(s, s.detail ?? ''),
            'aria-label': `Add ${s.name} to Google Calendar`,
          },
          'Google',
        ),
      ),
    );
  });

  mount(container, h('div', { class: 'showdown-grid' }, cards));

  const tick = () => {
    const t = now();
    for (const { target, end, clock } of timers) {
      if (t >= target) {
        clock.textContent = t < end ? 'Happening now' : 'Finished';
        continue;
      }
      const p = countdownParts(target - t);
      clock.textContent = `${p.days}d ${pad2(p.hours)}h ${pad2(p.minutes)}m ${pad2(p.seconds)}s`;
    }
  };
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
