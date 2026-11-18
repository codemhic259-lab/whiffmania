import '@fontsource-variable/inter';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './styles/main.css';

import { loadAll } from './services/api.js';
import { renderSections } from './sections/index.js';
import { initNavigation } from './sections/chrome.js';

/**
 * Every page ships fully rendered HTML from the build (for crawlers, answer engines and
 * a fast first paint). This script then re-renders the sections with the same code to
 * add interactivity and refresh time-sensitive bits (relative dates, countdowns).
 */
async function bootstrap() {
  initNavigation();
  await renderSections(document, loadAll, {
    page: document.body.dataset.page ?? 'home',
    game: document.body.dataset.game,
    player: document.body.dataset.player,
    onError: (name, err) => console.error(`[${name}]`, err),
  });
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
