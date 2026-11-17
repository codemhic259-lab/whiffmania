import { h, mount } from '../lib/dom.js';
import { formatDateTime, formatNumber, countdownParts, toDate } from '../lib/format.js';
import { finalsWindow } from '../lib/content.js';

const DESKTOP_NAV_QUERY = '(min-width: 900px)';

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
export function renderHeroStats(container, { meta, rankings, showdowns, brackets }) {
  const leader = rankings.standings[0];
  const finals = toDate(meta.finalsDate);
  const days = finals ? countdownParts(finals.getTime() - Date.now()).days : null;
  const window_ = finalsWindow(showdowns);
  const champion = brackets?.[0];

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
    leader &&
      stat(
        'Points leader',
        leader.player,
        [leader.team, `${formatNumber(leader.points)} pts`].filter(Boolean).join(' · '),
        '/rankings/',
      ),
    days !== null &&
      stat(
        'Global Finals in',
        `${days} days`,
        window_ ? `${window_.label} · ${window_.city}` : meta.finalsCity,
        '/events/',
      ),
    champion?.champion &&
      stat('Latest champion', champion.champion, champion.event, `/brackets/#${champion.id}`),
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
