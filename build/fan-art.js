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

/** Every render we have, per kit: [key, file, character name, layout if not the kit's]. */
const KIT_ENTRIES = {
  // Guilty Gear -Strive- fan kit (square full-body renders). Lucy is excluded (see above).
  ggst: [
    ['ggst-sol', 'chara01_sol.webp', 'Sol Badguy'],
    ['ggst-ky', 'chara02_kyk.webp', 'Ky Kiske'],
    ['ggst-may', 'chara03_may.webp', 'May'],
    ['ggst-axl', 'chara04_axl.webp', 'Axl Low'],
    ['ggst-chipp', 'chara05_chipp.webp', 'Chipp Zanuff'],
    ['ggst-potemkin', 'chara06_pot.webp', 'Potemkin'],
    ['ggst-faust', 'chara07_fau.webp', 'Faust'],
    ['ggst-millia', 'chara08_mll.webp', 'Millia Rage'],
    ['ggst-zato', 'chara09_zat.webp', 'Zato-1'],
    ['ggst-ramlethal', 'chara10_ram.webp', 'Ramlethal Valentine'],
    ['ggst-leo', 'chara11_leo.webp', 'Leo Whitefang'],
    ['ggst-nagoriyuki', 'chara12_nag.webp', 'Nagoriyuki'],
    ['ggst-giovanna', 'chara13_gio.webp', 'Giovanna'],
    ['ggst-anji', 'chara14_anj.webp', 'Anji Mito'],
    ['ggst-i-no', 'chara15_ino.webp', 'I-No'],
    ['ggst-goldlewis', 'chara16_gld.webp', 'Goldlewis Dickinson'],
    ['ggst-jack-o', 'chara17_jko.webp', "Jack-O'"],
    ['ggst-happy-chaos', 'chara18_cos.webp', 'Happy Chaos'],
    ['ggst-baiken', 'chara19_bkn.webp', 'Baiken'],
    ['ggst-testament', 'chara20_tst.webp', 'Testament'],
    ['ggst-bridget', 'chara21_bgt.webp', 'Bridget'],
    ['ggst-sin', 'chara22_sin.webp', 'Sin Kiske'],
    ['ggst-bedman', 'chara23_bed.webp', 'Bedman?'],
    ['ggst-asuka', 'chara24_ask.webp', 'Asuka R♯'],
    ['ggst-johnny', 'chara25_jhn.webp', 'Johnny'],
    ['ggst-elphelt', 'chara26_elp.webp', 'Elphelt Valentine'],
    ['ggst-aba', 'chara27_aba.webp', 'A.B.A'],
    ['ggst-slayer', 'chara28_sly.webp', 'Slayer'],
    ['ggst-dizzy', 'chara29_dzy.webp', 'Queen Dizzy'],
    ['ggst-venom', 'chara30_ven.webp', 'Venom'],
    ['ggst-unika', 'chara31_uni.webp', 'Unika'],
    ['ggst-jam', 'chara33_jam.webp', 'Jam Kuradoberi'],
    ['ggst-robo-ky', 'chara34_rbk.webp', 'Robo-Ky'],
  ],
  // Tekken 8 character-select portraits from tekken.com (transparent, cut off at the waist).
  bandai: [
    ['tekken-kazuya', 'tk-kazuya.webp', 'Kazuya Mishima'],
    ['tekken-jin', 'tk-jin.webp', 'Jin Kazama'],
    ['tekken-king', 'tk-king.webp', 'King'],
    ['tekken-jun', 'tk-jun.webp', 'Jun Kazama'],
    ['tekken-paul', 'tk-paul-phoenix.webp', 'Paul Phoenix'],
    ['tekken-law', 'tk-law.webp', 'Marshall Law'],
    ['tekken-jack-8', 'tk-jack-8.webp', 'Jack-8'],
    ['tekken-lars', 'tk-lars-alexandersson.webp', 'Lars Alexandersson'],
    ['tekken-xiaoyu', 'tk-xiaoyu.webp', 'Ling Xiaoyu'],
    ['tekken-nina', 'tk-nina.webp', 'Nina Williams'],
    ['tekken-leroy', 'tk-leroy.webp', 'Leroy Smith'],
    ['tekken-asuka', 'tk-asuka.webp', 'Asuka Kazama'],
    ['tekken-lili', 'tk-lili.webp', 'Lili'],
    ['tekken-hwoarang', 'tk-hworang.webp', 'Hwoarang'],
    ['tekken-claudio', 'tk-claudio.webp', 'Claudio Serafino'],
    ['tekken-azucena', 'tk-azucena-milagros-ortiz-castillo.webp', 'Azucena'],
    ['tekken-raven', 'tk-raven.webp', 'Raven'],
    ['tekken-leo', 'tk-leo.webp', 'Leo'],
    ['tekken-steve', 'tk-steve-fox.webp', 'Steve Fox'],
    ['tekken-kuma', 'tk-kuma.webp', 'Kuma'],
    ['tekken-yoshimitsu', 'tk-yoshimitsu.webp', 'Yoshimitsu'],
    ['tekken-shaheen', 'tk-shaheen.webp', 'Shaheen'],
    ['tekken-dragunov', 'tk-sergei-dragunov.webp', 'Sergei Dragunov'],
    ['tekken-feng', 'tk-feng-wei.webp', 'Feng Wei'],
    ['tekken-panda', 'tk-panda.webp', 'Panda'],
    ['tekken-lee', 'tk-lee-chaolan.webp', 'Lee Chaolan'],
    ['tekken-alisa', 'tk-alisa-bosconovitch.webp', 'Alisa Bosconovitch'],
    ['tekken-zafina', 'tk-zafina.webp', 'Zafina'],
    ['tekken-devil-jin', 'tk-devil-jin.webp', 'Devil Jin'],
    ['tekken-victor', 'tk-victor-chevalier.webp', 'Victor Chevalier'],
    ['tekken-reina', 'tk-reina.webp', 'Reina'],
    ['tekken-eddy', 'tk-eddy.webp', 'Eddy Gordo'],
    ['tekken-clive', 'tk-clive.webp', 'Clive Rosfield'],
    ['tekken-anna', 'tk-anna.webp', 'Anna Williams'],
    ['tekken-fahkumram', 'tk-fahkumram.webp', 'Fahkumram'],
    ['tekken-armor-king', 'tk-armor-king.webp', 'Armor King'],
    ['tekken-miary-zo', 'tk-miary-zo.webp', 'Miary Zo'],
    ['tekken-kunimitsu', 'tk-kunimitsu.webp', 'Kunimitsu'],
    ['tekken-bob', 'tk-bob.webp', 'Bob'],
    ['tekken-roger-jr', 'tk-roger-jr.webp', 'Roger Jr.'],
  ],
  // Fatal Fury: City of the Wolves full-body renders, named as SNK's site names them.
  snk: [
    ['ff-terry', 'ff-terry.webp', 'Terry Bogard'],
    ['ff-rock', 'ff-rock.webp', 'Rock Howard'],
    ['ff-mr-karate', 'ff-mrkarate.webp', 'Mr. Karate'],
    ['ff-laocorn', 'ff-laocorn.webp', 'Laocorn Gaudeamus'],
    ['ff-andy', 'ff-andy.webp', 'Andy Bogard'],
    ['ff-billy', 'ff-billy.webp', 'Billy Kane'],
    ['ff-blue-mary', 'ff-bluemary.webp', 'Blue Mary'],
    ['ff-chun-li', 'ff-chun-li.webp', 'Chun-Li'],
    ['ff-cristiano', 'ff-cr7.webp', 'Cristiano Ronaldo'],
    ['ff-kim-dong-hwan', 'ff-donghwan.webp', 'Kim Dong Hwan'],
    ['ff-ken-ryuguji', 'ff-draken.webp', 'Ken Ryuguji'],
    ['ff-duck-king', 'ff-duck.webp', 'Duck King'],
    ['ff-ganacci', 'ff-ganacci.webp', 'Salvatore Ganacci'],
    ['ff-gato', 'ff-gato.webp', 'Gato'],
    ['ff-geese', 'ff-geese.webp', 'Nightmare Geese'],
    ['ff-hokutomaru', 'ff-hokutomaru.webp', 'Hokutomaru'],
    ['ff-hotaru', 'ff-hotaru.webp', 'Hotaru Futaba'],
    ['ff-kim-jae-hoon', 'ff-jaehoon.webp', 'Kim Jae Hoon'],
    ['ff-b-jenet', 'ff-jenet.webp', 'B. Jenet'],
    ['ff-joe', 'ff-joe.webp', 'Joe Higashi'],
    ['ff-kain', 'ff-kain.webp', 'Kain R. Heinlein'],
    ['ff-kim-kaphwan', 'ff-kaphwan.webp', 'Kim Kaphwan'],
    ['ff-ken', 'ff-ken.webp', 'Ken'],
    ['ff-kenshiro', 'ff-kenshiro.webp', 'Kenshiro'],
    ['ff-kevin', 'ff-kevin.webp', 'Kevin Rian'],
    ['ff-krauser', 'ff-krauser.webp', 'Wolfgang Krauser'],
    ['ff-marco', 'ff-marco.webp', 'Marco Rodrigues'],
    ['ff-manjiro', 'ff-mikey.webp', 'Manjiro Sano'],
    ['ff-mr-big', 'ff-mrbig.webp', 'Mr. Big'],
    ['ff-preecha', 'ff-preecha.webp', 'Preecha'],
    ['ff-rick', 'ff-rick.webp', 'Rick Strowd'],
    ['ff-tizoc', 'ff-tizoc.webp', 'Tizoc'],
    ['ff-vox', 'ff-vox.webp', 'Vox Reaper'],
  ],
  // Street Fighter 6 renders saved by the site owner from streetfighter.com.
  capcom: [
    ['sf6-ryu', 'ryu.webp', 'Ryu'],
    ['sf6-ken', 'ken.webp', 'Ken'],
    ['sf6-luke', 'luke.webp', 'Luke'],
    ['sf6-chun-li', 'chun-li.webp', 'Chun-Li'],
    ['sf6-cammy', 'cammy.webp', 'Cammy'],
    ['sf6-juri', 'juri.webp', 'Juri', 'full'],
    ['sf6-akuma', 'akuma.webp', 'Akuma'],
    ['sf6-m-bison', 'm-bison.webp', 'M. Bison'],
  ],
};
const KIT_FIT = { ggst: 'full', bandai: 'bust', snk: 'tall', capcom: 'tall' };

