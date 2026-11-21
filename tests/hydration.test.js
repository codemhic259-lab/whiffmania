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
        'news',
        'player-quotes',
        'showdowns',
        'trailer',
      ].sort(),
    );
  });

  it('re-renders brackets only where the jump menu is', () => {
    const root = document.createElement('div');
    expect(isLiveSection('brackets', root)).toBe(false);
    const select = document.createElement('select');
    select.dataset.bracketSelect = '';
    root.append(select);
    expect(isLiveSection('brackets', root)).toBe(true);
  });

  it('keeps interactive renderers marked live', () => {
    // A renderer that attaches events or timers must belong to a live section.
    const interactive = {
      'showdowns.js': 'showdowns',
      'trailer.js': 'trailer',
      'interviews.js': 'interviews',
      'news.js': 'news',
      'brackets.js': 'brackets',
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
