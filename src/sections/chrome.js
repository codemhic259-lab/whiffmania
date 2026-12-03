import { h, mount } from '../lib/dom.js';
import { formatDateTime, formatNumber, countdownParts, toDate } from '../lib/format.js';

const DESKTOP_NAV_QUERY = '(min-width: 1240px)'; // matches the full-menu breakpoint in main.css

/** Mobile navigation toggle and header shadow on scroll. */
export function initNavigation() {
  const toggle = document.querySelector('[data-nav-toggle]');
  const nav = document.querySelector('[data-nav]');
  const header = document.querySelector('[data-header]');
  if (!toggle || !nav) return;

  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
    document.body.classList.toggle('nav-open', open);
  };

  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia(DESKTOP_NAV_QUERY).addEventListener('change', () => setOpen(false));

  if (header) {
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
}

/** Hero quick stats derived from the loaded data. */
export function renderHeroStats(container, { games = [], rankings, showdowns = [], brackets }) {
  const short = (item) => games.find((g) => g.id === [].concat(item?.game ?? [])[0])?.short;
  const now = Date.now();
  // Next world final across all games, then the very next event of any kind.
  const future = showdowns.filter(
    (s) => s.tier !== 'Deadline' && (toDate(s.startsAt)?.getTime() ?? 0) > now,
  );
  const nextFinal = future.find((s) => s.tier === 'Finals');
  const nextAny = future[0];
  const champion = brackets?.[0];
  const daysTo = (s) => countdownParts(toDate(s.startsAt).getTime() - now).days;
  const leaders = games
    .map((g) => [g, rankings?.[g.id]?.standings?.[0]])
    .filter(([, lead]) => lead);

  // Countdown stats carry their date and the day count shown, so the browser can tell
  // whether the prerendered numbers are still right (heroStatsStale) without loading data.
  const countdown = (s) => ({ until: s.startsAt, days: String(daysTo(s)) });
  const stat = (label, value, hint, href, dataset) =>
    h(
      href ? 'a' : 'div',
      { class: 'stat', href, dataset },
      h('span', { class: 'stat-label' }, label),
      h('strong', { class: 'stat-value' }, value),
      hint && h('span', { class: 'stat-hint' }, hint),
    );

  mount(
    container,
    nextFinal &&
      stat(
        `${short(nextFinal) ?? 'World'} finals in`,
        `${daysTo(nextFinal)} days`,
        `${nextFinal.name} · ${nextFinal.city}`,
        '/events/',
        countdown(nextFinal),
      ),
    nextAny &&
      nextAny !== nextFinal &&
      stat(
        `Next up · ${short(nextAny) ?? ''}`,
        nextAny.name,
        `In ${daysTo(nextAny)} days · ${nextAny.city}`,
        '/events/',
        countdown(nextAny),
      ),
    champion?.champion &&
      stat(
        `Latest champion · ${short(champion) ?? ''}`,
        champion.champion,
        champion.event,
        `/brackets/#${champion.id}`,
      ),
    leaders.length > 0 &&
      stat(
        'Points leaders',
        leaders.map(([, lead]) => lead.player).join(' · '),
        leaders.map(([g, lead]) => `${g.short} ${formatNumber(lead.points)}`).join(' · '),
        '/rankings/',
      ),
  );
}

/**
 * Brings the prerendered hero stats up to date without re-rendering them, and says whether
 * they still need a full re-render. A countdown whose day count has moved on gets its numbers
 * changed in place; a countdown whose event has started (so a different event is next) needs
 * the full re-render. Everything else in the stats only changes with new data, which means a
 * new build. Re-rendering on every visit cost a full style and layout pass at the top of the
 * page (and loading the brackets data), which slowed the first paint on phones.
 */
export function refreshHeroStats(root = document) {
  const section = root.querySelector?.('[data-section="hero-stats"]');
  if (!section?.children.length) return true;
  const now = Date.now();
  const stats = [...section.querySelectorAll('[data-until]')];
  const ats = stats.map((el) => toDate(el.dataset.until)?.getTime());
  if (ats.some((at) => !at || at <= now)) return true;
  stats.forEach((el, i) => {
    const days = String(countdownParts(ats[i] - now).days);
    if (days === el.dataset.days) return;
    for (const part of el.querySelectorAll('.stat-value, .stat-hint')) {
      part.textContent = part.textContent.replace(`${el.dataset.days} days`, `${days} days`);
    }
    el.dataset.days = days;
  });
  return false;
}

export function renderUpdated(container, { meta }) {
  mount(
    container,
    'Data updated ',
    h('time', { datetime: meta.updatedAt }, formatDateTime(meta.updatedAt)),
    meta.isSampleData ? ' · Sample data for preview.' : '',
  );
}
