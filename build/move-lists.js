/**
 * Move list index: /move-lists/guilty-gear-strive/.
 *
 * One permanent URL for "GGST move list" searches. It lists every character move list post,
 * so it stays current without hand edits: a blog post is a move list when its slug contains
 * "-move-list-".
 */

export const MOVE_LIST_GAME = 'guilty-gear-strive';
export const MOVE_LIST_PATH = `/move-lists/${MOVE_LIST_GAME}/`;

export const isMoveListPost = (post) => post.slug.includes('-move-list-');

/** "GGST Robo-Ky move list: ..." → "Robo-Ky". */
export const moveListCharacter = (post) =>
  (String(post.title).match(/^GGST (.+?) move list/i)?.[1] ?? post.title).trim();

/** The game's move list posts, A to Z by character. */
export const moveListPosts = (posts, gameId = MOVE_LIST_GAME) =>
  posts
    .filter((p) => p.game === gameId && isMoveListPost(p))
    .sort((a, b) => moveListCharacter(a).localeCompare(moveListCharacter(b)));

const listNames = (names) =>
  names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** Meta description and lede: names the characters while they fit in 170 characters. */
export function moveListSummary(posts) {
  const names = posts.map(moveListCharacter);
  const tail =
    'every special move and Overdrive in CLASSIC and NEXUS inputs, from the official lists.';
  const named = `Guilty Gear Strive move lists for ${listNames(names)}: ${tail}`;
  return named.length <= 170
    ? named
    : `Guilty Gear Strive move lists for ${names.length} characters: ${tail}`;
}

export const moveListLastmod = (posts) =>
  posts
    .map((p) => p.updatedAt ?? p.publishedAt)
    .sort()
    .at(-1);

/** Line under a move list post linking to the index. */
export const postMoveListLinkHtml = () =>
  `<p class="source-line">More characters on our <a class="text-link" href="${MOVE_LIST_PATH}">GGST move lists page</a>.</p>`;
