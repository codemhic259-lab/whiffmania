import '@fontsource-variable/inter';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './styles/main.css';

import { loadAll } from './services/api.js';
import { isLiveSection, renderSections } from './sections/index.js';
import { initNavigation } from './sections/chrome.js';
import { applyGameFilter } from './sections/games.js';

/**
 * Every page ships fully rendered HTML from the build (for crawlers, answer engines and
 * a fast first paint). This script re-renders the sections with the same code to add
 * interactivity and refresh time-sensitive bits (relative dates, countdowns).
 *
 * To keep phones responsive, prerendered static sections are left as they are, and a live
 * section (countdown, filter, buttons) is re-rendered when it comes near the viewport;
 * empty sections render straight away.
 * The result is identical either way, so nothing shifts on screen.
 */
async function bootstrap() {
  initNavigation();
  const ctx = {
    page: document.body.dataset.page ?? 'home',
    game: document.body.dataset.game,
    player: document.body.dataset.player,
    yieldBetween: true,
    onError: (name, err) => console.error(`[${name}]`, err),
  };
  const all = [...document.querySelectorAll('[data-section]')];
  // Text-only sections (the intro summary, "data updated") count as prerendered too.
  const hasContent = (el) => el.childElementCount > 0 || el.textContent.trim() !== '';
  const empty = all.filter((el) => !hasContent(el));
  // Prerendered static sections (rankings, charts, FAQs, profiles…) are already final;
  // only live ones (countdowns, filters, buttons, relative dates) are re-rendered.
  const prerendered = all.filter(
    (el) => hasContent(el) && isLiveSection(el.dataset.section, document),
  );

  const render = async (containers) => {
    await renderSections(document, loadAll, { ...ctx, containers });
    applyGameFilter(document); // keep the selected game filter on re-rendered cards
  };

  if (empty.length) await render(empty);

  if (!('IntersectionObserver' in window)) {
    await render(prerendered);
    return;
  }
  const waiting = new Set(prerendered);
  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting && waiting.delete(e.target))
        .map((e) => e.target);
      for (const el of visible) observer.unobserve(el);
      if (visible.length) render(visible).catch((err) => console.error('Render failed', err));
      if (!waiting.size) observer.disconnect();
    },
    { rootMargin: '400px 0px' },
  );
  for (const el of waiting) observer.observe(el);
}

bootstrap().catch((err) => console.error('App failed to start', err));

// Offline support. Production only, so the dev server is never served stale files.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .catch((err) => console.warn('Service worker registration failed', err));
  });
}
