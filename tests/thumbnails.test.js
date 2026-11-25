import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ART, FAN_ART, FAN_KITS, resolveFanArt } from '../build/fan-art.js';
import { THEMES, thumbKind, thumbnailSvg } from '../build/thumbnails.js';
import { postThumbPaths } from '../build/thumb-paths.js';
import { postCardHtml, postBodyHtml } from '../build/blog-html.js';
import { cardPath } from '../build/share-cards.js';
import { GAMES, POSTS } from '../build/pages.js';

const GGST = 'guilty-gear-strive';

describe('fan-kit art', () => {
  it('only lists files that are in the repo, for a game the kit covers', () => {
    for (const [key, art] of Object.entries(FAN_ART)) {
      expect(existsSync(`build/fankit/${art.kit}/${art.file}`), key).toBe(true);
      expect(FAN_KITS[art.kit].game, key).toBeTruthy();
    }
  });

  it('defaults Guilty Gear posts to a fan-kit character and other games to none', () => {
    expect(resolveFanArt(undefined, GGST)?.key).toBe(DEFAULT_ART[GGST]);
    expect(resolveFanArt(undefined, 'tekken-8')).toBeNull();
  });

  it('rejects unknown art and art from another game', () => {
    expect(() => resolveFanArt('ggst-nobody', GGST)).toThrow(/unknown art/);
    expect(() => resolveFanArt('ggst-sol', 'tekken-8')).toThrow(/not tekken-8/);
  });

  it('marks art without permission so one switch can remove it', () => {
    expect(resolveFanArt('tekken-jin', 'tekken-8')?.kit.pendingPermission).toBe(true);
    expect(resolveFanArt('ff-terry', 'fatal-fury-city-of-the-wolves')?.fit).toBe('tall');
    expect(FAN_KITS.ggst.pendingPermission).toBeUndefined();
  });

  it('refuses the non-commercial fan kit once Ko-fi or affiliate links are on', () => {
    expect(() => resolveFanArt('ggst-sol', GGST, { kofi: 'whiffmania' })).toThrow(/non-commercial/);
    expect(() => resolveFanArt('ggst-sol', GGST, { amazonTag: 'wm-21' })).toThrow(/non-commercial/);
  });
});

describe('thumbnail motifs', () => {
  it('guesses from the title, and front matter wins', () => {
    expect(thumbKind({ title: 'Tekken 8 results: Atif beats Meo-IL' })).toBe('results');
    expect(thumbKind({ title: 'Best leverless controllers' })).toBe('gear');
    expect(thumbKind({ title: 'Roger Jr. release dates' })).toBe('release');
    expect(thumbKind({ title: 'Road to the Global Finals' })).toBe('mascot');
    expect(thumbKind({ title: 'Road to the Global Finals', thumb: 'results' })).toBe('results');
  });
});

describe('thumbnails', () => {
  it('has a look for every game', () => {
    for (const g of GAMES) expect(THEMES[g.id], g.id).toBeTruthy();
  });

  it('prints the copyright notice with fan art and the mascot without', () => {
    const withArt = thumbnailSvg(
      { title: 'Burst explained', game: GGST },
      { artHref: 'data:image/png;base64,AA==', artNotice: '© ARC SYSTEM WORKS' },
    );
    expect(withArt).toContain('© ARC SYSTEM WORKS');
    expect(withArt).toContain('<image href="data:image/png');
    const plain = thumbnailSvg({ title: 'Road to <again> & more', game: 'tekken-8' });
    expect(plain).not.toContain('<image');
    expect(plain).toContain('thumb-clip');
    expect(plain).toContain('&lt;AGAIN&gt;');
    expect(plain).toContain('&amp;');
    expect(plain).not.toContain('<AGAIN>');
  });

  it('is every post without a photo: cover, card and share image', () => {
    const post = POSTS.find((p) => !p.image);
    const paths = postThumbPaths(post);
    expect(cardPath({ kind: 'post', post })).toBe(paths.jpg);
    expect(postCardHtml(post, GAMES)).toContain(paths.webpSmall);
    expect(postBodyHtml(post)).toContain(paths.webp);
  });

  it('credits fan-kit art under the post cover', () => {
    const post = POSTS.find((p) => p.art);
    expect(post).toBeTruthy();
    const html = postBodyHtml(post);
    expect(html).toContain(post.art.kit.notice);
    expect(html).toContain(post.art.kit.url);
    expect(html).toContain(post.art.character);
  });
});
