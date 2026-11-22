import { describe, expect, it } from 'vitest';
import {
  calendarSpan,
  googleCalendarUrl,
  icsCalendar,
  icsPath,
  localDay,
  nextDay,
} from '../src/lib/calendar.js';
import { calendarFiles } from '../build/calendar.js';
import { renderShowdowns } from '../src/sections/showdowns.js';
import showdowns from '../src/data/showdowns.json';

const SWC = {
  id: 's-test',
  tier: 'Finals',
  name: 'Test Finals; Day 1, Stockholm',
  city: 'Stockholm',
  venue: 'DreamHack Stockholm',
  country: 'Sweden',
  startsAt: '2026-11-27T00:00:00+01:00',
  endsAt: '2026-11-29T00:00:00+01:00',
  timeZone: 'Europe/Stockholm',
  allDay: true,
  detail: '32 players',
  url: 'https://example.com/source',
};

describe('calendar dates', () => {
  it('uses the event’s own time zone for all-day dates', () => {
    // Midnight in Stockholm is still 26 Nov in UTC; the calendar must say 27 Nov.
    expect(localDay(SWC.startsAt, SWC.timeZone)).toBe('20261127');
    expect(localDay('2027-01-14T00:00:00+08:00', 'Asia/Singapore')).toBe('20270114');
  });

  it('makes the end date exclusive, across month and year ends', () => {
    expect(nextDay('20261130')).toBe('20261201');
    expect(nextDay('20261231')).toBe('20270101');
    expect(calendarSpan(SWC)).toEqual({ allDay: true, start: '20261127', end: '20261130' });
    const oneDay = { ...SWC, endsAt: undefined };
    expect(calendarSpan(oneDay)).toEqual({ allDay: true, start: '20261127', end: '20261128' });
  });

  it('gives timed events UTC times and a default length', () => {
    const timed = { ...SWC, allDay: false, endsAt: undefined, startsAt: '2026-11-27T14:30:00Z' };
    expect(calendarSpan(timed)).toEqual({
      allDay: false,
      start: '20261127T143000Z',
      end: '20261127T163000Z',
    });
  });
});

describe('calendar links and files', () => {
  it('builds a Google Calendar link with dates and place', () => {
    const url = new URL(googleCalendarUrl(SWC, '32 players'));
    expect(url.origin).toBe('https://calendar.google.com');
    expect(url.searchParams.get('dates')).toBe('20261127/20261130');
    expect(url.searchParams.get('text')).toBe(SWC.name);
    expect(url.searchParams.get('location')).toBe('DreamHack Stockholm, Stockholm, Sweden');
  });

  it('writes valid iCalendar text: CRLF, escaping, folding', () => {
    const ics = icsCalendar([
      { showdown: SWC, url: 'https://s.test/x/', description: 'a'.repeat(120) },
    ]);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261127');
    expect(ics).toContain('DTEND;VALUE=DATE:20261130');
    expect(ics).toContain('SUMMARY:Test Finals\\; Day 1\\, Stockholm');
    expect(ics).toContain('UID:s-test@whiffmania');
    for (const line of ics.split('\r\n')) expect(line.length).toBeLessThanOrEqual(75);
  });

  it('writes one file per event plus a feed of current events', () => {
    const files = calendarFiles('https://s.test', showdowns, Date.parse('2026-11-22T00:00:00Z'));
    for (const s of showdowns) expect(files[icsPath(s).slice(1)], s.id).toContain(`UID:${s.id}@`);
    const feed = files['calendar/events.ics'];
    expect(feed).toContain('UID:s-capcom-cup-13@whiffmania');
    // Events with a guide point to it.
    expect(files['calendar/s-capcom-cup-13.ics']).toContain(
      'URL:https://s.test/events/capcom-cup-13/',
    );
  });
});

describe('event cards', () => {
  it('have add-to-calendar links', () => {
    const el = document.createElement('div');
    const stop = renderShowdowns(el, [SWC], { now: () => Date.parse('2026-11-01T00:00:00Z') });
    stop();
    const links = [...el.querySelectorAll('.calendar-links a')];
    expect(links[0].getAttribute('href')).toBe('/calendar/s-test.ics');
    expect(links[0].hasAttribute('download')).toBe(true);
    expect(links[1].getAttribute('href')).toMatch(/^https:\/\/calendar\.google\.com\//);
    expect(links[1].getAttribute('aria-label')).toContain('Google Calendar');
  });
});
