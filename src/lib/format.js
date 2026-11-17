const DATE_OPTS = { day: 'numeric', month: 'short', year: 'numeric' };
const dateFmtCache = new Map();
const dateFmtFor = (timeZone) => {
  const key = timeZone ?? 'local';
  if (!dateFmtCache.has(key)) {
    dateFmtCache.set(key, new Intl.DateTimeFormat('en-GB', { ...DATE_OPTS, timeZone }));
  }
  return dateFmtCache.get(key);
};
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
});
const numberFmt = new Intl.NumberFormat('en-US');
const relativeFmt = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** Parse ISO dates defensively; returns null for invalid input. */
export function toDate(value) {
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Format a calendar date.
 * - Date-only strings ("2026-11-15") are calendar days, so they're shown in UTC to avoid
 *   shifting a day for viewers west of Greenwich.
 * - Pass `timeZone` (IANA name) to show an event's date as it is where it takes place.
 */
export const formatDate = (v, timeZone) => {
  const d = toDate(v);
  if (!d) return '—';
  const zone = timeZone ?? (typeof v === 'string' && DATE_ONLY.test(v) ? 'UTC' : undefined);
  return dateFmtFor(zone).format(d);
};

export const formatDateTime = (v) => {
  const d = toDate(v);
  return d ? dateTimeFmt.format(d) : '—';
};

export const formatNumber = (n) => numberFmt.format(Number(n) || 0);

/** "3 days ago", "yesterday", "in 2 weeks" … */
export function formatRelative(value, now = Date.now()) {
  const d = toDate(value);
  if (!d) return '—';
  const diffSec = Math.round((d.getTime() - now) / 1000);
  const units = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ];
  for (const [unit, secs] of units) {
    if (Math.abs(diffSec) >= secs) return relativeFmt.format(Math.round(diffSec / secs), unit);
  }
  return 'just now';
}

/** Break a millisecond span into countdown parts. */
export function countdownParts(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60,
    done: total === 0,
  };
}

export const pad2 = (n) => String(n).padStart(2, '0');
