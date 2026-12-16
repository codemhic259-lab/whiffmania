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
        'updated',
      ].sort(),
    );
  });

  it('leaves the "Data updated" time to the browser, so data refreshes do not change every page', () => {
    expect(SECTIONS.updated.prerender).toBe(false);
    expect(isLiveSection('updated', document)).toBe(true);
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

describe('hero stats on prerendered pages', () => {
  const day = 86400000;
  const emptyStats = () => {
    const el = document.createElement('div');
    el.dataset.section = 'hero-stats';
    document.body.replaceChildren(el);
    return el;
  };
  const build = async (startsAt) => {
    const { renderHeroStats } = await import('../src/sections/chrome.js');
    const el = emptyStats();
    renderHeroStats(el, {
      games: [{ id: 'tekken-8', short: 'T8' }],
      showdowns: [
        { tier: 'Finals', name: 'World Final', city: 'Tokyo', startsAt, game: 'tekken-8' },
      ],
    });
    return el;
  };

  it('are not re-rendered while their countdowns are current', async () => {
    const { refreshHeroStats } = await import('../src/sections/chrome.js');
    const el = await build(new Date(Date.now() + 10 * day + 3600000).toISOString());
    const first = el.firstElementChild;
    const before = el.textContent;
    expect(refreshHeroStats(document)).toBe(false);
    expect(el.firstElementChild).toBe(first); // the same nodes, not re-rendered
    expect(el.textContent).toBe(before);
  });

  it('update a countdown that has moved on in place', async () => {
    const { refreshHeroStats } = await import('../src/sections/chrome.js');
    const el = await build(new Date(Date.now() + 10 * day + 3600000).toISOString());
    expect(el.textContent).toContain('10 days');
    el.querySelector('[data-until]').dataset.days = '12'; // as if built two days ago
    el.querySelector('.stat-value').textContent = '12 days';
    expect(refreshHeroStats(document)).toBe(false);
    expect(el.querySelector('.stat-value').textContent).toBe('10 days');
  });

  it('are re-rendered once a counted-down event has started, or when empty', async () => {
    const { refreshHeroStats } = await import('../src/sections/chrome.js');
    const el = await build(new Date(Date.now() + day).toISOString());
    el.querySelector('[data-until]').dataset.until = new Date(Date.now() - 1000).toISOString();
    expect(refreshHeroStats(document)).toBe(true);
    emptyStats();
    expect(refreshHeroStats(document)).toBe(true);
  });
});
