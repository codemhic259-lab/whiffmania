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
 * Street Fighter 6 (Capcom) renders were saved by the site owner from the official site
 * (it refuses automated downloads), converted to WebP, also without permission yet.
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
  capcom: {
    game: 'street-fighter-6',
    name: 'STREET FIGHTER 6 official site',
    url: 'https://www.streetfighter.com/6/character',
    notice: '©CAPCOM',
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
  // Street Fighter 6 full-body renders (with their official paint-splash backdrops).
  'sf6-ryu': { kit: 'capcom', file: 'ryu.webp', character: 'Ryu', fit: 'tall' },
  'sf6-ken': { kit: 'capcom', file: 'ken.webp', character: 'Ken', fit: 'tall' },
  'sf6-luke': { kit: 'capcom', file: 'luke.webp', character: 'Luke', fit: 'tall' },
  'sf6-chun-li': { kit: 'capcom', file: 'chun-li.webp', character: 'Chun-Li', fit: 'tall' },
  'sf6-cammy': { kit: 'capcom', file: 'cammy.webp', character: 'Cammy', fit: 'tall' },
  'sf6-juri': { kit: 'capcom', file: 'juri.webp', character: 'Juri' },
  'sf6-akuma': { kit: 'capcom', file: 'akuma.webp', character: 'Akuma', fit: 'tall' },
  'sf6-m-bison': { kit: 'capcom', file: 'm-bison.webp', character: 'M. Bison', fit: 'tall' },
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

/** Short names a news story might use for a character (besides the full name). */
const ALIASES = {
  'ggst-sol': ['Sol'],
  'ggst-ky': ['Ky'],
  'ggst-ramlethal': ['Ramlethal'],
  'ggst-asuka': ['Asuka'],
  'tekken-jin': ['Jin'],
  'tekken-kazuya': ['Kazuya'],
  'tekken-paul': ['Paul'],
  'tekken-roger-jr': ['Roger Jr'],
  'ff-terry': ['Terry'],
  'ff-rock': ['Rock Howard'],
  'ff-laocorn': ['Laocorn'],
  'sf6-m-bison': ['Bison'],
  'sf6-chun-li': ['Chun Li'],
};

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const mentions = (text, name) =>
  new RegExp(`(^|[^\\p{L}])${escapeRe(name)}($|[^\\p{L}])`, 'u').test(text);

/**
 * Art for a news story's thumbnail: its `art` field, else a character the title or
 * summary names, else a fixed pick (by story id) from the game's portraits. Null when the
 * game has no art (Street Fighter 6) or the art is switched off.
 */
export function newsFanArt(item, monetization = {}) {
  const game = [].concat(item?.game ?? [])[0];
  if (item?.art) return resolveFanArt(item.art, game, monetization);
  const own = Object.entries(FAN_ART).filter(([, a]) => FAN_KITS[a.kit].game === game);
  const text = `${item?.title ?? ''} ${item?.summary ?? ''}`;
  const named = own.find(([key, a]) =>
    [a.character, ...(ALIASES[key] ?? [])].some((n) => mentions(text, n)),
  );
  if (named) return resolveFanArt(named[0], game, monetization);
  const pool = own.filter(([, a]) => a.fit !== 'scene').map(([key]) => key);
  if (!pool.length) return null;
  // Stable per story and spread out: rotate by the hour the story was published (stories
  // come out at different times), falling back to the id's characters.
  // Many stories carry a date only (midnight), so the id is mixed in as well.
  const hour = Math.floor(Date.parse(item?.publishedAt) / 3_600_000);
  const idSum = [...String(item?.id ?? '')].reduce((n, c) => n + c.charCodeAt(0), 0);
  const hash = (Number.isFinite(hour) ? Math.floor(hour / 24) + hour : 0) + idSum;
  return resolveFanArt(pool[hash % pool.length], game, monetization);
}

const nameKey = (s) =>
  String(s ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

/**
 * Official art for a character page, matched by start.gg's character name ("Sol" matches
 * "Sol Badguy", "Jin" matches "Jin Kazama"). Null when we have none.
 */
export function characterFanArt(gameId, name, monetization = {}) {
  const want = nameKey(name);
  const hit = Object.entries(FAN_ART).find(([, a]) => {
    if (FAN_KITS[a.kit].game !== gameId) return false;
    const full = nameKey(a.character);
    const first = nameKey(a.character.split(' ')[0]);
    return want === full || want === first;
  });
  return hit ? resolveFanArt(hit[0], gameId, monetization) : null;
}
