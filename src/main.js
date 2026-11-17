import '@fontsource-variable/inter';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './styles/main.css';

import { $, emptyState, mount } from './lib/dom.js';
import { api } from './services/api.js';
import { initNavigation, renderHeroStats, renderFooterMeta } from './sections/chrome.js';
import { renderNews } from './sections/news.js';
import { renderRankings } from './sections/rankings.js';
import { renderShowdowns } from './sections/showdowns.js';
import { renderMatches } from './sections/matches.js';
import { renderInterviews } from './sections/interviews.js';
import { renderBrackets } from './sections/brackets.js';

const section = (name) => $(`[data-section="${name}"]`);

/**
 * Renders one section, isolating failures so one broken dataset never blanks the page.
 */
async function safely(name, task) {
  try {
    await task();
  } catch (err) {
    console.error(`[${name}] failed to render`, err);
    const el = document.querySelector(`[data-section="${name}"]`);
    if (el) mount(el, emptyState('This section is temporarily unavailable.'));
  }
}

async function bootstrap() {
  initNavigation();

  // allSettled: a failed dataset yields null and only its own section shows a fallback.
  const results = await Promise.allSettled([
    api.getMeta(),
    api.getNews(),
    api.getRankings(),
    api.getShowdowns(),
    api.getMatches(),
    api.getInterviews(),
    api.getBrackets(),
  ]);
  const [meta, news, rankings, showdowns, matches, interviews, brackets] = results.map((r) => {
    if (r.status === 'rejected') console.error('Data load failed', r.reason);
    return r.status === 'fulfilled' ? r.value : null;
  });

  await Promise.all([
    safely('hero', () => renderHeroStats($('[data-hero-stats]'), { meta, rankings, showdowns })),
    safely('footer', () => renderFooterMeta($('[data-updated]'), meta)),
    safely('news', () =>
      renderNews(
        {
          container: section('news'),
          filters: $('[data-news-filters]'),
          search: $('[data-news-search]'),
        },
        news,
      ),
    ),
    safely('rankings', () =>
      renderRankings({ container: section('rankings'), sub: $('[data-rankings-sub]') }, rankings),
    ),
    safely('showdowns', () => renderShowdowns(section('showdowns'), showdowns)),
    safely('matches', () => renderMatches(section('matches'), matches)),
    safely('interviews', () =>
      renderInterviews(section('interviews'), interviews, $('[data-interview-dialog]')),
    ),
    safely('brackets', () =>
      renderBrackets(
        { container: section('brackets'), select: $('[data-bracket-select]') },
        brackets,
      ),
    ),
  ]);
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
