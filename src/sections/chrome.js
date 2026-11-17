import { h, mount } from '../lib/dom.js';
import { formatDateTime, formatNumber, countdownParts, toDate } from '../lib/format.js';

/** Mobile navigation toggle + scroll-spy highlighting of the current section. */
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
  nav.addEventListener('click', (e) => {
    if (e.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  window.matchMedia('(min-width: 860px)').addEventListener('change', () => setOpen(false));

  // Header shadow once the page scrolls.
  const sentinel = document.querySelector('.hero');
  if (sentinel && header) {
    new IntersectionObserver(
      ([entry]) => header.classList.toggle('is-scrolled', !entry.isIntersecting),
      {
        rootMargin: '-80px 0px 0px 0px',
      },
    ).observe(sentinel);
  }

  // Scroll-spy.
  const links = new Map(
    [...nav.querySelectorAll('a[href^="#"]')].map((a) => [a.getAttribute('href').slice(1), a]),
  );
  const spy = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        links.forEach((a) => a.removeAttribute('aria-current'));
        links.get(entry.target.id)?.setAttribute('aria-current', 'true');
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  links.forEach((_a, id) => {
    const section = document.getElementById(id);
    if (section) spy.observe(section);
  });
}

/** Hero quick stats derived from the loaded data. */
export function renderHeroStats(container, { meta, rankings, showdowns }) {
  const leader = rankings.standings[0];
  const finals = toDate(meta.finalsDate);
  const days = finals ? countdownParts(finals.getTime() - Date.now()).days : null;
  const nextEvent = showdowns.find((s) => (toDate(s.startsAt)?.getTime() ?? 0) > Date.now());

  const stat = (label, value, hint) =>
    h(
      'div',
      { class: 'stat card' },
      h('span', { class: 'stat-label' }, label),
      h('strong', { class: 'stat-value' }, value),
      hint && h('span', { class: 'muted small' }, hint),
    );

  mount(
    container,
    leader &&
      stat('Points leader', leader.player, `${formatNumber(leader.points)} pts · ${leader.main}`),
    days !== null && stat('Finals in', `${days} days`, meta.finalsName),
    nextEvent && stat('Next showdown', nextEvent.name, nextEvent.city),
  );
}

export function renderFooterMeta(container, meta) {
  const parts = [`Data updated ${formatDateTime(meta.updatedAt)}`];
  if (meta.isSampleData) parts.push('Sample data for preview — players and events are fictional.');
  container.textContent = parts.join(' · ');
}
