import { describe, expect, it } from 'vitest';
import { seriesHtml } from '../build/series-html.js';
import series from '../src/data/series.json';
import startggEvents from '../src/data/startgg-events.json';
import manualBrackets from '../src/data/brackets.json';
import games from '../src/data/games.json';

const SERIES = [
  {
    id: 'ptl',
    game: 'tekken-8',
    name: 'Pakistan Tekken League 2026',
    brackets: ['b-1', 'b-2', 'b-3'],
  },
];
const bracket = (id, n, champion, entrants) => ({
  id,
  event: `Pakistan Tekken League 2026 – Stage ${n}`,
  champion,
  entrants,
  dateLabel: `${n} May 2026`,
  location: 'Lahore, PK',
});

describe('tournament series panel', () => {
  const html = seriesHtml(
    'tekken-8',
    SERIES,
    [bracket('b-1', 1, 'Esharib', 117), bracket('b-2', 2, 'M. Zubair', 132)],
    [{ name: 'M. Zubair', slug: 'm-zubair' }],
  );

  it('shows each loaded stage with its champion, entrants and bracket link', () => {
    expect(html).toContain('<span>Stage 1</span>');
    expect(html).toContain('Esharib');
    expect(html).toContain('href="/players/m-zubair/"');
    expect(html).toContain('117 entrants');
    expect(html).toContain('href="/brackets/#b-2"');
    // Stage 3's bracket isn't loaded, so it's left out rather than guessed.
    expect(html).not.toContain('Stage 3');
  });

  it('sums the stages and names the city from the brackets', () => {
    expect(html).toContain('2 offline stages in Lahore, 249 entrants in total');
  });

  it('keeps a finale out of the stage count and shows it in progress', () => {
    const finale = {
      ...bracket('b-3', 3, undefined, 124),
      event: 'Pakistan Tekken League 2026 – Finale LCQ',
      inProgress: true,
    };
    const out = seriesHtml(
      'tekken-8',
      SERIES,
      [bracket('b-1', 1, 'Esharib', 117), bracket('b-2', 2, 'M. Zubair', 132), finale],
      [],
    );
    expect(out).toContain('2 offline stages in Lahore, 249 entrants in total, then the finale');
    expect(out).toContain('<span>Finale LCQ</span>');
    expect(out).toContain('In progress · 124 entrants');
  });

  it('renders nothing for other games or when no stage is loaded', () => {
    expect(seriesHtml('street-fighter-6', SERIES, [bracket('b-1', 1, 'X', 10)])).toBe('');
    expect(seriesHtml('tekken-8', SERIES, [])).toBe('');
  });
});

describe('series data', () => {
  it('only uses known games and brackets the site pulls', () => {
    const known = new Set([...startggEvents, ...manualBrackets].map((b) => b.id));
    const gameIds = games.map((g) => g.id);
    for (const s of series) {
      expect(gameIds, s.id).toContain(s.game);
      for (const id of s.brackets) expect(known.has(id), `${s.id}: ${id}`).toBe(true);
    }
  });
});
