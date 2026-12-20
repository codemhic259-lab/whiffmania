import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DEFAULT_ART, FAN_ART, FAN_KITS, newsFanArt, resolveFanArt } from '../build/fan-art.js';
import { newsThumbPaths } from '../src/lib/thumbs.js';
import { renderNews } from '../src/sections/news.js';
import { THEMES, thumbKind, thumbnailSvg } from '../build/thumbnails.js';
import { postThumbPaths } from '../build/thumb-paths.js';
import { postCardHtml, postBodyHtml } from '../build/blog-html.js';
import { escapeHtml } from '../build/blog.js';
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

  it('lets a guest character use their home game art in the game they guest in', () => {
    const art = resolveFanArt('tekken-reina', 'fatal-fury-city-of-the-wolves');
    expect(art?.character).toBe('Reina');
    expect(art?.kit.game).toBe('tekken-8');
    expect(() => resolveFanArt('tekken-reina', GGST)).toThrow(/not guilty-gear-strive/);
  });

  it('marks art without permission so one switch can remove it', () => {
    expect(resolveFanArt('tekken-jin', 'tekken-8')?.kit.pendingPermission).toBe(true);
    expect(FAN_KITS.ggst.pendingPermission).toBeUndefined();
  });

  it('has no SNK art at all (SNK declined permission)', () => {
    expect(FAN_KITS.snk).toBeUndefined();
    expect(Object.values(FAN_ART).some((a) => a.kit === 'snk')).toBe(false);
    expect(() => resolveFanArt('ff-terry', 'fatal-fury-city-of-the-wolves')).toThrow(/unknown art/);
  });

  it('drops the non-commercial fan kit once Ko-fi or affiliate links are on', () => {
    expect(resolveFanArt('ggst-sol', GGST, { kofi: 'whiffmania' })).toBeNull();
    expect(resolveFanArt('ggst-sol', GGST, { amazonTag: 'wm-21' })).toBeNull();
    expect(resolveFanArt(undefined, GGST, { amazonTag: 'wm-21' })).toBeNull();
    // Other kits are unaffected.
    expect(resolveFanArt('tekken-jin', 'tekken-8', { amazonTag: 'wm-21' })).toBeTruthy();
  });

  it('gives every game its own original motif for posts without official art', () => {
    expect(thumbKind({ title: 'Heat explained', game: 'tekken-8' })).toBe('fist');
    expect(thumbKind({ title: 'Drive explained', game: 'street-fighter-6' })).toBe('spray');
    expect(thumbKind({ title: 'Heat explained' })).toBe('mascot');
  });

  it('gives Guilty Gear posts an original guitar motif when the fan kit is off', () => {
    expect(thumbKind({ title: 'Burst explained', game: GGST })).toBe('guitar');
    expect(thumbnailSvg({ title: 'Burst explained', game: GGST })).not.toContain('<image');
  });
});

describe('news thumbnails', () => {
  const story = (over) => ({
    id: 'n-test',
    game: 'tekken-8',
    title: 'Something happened',
    summary: '',
    category: 'Esports',
    publishedAt: '2026-11-20T10:00:00Z',
    readMinutes: 2,
    source: { name: 'Example', url: 'https://example.com/a' },
    ...over,
  });

  it('shows a character the story names, else a stable pick from its own game', () => {
    // A character from another game never crosses over.
    expect(newsFanArt(story({ title: 'Laocorn is out' }))?.kit.game).toBe('tekken-8');
    // Fatal Fury has no art (SNK declined permission), so its stories get none.
    expect(
      newsFanArt(story({ game: 'fatal-fury-city-of-the-wolves', title: 'Laocorn is out' })),
    ).toBe(null);
    const pick = newsFanArt(story());
    expect(pick?.kit.game).toBe('tekken-8');
    expect(newsFanArt(story())?.key).toBe(pick.key);
    expect(newsFanArt(story({ game: 'street-fighter-6', title: 'Juri wins' }))?.key).toBe(
      'sf6-juri',
    );
    expect(newsFanArt(story({ game: 'street-fighter-6' }))?.kit.notice).toBe('©CAPCOM');
  });

  it('spreads date-only stories across characters', () => {
    const keys = new Set(
      ['a', 'b', 'c', 'd', 'e', 'f'].map(
        (id) =>
          newsFanArt(story({ id: `n-${id}`, game: 'street-fighter-6', publishedAt: '2026-11-01' }))
            ?.key,
      ),
    );
    expect(keys.size).toBeGreaterThan(2);
  });

  it('puts the thumbnail on each card and falls back to the drawn cover if it is missing', () => {
    const el = document.createElement('div');
    renderNews(el, [story({ featured: true }), story({ id: 'n-two' })], { root: el });
    const imgs = el.querySelectorAll('.news-thumb img');
    expect(imgs).toHaveLength(2);
    expect(imgs[0].getAttribute('src')).toBe(newsThumbPaths({ id: 'n-test' }).webp);
    expect(imgs[1].getAttribute('src')).toBe(newsThumbPaths({ id: 'n-two' }).webpSmall);
    const two = newsThumbPaths({ id: 'n-two' });
    expect(imgs[1].getAttribute('srcset')).toBe(
      `${two.webp400} 400w, ${two.webpSmall} 640w, ${two.webp800} 800w, ${two.webp} 1200w`,
    );
    imgs[1].dispatchEvent(new Event('error'));
    expect(el.querySelectorAll('.news-thumb')).toHaveLength(1);
    expect(el.querySelector('.story-cover')).toBeTruthy();
  });

  it('loads the lead image straight away only on the full News list', () => {
    const lead = (opts) => {
      const el = document.createElement('div');
      renderNews(el, [story({ featured: true }), story({ id: 'n-two' })], { root: el, ...opts });
      return el.querySelector('.news-thumb img').getAttribute('loading');
    };
    expect(lead({})).toBe('eager'); // News page: the lead story is at the top
    expect(lead({ limit: 4 })).toBe('lazy'); // home page: far down the page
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

  it('gives Fatal Fury posts an original wolf motif instead of the mascot', () => {
    const ff = 'fatal-fury-city-of-the-wolves';
    expect(thumbKind({ title: 'REV system explained', game: ff })).toBe('wolf');
    // Results, gear and release posts keep their own motifs.
    expect(thumbKind({ title: 'Go1 wins the title', game: ff })).toBe('results');
    expect(thumbnailSvg({ title: 'REV system explained', game: ff })).not.toContain('<image');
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
    const plain = thumbnailSvg({
      title: 'Road to <again> & more',
      game: 'tekken-8',
      thumb: 'mascot',
    });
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
    // Cards (~400px) and covers (~820px) can each pick a copy close to their size.
    for (const html of [postCardHtml(post, GAMES), postBodyHtml(post)]) {
      expect(html).toContain(`${paths.webp400} 400w`);
      expect(html).toContain(`${paths.webp800} 800w`);
      expect(html).toContain(`${paths.webp} 1200w`);
    }
    expect(postBodyHtml(post)).toContain(paths.webp);
  });

  it('credits fan-kit art under the post cover', () => {
    const post = POSTS.find((p) => p.art);
    expect(post).toBeTruthy();
    const html = postBodyHtml(post);
    expect(html).toContain(escapeHtml(post.art.kit.notice));
    expect(html).toContain(post.art.kit.url);
    expect(html).toContain(post.art.character);
  });
});
