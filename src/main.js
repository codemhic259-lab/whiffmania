import '@fontsource-variable/inter';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import '@fontsource/anton/latin-400.css';
import './styles/main.css';

import { loadAll } from './services/api.js';
import { isLiveSection, renderSections } from './sections/index.js';
import { initNavigation } from './sections/chrome.js';
import { applyGameFilter } from './sections/games.js';
import { wireBracketJump } from './sections/brackets.js';
import { registerWebMcpTools } from './lib/webmcp.js';

/**
 * Every page ships fully rendered HTML from the build (for crawlers, answer engines and
 * a fast first paint), so most sections are already final. The browser only re-renders
 * live sections (countdowns, filters, buttons, relative dates), each when it comes near
 * the viewport, and wires the brackets "jump to" menu directly. The output is identical
 * to the prerendered HTML, so nothing shifts on screen.
 *
 * In development nothing is prerendered, so every section renders straight away.
 */
async function bootstrap() {
  initNavigation();
  registerWebMcpTools(); // tools for in-browser AI agents (WebMCP), where supported
  for (const select of document.querySelectorAll('[data-bracket-select]')) {
    wireBracketJump(select, document.querySelector('[data-section="brackets"]'));
  }
  const ctx = {
    page: document.body.dataset.page ?? 'home',
    game: document.body.dataset.game,
    player: document.body.dataset.player,
    yieldBetween: true,
    onError: (name, err) => console.error(`[${name}]`, err),
  };
  const all = [...document.querySelectorAll('[data-section]')];
  const render = async (containers) => {
    await renderSections(document, loadAll, { ...ctx, containers });
    applyGameFilter(document); // keep the selected game filter on re-rendered cards
  };

  if (import.meta.env.DEV) {
    await render(all);
    return;
  }
  const live = all.filter((el) => isLiveSection(el.dataset.section, document));
  if (!('IntersectionObserver' in window)) {
    await render(live);
    return;
  }
  const waiting = new Set(live);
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
