/**
 * Writes calendar files for events in showdowns.json:
 *   /calendar/<showdown-id>.ics  one event, for the "Add to calendar" link on each card
 *   /calendar/events.ics         every current and upcoming event, to subscribe to
 * Served by the dev server too.
 */
import { loadBuildData } from './data.js';
import { icsCalendar, icsPath } from '../src/lib/calendar.js';

const KEEP_PAST_MS = 30 * 24 * 60 * 60 * 1000; // the feed drops events a month after they end

// DTSTAMP is the data's last update, not the build time: a build-time stamp changed every
// .ics file on every deploy, so they were all uploaded again each time.
function entryFor(s, siteUrl, stamp) {
  const page = s.guide ?? '/events/';
  const url = siteUrl ? `${siteUrl}${page}` : s.url;
  const description = [
    s.detail,
    siteUrl && `Details and live countdown: ${url}`,
    `Source: ${s.url}`,
  ]
    .filter(Boolean)
    .join('\n');
  return { showdown: s, url, description, ...(stamp && { stamp }) };
}

export function calendarFiles(
  siteUrl,
  showdowns = loadBuildData().showdowns,
  now = Date.now(),
  stamp = loadBuildData().meta?.updatedAt,
) {
  const files = Object.fromEntries(
    showdowns.map((s) => [
      icsPath(s).slice(1),
      icsCalendar([entryFor(s, siteUrl, stamp)], { name: s.name }),
    ]),
  );
  const current = showdowns.filter(
    (s) => new Date(s.endsAt ?? s.startsAt).getTime() > now - KEEP_PAST_MS,
  );
  files['calendar/events.ics'] = icsCalendar(
    current.map((s) => entryFor(s, siteUrl, stamp)),
    { name: 'Whiffmania: fighting game events' },
  );
  return files;
}

export function calendar({ siteUrl }) {
  return {
    name: 'whiffmania-calendar',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split('?')[0].slice(1);
        if (!path?.startsWith('calendar/') || !path.endsWith('.ics')) return next();
        const body = calendarFiles(siteUrl)[path];
        if (!body) return next();
        res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
        res.end(body);
      });
    },
    generateBundle() {
      for (const [fileName, source] of Object.entries(calendarFiles(siteUrl))) {
        this.emitFile({ type: 'asset', fileName, source });
      }
    },
  };
}
