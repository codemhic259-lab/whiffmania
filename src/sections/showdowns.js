import { h, mount, emptyState } from '../lib/dom.js';
import { countdownParts, formatDateTime, formatNumber, pad2, toDate } from '../lib/format.js';

/**
 * Upcoming events with live countdowns. Only the countdown text nodes are updated each
 * second; the cards themselves are rendered once.
 * @returns {() => void} cleanup function that stops the timer
 */
export function renderShowdowns(container, showdowns, now = () => Date.now()) {
  const upcoming = showdowns.filter((s) => (toDate(s.startsAt)?.getTime() ?? 0) > now());
  if (!upcoming.length) {
    mount(container, emptyState('No showdowns scheduled right now — check back soon.'));
    return () => {};
  }

  const timers = [];
  const cards = upcoming.map((s) => {
    const clock = h('span', { class: 'countdown-value' });
    timers.push({ target: toDate(s.startsAt).getTime(), clock });

    return h(
      'article',
      { class: ['card', 'showdown-card'], dataset: { tier: s.tier.toLowerCase() } },
      h('span', { class: 'tag tier-tag' }, s.tier),
      h('h3', {}, h('a', { href: s.url, class: 'stretched-link' }, s.name)),
      h('p', { class: 'muted' }, `${s.city}, ${s.country}`),
      h(
        'dl',
        { class: 'showdown-facts' },
        h(
          'div',
          {},
          h('dt', {}, 'Starts'),
          h('dd', {}, h('time', { datetime: s.startsAt }, formatDateTime(s.startsAt))),
        ),
        h('div', {}, h('dt', {}, 'Entrants'), h('dd', {}, formatNumber(s.entrants))),
      ),
      h('p', { class: 'countdown' }, h('span', { class: 'muted small' }, 'Starts in'), clock),
    );
  });

  mount(container, h('div', { class: 'showdown-grid' }, cards));

  const tick = () => {
    const t = now();
    for (const { target, clock } of timers) {
      const p = countdownParts(target - t);
      clock.textContent = p.done
        ? 'Live now'
        : `${p.days}d ${pad2(p.hours)}h ${pad2(p.minutes)}m ${pad2(p.seconds)}s`;
    }
  };
  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}
