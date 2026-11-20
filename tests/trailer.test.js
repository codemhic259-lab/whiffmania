import { describe, expect, it } from 'vitest';
import { renderTrailer, embedUrl } from '../src/sections/trailer.js';
import { CSP } from '../build/csp.js';
import games from '../src/data/games.json';
import { readFileSync } from 'node:fs';

const game = {
  id: 'tekken-8',
  name: 'Tekken 8',
  short: 'T8',
  trailer: { youtubeId: 'fehoyeYVOtE', title: 'Trailer <b>', channel: 'Publisher' },
};

describe('official trailer section', () => {
  it('loads nothing from YouTube until play is pressed', () => {
    const el = document.createElement('div');
    renderTrailer(el, game);
    expect(el.querySelector('iframe')).toBeNull();
    expect(el.querySelector('a').getAttribute('href')).toBe(
      'https://www.youtube.com/watch?v=fehoyeYVOtE',
    );
    expect(el.textContent).toContain('Trailer <b>'); // text, not markup
    expect(el.querySelector('b')).toBeNull();

    el.querySelector('button.trailer-play').click();
    const iframe = el.querySelector('iframe');
    expect(iframe.getAttribute('src')).toBe(embedUrl('fehoyeYVOtE'));
    expect(iframe.getAttribute('src')).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\//);
  });

  it('renders nothing without a valid YouTube id', () => {
    for (const trailer of [undefined, { youtubeId: 'bad id"><x' }, { youtubeId: '' }]) {
      const el = document.createElement('div');
      renderTrailer(el, { ...game, trailer });
      expect(el.children.length).toBe(0);
    }
  });

  it('every game has a well-formed trailer from an official channel', () => {
    for (const g of games) {
      expect(g.trailer?.youtubeId, g.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(g.trailer.title, g.id).toBeTruthy();
      expect(g.trailer.channel, g.id).toBeTruthy();
    }
  });

  it('only YouTube privacy-enhanced frames are allowed by the CSP', () => {
    expect(CSP).toContain('frame-src https://www.youtube-nocookie.com');
    const headers = readFileSync('public/_headers', 'utf8');
    expect(headers).toContain('frame-src https://www.youtube-nocookie.com;');
    expect(CSP).not.toMatch(/frame-src[^;]*(\*|youtube\.com)/);
  });
});
