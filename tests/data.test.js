import { describe, expect, it } from 'vitest';
import { safeUrl } from '../src/lib/safe-url.js';
import news from '../src/data/news.json';
import rankings from '../src/data/rankings.json';
import showdowns from '../src/data/showdowns.json';
import matches from '../src/data/matches.json';
import interviews from '../src/data/interviews.json';
import manualBrackets from '../src/data/brackets.json';
import generatedBrackets from '../src/data/brackets.startgg.json';

const brackets = [...generatedBrackets, ...manualBrackets];

/** Content guard-rails: catch broken or unsourced data before it ships. */
const unique = (list) => new Set(list.map((x) => x.id)).size === list.length;
const validDate = (v) => !Number.isNaN(new Date(v).getTime());

describe('content data', () => {
  it('has unique ids', () => {
    // Generated (start.gg) brackets may intentionally override a manual id, so each
    // bracket list is checked on its own.
    for (const list of [news, showdowns, matches, interviews, manualBrackets, generatedBrackets]) {
      expect(unique(list)).toBe(true);
    }
  });

  it('every news item has a safe source link and a valid date', () => {
    for (const a of news) {
      expect(safeUrl(a.source?.url), a.id).not.toBeNull();
      expect(validDate(a.publishedAt), a.id).toBe(true);
    }
  });

  it('every interview cites a source and has quotes', () => {
    for (const iv of interviews) {
      expect(safeUrl(iv.source?.url), iv.id).not.toBeNull();
      expect(iv.quotes.length, iv.id).toBeGreaterThan(0);
    }
  });

  it('standings are ranked, sorted and sourced', () => {
    expect(safeUrl(rankings.source.url)).not.toBeNull();
    rankings.standings.forEach((s, i) => {
      expect(s.rank).toBe(i + 1);
      if (i > 0) expect(s.points).toBeLessThanOrEqual(rankings.standings[i - 1].points);
    });
  });

  it('matches and bracket sets have a winner and a source', () => {
    for (const m of matches) {
      expect(m.p1.score, m.id).not.toBe(m.p2.score);
      expect(safeUrl(m.source), m.id).not.toBeNull();
    }
    for (const b of brackets) {
      expect(safeUrl(b.source?.url), b.id).not.toBeNull();
      for (const section of b.sections ?? []) {
        for (const round of section.rounds) {
          for (const set of round.sets) expect(set.s1, b.id).not.toBe(set.s2);
        }
      }
    }
  });

  it('showdowns have valid dates, and all-day events a valid timezone', () => {
    for (const s of showdowns) {
      expect(validDate(s.startsAt), s.id).toBe(true);
      if (s.allDay) {
        expect(s.timeZone, s.id).toBeTruthy();
        expect(() => new Intl.DateTimeFormat('en', { timeZone: s.timeZone }), s.id).not.toThrow();
      }
    }
  });
});
