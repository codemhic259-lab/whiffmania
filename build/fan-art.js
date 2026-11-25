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
 * Tekken 8 (Bandai Namco) and Fatal Fury (SNK) art is taken unmodified from the
 * publishers' own websites WITHOUT permission yet (permission requests pending; the site
 * owner chose to use it meanwhile). It is credited with each publisher's notice, and
 * PENDING_PERMISSION_ART = false removes all of it in one change if a publisher objects.
 * Street Fighter 6 has none: Capcom's site refuses automated downloads.
 */

/** Set to false to stop using every piece of art that has no permission yet. */
export const PENDING_PERMISSION_ART = true;

export const FAN_KITS = {
  ggst: {
    game: 'guilty-gear-strive',
    name: 'Guilty Gear -Strive- fan kit',
    url: 'https://www.guiltygear.com/ggst/en/fankit/',
    notice: '© ARC SYSTEM WORKS',
    nonCommercial: true,
  },
  bandai: {
    game: 'tekken-8',
    name: 'TEKKEN 8 official site',
    url: 'https://tekken.com/fighters',
    notice: 'TEKKEN™8 & ©Bandai Namco Entertainment Inc.',
    pendingPermission: true,
  },
  snk: {
    game: 'fatal-fury-city-of-the-wolves',
    name: 'FATAL FURY: City of the Wolves official site',
    url: 'https://www.snk-corp.co.jp/us/games/fatalfury-cotw/characters/',
    notice: '©SNK',
    pendingPermission: true,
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
  // Tekken 8 character-select portraits (transparent, cut off at the waist) and one scene.
  'tekken-jin': {
    kit: 'bandai',
    file: 'jin-fighter-select.webp',
    character: 'Jin Kazama',
    fit: 'bust',
  },
  'tekken-kazuya': {
    kit: 'bandai',
    file: 'kazuya-fighter-select.webp',
    character: 'Kazuya Mishima',
    fit: 'bust',
  },
  'tekken-king': {
    kit: 'bandai',
    file: 'king-fighter-select.webp',
    character: 'King',
    fit: 'bust',
  },
  'tekken-paul': {
    kit: 'bandai',
    file: 'paul-fighter-select.webp',
    character: 'Paul Phoenix',
    fit: 'bust',
  },
  'tekken-roger-jr': {
    kit: 'bandai',
    file: 'tk8-roger-jr-crop.png',
    character: 'Roger Jr.',
    fit: 'scene',
  },
  // Fatal Fury: City of the Wolves full-body renders.
  'ff-terry': {
    kit: 'snk',
    file: 'character_main_terry.png',
    character: 'Terry Bogard',
    fit: 'tall',
  },
  'ff-rock': { kit: 'snk', file: 'character_main_rock.png', character: 'Rock Howard', fit: 'tall' },
  'ff-mr-karate': {
    kit: 'snk',
    file: 'character_main_karate.webp',
    character: 'Mr. Karate',
    fit: 'tall',
  },
  'ff-laocorn': {
    kit: 'snk',
    file: 'character_main_laocorn.webp',
    character: 'Laocorn Gaudeamus',
    fit: 'tall',
  },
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
  // Switched off: the post falls back to its original thumbnail motif.
  if (kit.pendingPermission && !PENDING_PERMISSION_ART) return null;
  if (kit.nonCommercial && (monetization.kofi || monetization.amazonTag)) {
    throw new Error(
      `${kit.name} art is for non-commercial use only: remove it before switching on Ko-fi or affiliate links`,
    );
  }
  return {
    key: chosen,
    character: art.character,
    file: `${art.kit}/${art.file}`,
    fit: art.fit ?? 'full',
    kit,
  };
}