/** Characters available as `art:` in a post's front matter, by key. */
export const FAN_ART = Object.fromEntries(
  Object.entries(KIT_ENTRIES).flatMap(([kit, list]) =>
    list.map(([key, file, character, fit]) => [
      key,
      { kit, file, character, fit: fit ?? KIT_FIT[kit] },
    ]),
  ),
);

/** Used when a post of this game names no `art`. */
export const DEFAULT_ART = { 'guilty-gear-strive': 'ggst-sol' };

/**
 * Guest characters: art from their home game that posts about another game may use,
 * because the character is in that game too (art key → the other games' ids).
 */
export const GUEST_ART = {
  // Tekken 8's Reina, Fatal Fury: City of the Wolves Season 3 DLC (December 2026).
  'tekken-reina': ['fatal-fury-city-of-the-wolves'],
};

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
  if (kit.game !== game && !GUEST_ART[chosen]?.includes(game)) {
    throw new Error(`art "${chosen}" is ${kit.game} art, not ${game}`);
  }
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
  if (!want) return null;
  const own = Object.entries(FAN_ART).filter(([, a]) => FAN_KITS[a.kit].game === gameId);
  const words = (a) => a.character.split(' ');
  // Full name first, then first name ("Jin" → Jin Kazama), then surname ("Law" →
  // Marshall Law), so "Jin" never lands on Devil Jin and "King" never on Armor King.
  const hit =
    own.find(([, a]) => nameKey(a.character) === want) ??
    own.find(([, a]) => nameKey(words(a)[0]) === want) ??
    own.find(([, a]) => nameKey(words(a).at(-1)) === want);
  return hit ? resolveFanArt(hit[0], gameId, monetization) : null;
}
