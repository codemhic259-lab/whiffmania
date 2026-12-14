import { describe, expect, it } from 'vitest';
import {
  MOVE_LIST_PATH,
  isMoveListPost,
  moveListCharacter,
  moveListLastmod,
  moveListPosts,
  moveListSummary,
  postMoveListLinkHtml,
} from '../build/move-lists.js';
import { MOVE_LIST_POSTS, pageById } from '../build/pages.js';

const post = (name, extra = {}) => ({
  slug: `guilty-gear-strive-${name.toLowerCase()}-move-list-specials-overdrives-nexus-inputs`,
  title: `GGST ${name} move list: specials, Overdrives and NEXUS inputs`,
  game: 'guilty-gear-strive',
  publishedAt: '2026-12-14T10:00:00Z',
  ...extra,
});

describe('move list index', () => {
  it('spots move list posts and names the character', () => {
    expect(isMoveListPost(post('Sol'))).toBe(true);
    expect(isMoveListPost({ slug: 'guilty-gear-strive-ver-2-04-patch-notes' })).toBe(false);
    expect(moveListCharacter(post('Robo-Ky'))).toBe('Robo-Ky');
  });

  it('keeps one game, sorted A to Z by character', () => {
    const posts = [post('Sol'), post('Jam'), post('Ky', { game: 'tekken-8' }), post('May')];
    expect(moveListPosts(posts).map(moveListCharacter)).toEqual(['Jam', 'May', 'Sol']);
  });

  it('names the characters while the summary fits, then counts them', () => {
    expect(moveListSummary([post('Sol'), post('Ky')])).toMatch(/for Sol and Ky:/);
    const many = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map((c) => post(`Fighter${c}`));
    const summary = moveListSummary(many);
    expect(summary).toMatch(/for 26 characters:/);
    expect(summary.length).toBeLessThanOrEqual(170);
  });

  it('uses the newest update as lastmod', () => {
    expect(moveListLastmod([post('Sol'), post('Ky', { updatedAt: '2026-12-20T00:00:00Z' })])).toBe(
      '2026-12-20T00:00:00Z',
    );
  });

  it('links posts to the index', () => {
    expect(postMoveListLinkHtml()).toContain(`href="${MOVE_LIST_PATH}"`);
  });

  it('registers the page with a short title and description', () => {
    const page = pageById('move-lists-ggst');
    expect(MOVE_LIST_POSTS.length).toBeGreaterThan(0);
    expect(page.path).toBe(MOVE_LIST_PATH);
    expect(page.title.length).toBeLessThanOrEqual(65);
    expect(page.description.length).toBeLessThanOrEqual(170);
  });
});
