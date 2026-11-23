import { describe, expect, it } from 'vitest';
import { finalsWindow, summaryFor } from '../src/lib/content.js';
import { loadBuildData } from '../build/data.js';

const data = loadBuildData();
const at = (iso) => Date.parse(iso);

describe('events page summary', () => {
  it('names each world finals once, in date order', () => {
    const text = summaryFor('events', data, at('2026-11-23T10:00:00Z'));
    expect(text.match(/SNK World Championship 2026 Finals/g)).toHaveLength(1);
    expect(text.indexOf('SNK World')).toBeLessThan(text.indexOf('TEKKEN World Tour'));
    expect(text.indexOf('TEKKEN World Tour')).toBeLessThan(text.indexOf('Capcom Cup 13'));
  });

  it('drops world finals once they are over', () => {
    const after = at('2026-12-01T10:00:00Z');
    expect(finalsWindow(data.showdowns, 'fatal-fury-city-of-the-wolves', after)).toBeNull();
    const text = summaryFor('events', data, after);
    expect(text).not.toContain('SNK World Championship');
    expect(text).toContain('The next date on the calendar is');
    // Still shown on the last day.
    expect(
      finalsWindow(data.showdowns, 'fatal-fury-city-of-the-wolves', at('2026-11-29T12:00:00Z')),
    ).not.toBeNull();
  });
});
