import { describe, expect, it } from 'vitest';
import {
  hubBodyHtml,
  hubForPost,
  hubSummary,
  hubIndexHtml,
  hubTitle,
  isPatchPost,
  patchVersion,
  keyFactsHtml,
  patchHubs,
} from '../build/patch-notes.js';
import { PAGES, PATCH_HUBS, POSTS } from '../build/pages.js';

const games = [
  { id: 'tekken-8', name: 'Tekken 8', short: 'T8' },
  { id: 'guilty-gear-strive', name: 'Guilty Gear -Strive-', short: 'GGST' },
  { id: 'street-fighter-6', name: 'Street Fighter 6', short: 'SF6' },
];
const post = (slug, game, publishedAt, html = '') => ({
  slug,
  game,
  publishedAt,
  title: slug,
  description: `About ${slug}.`,
  html,
});
const posts = [
  post('ggst-patch-notes-2-03', 'guilty-gear-strive', '2026-09-01T00:00:00Z'),
  post(
    'ggst-patch-notes-2-04',
    'guilty-gear-strive',
    '2026-12-11T00:00:00Z',
    '<h2 id="key-facts">Key facts</h2>\n<ul><li>Fact</li></ul><p>x</p>',
  ),
  post('tekken-8-patch-notes-v3', 'tekken-8', '2026-11-20T00:00:00Z'),
  post('sf6-beginners-guide', 'street-fighter-6', '2026-12-01T00:00:00Z'),
];

describe('patch notes hubs', () => {
  it("doesn't repeat the game name in the hub summary", () => {
    const game = { id: 'fatal-fury-city-of-the-wolves', name: 'Fatal Fury: City of the Wolves' };
    const hub = {
      game,
      posts: [{ description: 'Fatal Fury: City of the Wolves Ver. 3.5.3 adds Gao.' }],
    };
    expect(hubSummary(hub)).toBe(
      'Latest update: Fatal Fury: City of the Wolves Ver. 3.5.3 adds Gao.',
    );
  });

  it('counts posts flagged patch: true as patch posts', () => {
    expect(isPatchPost({ slug: 'fatal-fury-ver-3-5-3-gao-boss', patch: true })).toBe(true);
    expect(isPatchPost({ slug: 'fatal-fury-ver-3-5-3-gao-boss' })).toBe(false);
  });

  it('groups patch posts by game, newest first, and skips games without one', () => {
    const hubs = patchHubs(posts, games);
    expect(hubs.map((h) => h.game.id)).toEqual(['tekken-8', 'guilty-gear-strive']);
    expect(hubs[1].posts.map((p) => p.slug)).toEqual([
      'ggst-patch-notes-2-04',
      'ggst-patch-notes-2-03',
    ]);
    expect(isPatchPost(posts[3])).toBe(false);
    expect(hubForPost(posts[3], hubs)).toBeNull();
    expect(hubForPost(posts[0], hubs).game.id).toBe('guilty-gear-strive');
  });

  it('uses search wording and the latest patch month in the title', () => {
    const [, ggst] = patchHubs(posts, games);
    expect(hubTitle(ggst)).toBe('GGST Patch Notes: Latest Update (December 2026)');
  });

  it('leads the title with the latest version number when the post title has one', () => {
    const game = { id: 'guilty-gear-strive', short: 'GGST' };
    const latest = {
      title: 'Guilty Gear Strive Ver. 2.05 patch notes',
      publishedAt: '2026-12-24T00:00:00Z',
    };
    expect(hubTitle({ game, posts: [latest] })).toBe('GGST Patch Notes Ver. 2.05 (December 2026)');
    expect(patchVersion({ title: 'Tekken 8 patch notes 3.03.06: Event Lounge' })).toBe('3.03.06');
    expect(patchVersion({ title: 'Tekken 8 patch v3.03.01: Roger Jr.' })).toBe('3.03.01');
    expect(patchVersion({ title: 'Fatal Fury CotW Ver. 3.5.3: Gao boss' })).toBe('3.5.3');
    expect(
      patchVersion({ title: 'SF6 patch notes, 17 December 2026: Drive Impact' }),
    ).toBeUndefined();
  });

  it('shows the latest key facts and lists earlier patches', () => {
    const [, ggst] = patchHubs(posts, games);
    expect(keyFactsHtml(ggst.posts[0])).toBe('<ul><li>Fact</li></ul>');
    const html = hubBodyHtml(ggst, { postList: (ps) => ps.map((p) => p.slug).join(',') });
    expect(html).toContain('<ul><li>Fact</li></ul>');
    expect(html).toContain('href="/blog/ggst-patch-notes-2-04/"');
    expect(html).toContain('Earlier patches');
    const single = hubBodyHtml(patchHubs(posts, games)[0], { postList: () => 'LIST' });
    expect(single).toContain('Patch history');
    expect(single).not.toContain('LIST');
    expect(html).toContain('ggst-patch-notes-2-03');
    expect(hubIndexHtml(patchHubs(posts, games))).toContain('href="/patch-notes/tekken-8/"');
  });

  it('builds a page for every real game with a patch post', () => {
    expect(PATCH_HUBS.length).toBeGreaterThan(0);
    for (const hub of PATCH_HUBS) {
      const page = PAGES.find((p) => p.id === `patch-${hub.game.id}`);
      expect(page.path).toBe(`/patch-notes/${hub.game.id}/`);
      expect(page.title.length).toBeLessThanOrEqual(65);
    }
    expect(POSTS.filter(isPatchPost).length).toBe(
      PATCH_HUBS.reduce((n, h) => n + h.posts.length, 0),
    );
  });
});
