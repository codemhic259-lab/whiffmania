import { h } from '../lib/dom.js';

let regionNames;
/** English country name for an ISO 3166-1 alpha-2 code ("PK" → "Pakistan"). */
export function countryName(code) {
  if (!code) return '';
  try {
    regionNames ??= new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

/**
 * Flag image for a country code (files synced into /flags/ by `npm run flags`).
 * The country name is the image's accessible name and tooltip.
 */
export function flag(code, { showName = false } = {}) {
  if (!code || !/^[a-z]{2}$/i.test(code)) return null;
  const name = countryName(code);
  return h(
    'span',
    { class: 'flag', title: name },
    h('img', {
      class: 'flag-img',
      src: `/flags/${code.toLowerCase()}.svg`,
      alt: showName ? '' : name,
      width: '20',
      height: '15',
      loading: 'lazy',
      decoding: 'async',
    }),
    showName && h('span', { class: 'flag-name' }, name),
  );
}

/**
 * A player's name with their flag (when known), linked to their profile when they have
 * one. `players` is the index from buildPlayerIndex() (passed to sections as options.players).
 * Returns an array of nodes, which h() flattens.
 */
export function playerName(name, players) {
  const p = players?.find?.(name);
  const label = p?.notable
    ? h('a', { class: 'player-link', href: `/players/${p.slug}/` }, name)
    : name;
  return [p?.country ? flag(p.country) : null, label];
}
