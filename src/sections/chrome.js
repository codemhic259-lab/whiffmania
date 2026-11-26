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

  const stat = (label, value, hint, href) =>
    h(
      href ? 'a' : 'div',
      { class: 'stat', href },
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
      ),
    nextAny &&
      nextAny !== nextFinal &&
      stat(
        `Next up · ${short(nextAny) ?? ''}`,
        nextAny.name,
        `In ${daysTo(nextAny)} days · ${nextAny.city}`,
        '/events/',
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

export function renderUpdated(container, { meta }) {
  mount(
    container,
    'Data updated ',
    h('time', { datetime: meta.updatedAt }, formatDateTime(meta.updatedAt)),
    meta.isSampleData ? ' · Sample data for preview.' : '',
  );
}
