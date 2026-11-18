/**
 * Generated story covers: a decorative SVG per news card in the story's game colour —
 * halftone dots, an angled slab and slash (fighting-game UI), the game's short name and
 * a category icon. Solid colours only; colours come from CSS classes (CSP-safe).
 */
import { h } from '../lib/dom.js';
import { s } from './charts.js';
import { primaryGame } from './game-tag.js';

// 24×24 icon outlines (drawn as filled shapes in white).
const ICONS = {
  esports:
    'M7 3h10v4a5 5 0 0 1-10 0zM4 4h2v3.2A3 3 0 0 1 4 4zm14 0h2a3 3 0 0 1-2 3.2zM10.5 12h3v4h-3zM8 17h8v3H8z',
  patch:
    'M14.6 3.2a5 5 0 0 0-5.9 6.5L3 15.4V21h5.6l5.7-5.7a5 5 0 0 0 6.5-5.9l-3.3 3.3-3.4-.9-.9-3.4z',
  game: 'M7 7h10a5 5 0 0 1 5 5v2a3.5 3.5 0 0 1-6.3 2.1L14.6 15H9.4l-1.1 1.1A3.5 3.5 0 0 1 2 14v-2a5 5 0 0 1 5-5zm0 3v2H5v2h2v2h2v-2h2v-2H9v-2zm9.5 0a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6zm2 2.6a1.3 1.3 0 1 0 0 2.6 1.3 1.3 0 0 0 0-2.6z',
  community:
    'M8 4a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7zm8 1a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM2 20a6 6 0 0 1 12 0zm12.5 0a7.5 7.5 0 0 0-2-5.1A5 5 0 0 1 22 18v2z',
  content: 'M4 5h16v12H4zm6 3v6l5-3zM8 19h8v2H8z',
  blog: 'M4 17.2V20h2.8l9.9-9.9-2.8-2.8zM19.7 7.1a1 1 0 0 0 0-1.4l-1.4-1.4a1 1 0 0 0-1.4 0l-1.2 1.2 2.8 2.8z',
};

/**
 * @param {{ id: string, category: string, game?: string|string[] }} article
 * @param {Array<{ id: string, short: string }>} games
 */
export function storyCover(article, games = [], { featured = false } = {}) {
  const gameId = primaryGame(article);
  const game = games.find((g) => g.id === gameId);
  const icon = ICONS[String(article.category).toLowerCase()] ?? ICONS.esports;
  const dots = `dots-${article.id}`;
  const W = 400;
  const H = featured ? 170 : 120;

  return h(
    'div',
    {
      class: ['story-cover', featured && 'story-cover-lg'],
      dataset: { game: gameId ?? '' },
      'aria-hidden': 'true',
    },
    s(
      'svg',
      // Anchor left so the game name is never cropped on narrow cards.
      { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'xMinYMid slice', focusable: 'false' },
      s(
        'defs',
        {},
        s(
          'pattern',
          { id: dots, width: 9, height: 9, patternUnits: 'userSpaceOnUse' },
          s('circle', { class: 'cover-dot', cx: 2, cy: 2, r: 1.3 }),
        ),
      ),
      s('rect', { class: 'cover-bg', width: W, height: H }),
      s('rect', { class: 'cover-dots', width: W * 0.62, height: H, fill: `url(#${dots})` }),
      s('polygon', {
        class: 'cover-slab',
        points: `${W * 0.62},0 ${W},0 ${W},${H} ${W * 0.47},${H}`,
      }),
      s('polygon', {
        class: 'cover-slash',
        points: `${W * 0.575},0 ${W * 0.6},0 ${W * 0.455},${H} ${W * 0.43},${H}`,
      }),
      s(
        'text',
        {
          class: ['cover-game', (game?.short ?? '').length > 4 && 'cover-game-long']
            .filter(Boolean)
            .join(' '),
          x: 18,
          y: H - 18,
        },
        game?.short ?? 'FGC',
      ),
      s(
        'g',
        { transform: `translate(${W - 104} ${H / 2 - 30}) scale(2.5)` },
        s('path', { class: 'cover-icon', d: icon }),
      ),
    ),
  );
}
