import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { SECTIONS, isLiveSection } from '../src/sections/index.js';

describe('which sections the browser re-renders', () => {
  it('re-renders only sections with buttons, timers or relative dates', () => {
    const live = Object.keys(SECTIONS).filter((name) => isLiveSection(name, document));
    expect(live.sort()).toEqual(
      [
        'game-filter',
        'hero-stats',
        'interviews',
        'live-banner',
        'news',
        'player-quotes',
        'search',
        'showdowns',
        'trailer',
      ].sort(),
    );
  });

  it('never re-renders brackets: the jump menu is wired on the prerendered HTML', () => {
    expect(isLiveSection('brackets', document)).toBe(false);
  });

  it('keeps interactive renderers marked live', () => {
    // A renderer that attaches events or timers must belong to a live section.
    const interactive = {
      'showdowns.js': 'showdowns',
      'trailer.js': 'trailer',
      'interviews.js': 'interviews',
      'news.js': 'news',
    };
    for (const [file, section] of Object.entries(interactive)) {
      const src = readFileSync(`src/sections/${file}`, 'utf8');
      expect(/addEventListener|setInterval|on: \{/.test(src), file).toBe(true);
      expect(SECTIONS[section].live, section).toBeTruthy();
    }
  });
});

describe('player data only where names are linked', () => {
  it('sections marked players:false never use the player index', () => {
    const files = {
      'hero-stats': 'chrome.js',
      'game-filter': 'games.js',
      news: 'news.js',
      showdowns: 'showdowns.js',
      trailer: 'trailer.js',
    };
    for (const [name, file] of Object.entries(files)) {
      expect(SECTIONS[name].players, name).toBe(false);
      const src = readFileSync(`src/sections/${file}`, 'utf8');
      // games.js also holds the game cards and circuits, which do use players.
      const fn =
        name === 'game-filter'
          ? src.slice(
              src.indexOf('export function renderGameFilter'),
              src.indexOf('const upcoming'),
            )
          : src;
      expect(/\bplayers\b|playerName|playerLink/.test(fn), `${name} uses player data`).toBe(false);
    }
  });
});

describe('bracket jump menu', () => {
  it('scrolls to the chosen bracket on prerendered HTML', async () => {
    const { wireBracketJump } = await import('../src/sections/brackets.js');
    const container = document.createElement('div');
    const card = document.createElement('article');
    card.id = 'b-test';
    let scrolled = false;
    card.scrollIntoView = () => {
      scrolled = true;
    };
    container.append(card);
    const select = document.createElement('select');
    for (const id of ['b-other', 'b-test']) {
      const o = document.createElement('option');
      o.value = id;
      select.append(o);
    }
    wireBracketJump(select, container);
    wireBracketJump(select, container); // second call is a no-op
    select.value = 'b-test';
    select.dispatchEvent(new Event('change'));
    expect(scrolled).toBe(true);
    expect(window.location.hash).toBe('#b-test');
  });
});
