import { describe, expect, it } from 'vitest';
import { liveEvents, renderLiveBanner } from '../src/sections/live-banner.js';

const SWC = {
  id: 's-swc',
  game: 'fatal-fury-city-of-the-wolves',
  name: 'SNK World Championship 2026 Finals',
  tier: 'Finals',
  city: 'Stockholm',
  startsAt: '2026-11-27T00:00:00+01:00',
  endsAt: '2026-11-29T00:00:00+01:00',
  timeZone: 'Europe/Stockholm',
  allDay: true,
  guide: '/events/snk-world-championship-2026/',
  stream: { name: 'Twitch: snkofficial', url: 'https://www.twitch.tv/snkofficial' },
};
const LCQ = { ...SWC, id: 's-lcq', name: 'SWC LCQ', endsAt: undefined, guide: undefined };
const DEADLINE = { ...SWC, id: 's-dl', tier: 'Deadline' };
const GAMES = [{ id: 'fatal-fury-city-of-the-wolves', short: 'FF CotW' }];

describe('live banner', () => {
  it('is live on each day of an all-day event, in its own time zone', () => {
    // 23:30 UTC on 26 Nov is already 27 Nov in Stockholm.
    expect(liveEvents([SWC], new Date('2026-11-26T23:30:00Z'))[0]).toMatchObject({
      day: 1,
      days: 3,
    });
    expect(liveEvents([SWC], new Date('2026-11-29T12:00:00Z'))[0].day).toBe(3);
    expect(liveEvents([SWC], new Date('2026-11-26T22:30:00Z'))).toHaveLength(0);
    expect(liveEvents([SWC], new Date('2026-11-29T23:30:00Z'))).toHaveLength(0);
  });

  it('ignores deadlines and puts the event with a guide first', () => {
    const live = liveEvents([LCQ, DEADLINE, SWC], new Date('2026-11-27T12:00:00Z'));
    expect(live.map((x) => x.event.id)).toEqual(['s-swc', 's-lcq']);
  });

  it('shows the event, the day and its links, and nothing when no event is on', () => {
    const el = document.createElement('div');
    renderLiveBanner(el, { showdowns: [SWC], games: GAMES }, new Date('2026-11-28T12:00:00Z'));
    expect(el.textContent).toContain('Live now');
    expect(el.textContent).toContain('Day 2 of 3');
    const links = [...el.querySelectorAll('a')].map((a) => a.getAttribute('href'));
    expect(links).toEqual([
      'https://www.twitch.tv/snkofficial',
      '/events/snk-world-championship-2026/',
      '/brackets/',
    ]);
    renderLiveBanner(el, { showdowns: [SWC], games: GAMES }, new Date('2026-12-01T12:00:00Z'));
    expect(el.childElementCount).toBe(0);
  });
});
