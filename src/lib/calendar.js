/**
 * Add-to-calendar helpers for events in showdowns.json, shared by the event cards (browser
 * and prerender) and the build, which writes one .ics file per event plus a feed of all of
 * them (build/calendar.js).
 *
 * All-day events use the event's own time zone for the date, so "27 Nov in Stockholm"
 * stays 27 Nov in every calendar. End dates are exclusive, as iCalendar and Google expect.
 */

/** "2026-11-27T00:00:00+01:00" in Europe/Stockholm → "20261127". */
export function localDay(iso, timeZone = 'UTC') {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(iso));
  const get = (t) => parts.find((p) => p.type === t).value;
  return `${get('year')}${get('month')}${get('day')}`;
}

/** The day after a YYYYMMDD date (exclusive end of an all-day event). */
export function nextDay(day) {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(4, 6) - 1, +day.slice(6, 8) + 1));
  return d.toISOString().slice(0, 10).replaceAll('-', '');
}

/** "2026-11-27T14:00:00Z" → "20261127T140000Z". */
const utcStamp = (iso) =>
  new Date(iso)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const TIMED_EVENT_MS = 2 * 60 * 60 * 1000; // timed events without an end: assume 2 hours

/** Start and (exclusive) end, as all-day dates or UTC times. */
export function calendarSpan(s) {
  if (s.allDay) {
    const start = localDay(s.startsAt, s.timeZone);
    const last = localDay(s.endsAt ?? s.startsAt, s.timeZone);
    return { allDay: true, start, end: nextDay(last) };
  }
  const startMs = new Date(s.startsAt).getTime();
  const endMs = s.endsAt ? new Date(s.endsAt).getTime() : startMs + TIMED_EVENT_MS;
  return {
    allDay: false,
    start: utcStamp(new Date(startMs).toISOString()),
    end: utcStamp(new Date(endMs).toISOString()),
  };
}

export const placeOf = (s) =>
  [s.venue, s.city, s.country].filter((x) => x && x !== 'Online').join(', ') ||
  (s.city === 'Online' ? 'Online' : '');

/** Path of the event's .ics file on this site. */
export const icsPath = (s) => `/calendar/${s.id}.ics`;

/** Google Calendar "add event" link. */
export function googleCalendarUrl(s, details = '') {
  const span = calendarSpan(s);
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: s.name,
    dates: `${span.start}/${span.end}`,
    details,
    location: placeOf(s),
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Escape text for an iCalendar TEXT value. */
const icsText = (v) =>
  String(v ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

/** Fold lines longer than 75 octets, as RFC 5545 requires. */
function fold(line) {
  const out = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    let cut = 75;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 75) cut -= 1;
    out.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  out.push(rest);
  return out.join('\r\n');
}

/** VEVENT lines for one event. */
export function icsEvent(s, { url, description = '', stamp = new Date().toISOString() } = {}) {
  const span = calendarSpan(s);
  const when = span.allDay
    ? [`DTSTART;VALUE=DATE:${span.start}`, `DTEND;VALUE=DATE:${span.end}`]
    : [`DTSTART:${span.start}`, `DTEND:${span.end}`];
  return [
    'BEGIN:VEVENT',
    `UID:${s.id}@whiffmania`,
    `DTSTAMP:${utcStamp(stamp)}`,
    ...when,
    `SUMMARY:${icsText(s.name)}`,
    placeOf(s) && `LOCATION:${icsText(placeOf(s))}`,
    description && `DESCRIPTION:${icsText(description)}`,
    url && `URL:${url}`,
    'END:VEVENT',
  ].filter(Boolean);
}

/** A whole iCalendar file for one or more events. */
export function icsCalendar(events, { name = 'Whiffmania events', ...opts } = {}) {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Whiffmania//Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(name)}`,
    ...events.flatMap(({ showdown, ...o }) => icsEvent(showdown, { ...opts, ...o })),
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
