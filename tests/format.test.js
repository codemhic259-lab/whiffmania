import { describe, expect, it } from 'vitest';
import {
  countdownParts,
  formatDate,
  formatNumber,
  formatRelative,
  pad2,
  toDate,
} from '../src/lib/format.js';

describe('toDate', () => {
  it('returns null for invalid input', () => {
    expect(toDate('not a date')).toBeNull();
  });
});

describe('formatDate', () => {
  it('shows date-only values as the calendar day regardless of viewer timezone', () => {
    expect(formatDate('2026-11-15')).toBe('15 Nov 2026');
  });

  it('formats in the event timezone when given', () => {
    // Midnight in Singapore is still the previous day in UTC.
    expect(formatDate('2027-01-14T00:00:00+08:00', 'Asia/Singapore')).toBe('14 Jan 2027');
    expect(formatDate('2027-01-14T00:00:00+08:00', 'UTC')).toBe('13 Jan 2027');
  });

  it('falls back to a dash for bad input', () => {
    expect(formatDate('nope')).toBe('—');
  });
});

describe('formatRelative', () => {
  const now = Date.parse('2026-11-18T12:00:00Z');

  it('describes past and future times', () => {
    expect(formatRelative('2026-11-17T12:00:00Z', now)).toBe('yesterday');
    expect(formatRelative('2026-11-25T12:00:00Z', now)).toBe('next week');
    expect(formatRelative('2026-11-18T11:59:50Z', now)).toBe('just now');
  });
});

describe('countdownParts', () => {
  it('splits milliseconds into d/h/m/s', () => {
    const ms = ((2 * 24 + 3) * 3600 + 4 * 60 + 5) * 1000;
    expect(countdownParts(ms)).toEqual({ days: 2, hours: 3, minutes: 4, seconds: 5, done: false });
  });

  it('clamps negative values to done', () => {
    expect(countdownParts(-1000).done).toBe(true);
  });
});

describe('number helpers', () => {
  it('formats numbers and pads', () => {
    expect(formatNumber(2065)).toBe('2,065');
    expect(pad2(7)).toBe('07');
  });
});
