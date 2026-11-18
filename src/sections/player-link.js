import { h } from '../lib/dom.js';

/**
 * A player's name as a link to their profile when they have one, else plain text.
 * `players` is the index from buildPlayerIndex() (passed to sections as options.players).
 */
export function playerName(name, players) {
  const p = players?.find?.(name);
  return p?.notable ? h('a', { class: 'player-link', href: `/players/${p.slug}/` }, name) : name;
}
