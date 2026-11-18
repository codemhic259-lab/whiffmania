import { h } from '../lib/dom.js';

/** First game id of an item (items may list several games). */
export const primaryGame = (item) => [].concat(item?.game ?? [])[0];

/**
 * Small linked badge naming an item's game, e.g. "SF6" → /games/street-fighter-6/.
 * Returns null when the game is unknown or `games` wasn't provided.
 */
export function gameTag(item, games = []) {
  const game = games.find((g) => g.id === primaryGame(item));
  if (!game) return null;
  return h(
    'a',
    {
      class: 'game-tag',
      href: `/games/${game.id}/`,
      title: game.name,
      dataset: { gameTag: game.id },
    },
    game.short,
  );
}

/** data-* attributes that let the game filter show/hide a card. */
export const gameData = (item) => ({ game: [].concat(item?.game ?? []).join(' ') });
