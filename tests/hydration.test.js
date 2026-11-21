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
