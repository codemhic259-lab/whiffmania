/**
 * Official game art the site may use, and on what terms. Only publisher fan kits whose
 * terms allow use in articles on a personal, non-commercial site are listed here; the
 * source files sit unmodified in build/fankit/<kit>/ and are composited into blog
 * thumbnails by build/thumbnails.js with the kit's required copyright notice.
 *
 * Guilty Gear -Strive- fan kit (Arc System Works): free for individuals' non-commercial use,
 * including "articles introducing, giving strategies for, or reviewing the game on personal
 * websites, blogs". No direct or indirect monetary benefit, so the build refuses to use it
 * while Ko-fi or Amazon affiliate links are switched on (src/data/monetization.json).
 * Lucy's art is excluded (it falls under CD PROJEKT RED's own guideline).
 *
 * Tekken 8 (Bandai Namco), Street Fighter 6 (Capcom) and Fatal Fury (SNK) have no public
 * fan kit; their posts get original thumbnails until a publisher grants permission.
 */

export const FAN_KITS = {
  ggst: {
    game: 'guilty-gear-strive',
    name: 'Guilty Gear -Strive- fan kit',
    url: 'https://www.guiltygear.com/ggst/en/fankit/',
    notice: '© ARC SYSTEM WORKS',
  },
};

/** Characters available as `art:` in a post's front matter. */
export const FAN_ART = {
  'ggst-sol': { kit: 'ggst', file: 'chara01_sol.png', character: 'Sol Badguy' },
  'ggst-ky': { kit: 'ggst', file: 'chara02_kyk.png', character: 'Ky Kiske' },
  'ggst-may': { kit: 'ggst', file: 'chara03_may.png', character: 'May' },
  'ggst-ramlethal': { kit: 'ggst', file: 'chara10_ram.png', character: 'Ramlethal Valentine' },
  'ggst-nagoriyuki': { kit: 'ggst', file: 'chara12_nag.png', character: 'Nagoriyuki' },
  'ggst-giovanna': { kit: 'ggst', file: 'chara13_gio.png', character: 'Giovanna' },
  'ggst-i-no': { kit: 'ggst', file: 'chara15_ino.png', character: 'I-No' },
  'ggst-bridget': { kit: 'ggst', file: 'chara21_bgt.png', character: 'Bridget' },
  'ggst-asuka': { kit: 'ggst', file: 'chara24_ask.png', character: 'Asuka R♯' },
};

/** Used when a post of this game names no `art`. */
export const DEFAULT_ART = { 'guilty-gear-strive': 'ggst-sol' };

/**
 * A post's art ({ key, character, file, kit: { name, url, notice } }) or null.
 * @param {string|undefined} key   the post's `art` front-matter value
 * @param {string} game            the post's game id
 * @param {{ kofi?: string|null, amazonTag?: string|null }} monetization
 */
export function resolveFanArt(key, game, monetization = {}) {
  const chosen = key ?? DEFAULT_ART[game];
  if (!chosen) return null;
  const art = FAN_ART[chosen];
  if (!art) throw new Error(`unknown art "${chosen}" (see build/fan-art.js)`);
  const kit = FAN_KITS[art.kit];
  if (kit.game !== game) throw new Error(`art "${chosen}" is ${kit.game} art, not ${game}`);
  if (monetization.kofi || monetization.amazonTag) {
    throw new Error(
      `${kit.name} art is for non-commercial use only: remove it before switching on Ko-fi or affiliate links`,
    );
  }
  return { key: chosen, character: art.character, file: `${art.kit}/${art.file}`, kit };
}
