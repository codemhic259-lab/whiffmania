import { describe, expect, it } from 'vitest';
import { loadEvents, parseEvent } from '../build/events.js';
import { eventGuidesHtml, eventMetaHtml, eventSchedule } from '../build/event-html.js';
import { sportsEventNode } from '../build/structured-data.js';
import games from '../src/data/games.json';
import showdowns from '../src/data/showdowns.json';

const GAME_IDS = games.map((g) => g.id);
const FRONT = `title: Test Finals
description: A test event.
updatedAt: 2026-11-21T10:00:00Z
game: fatal-fury-city-of-the-wolves
showdowns:
  - s-swc-2026-finals
sources:
  - SNK | https://example.com/schedule`;
const doc = (front, body = 'Hello.') => `---\n${front}\n---\n${body}`;

describe('event guide validation', () => {
  it('parses a valid guide', () => {
    const e = parseEvent('test-finals', doc(FRONT), GAME_IDS);
    expect(e).toMatchObject({
      slug: 'test-finals',
      showdowns: ['s-swc-2026-finals'],
      brackets: [],
    });
  });

  it('rejects guides without sources, showdowns or a known game', () => {
    expect(() => parseEvent('x', doc(FRONT.split('\nsources:')[0]), GAME_IDS)).toThrow(/source/);
    expect(() =>
      parseEvent('x', doc(FRONT.replace(/showdowns:\n {2}- s-swc-2026-finals\n/, '')), GAME_IDS),
    ).toThrow(/showdown/);
    expect(() => parseEvent('x', doc(FRONT.replace('fatal-fury', 'nope')), GAME_IDS)).toThrow(
      /unknown game/,
    );
    expect(() => parseEvent('Bad Slug', doc(FRONT), GAME_IDS)).toThrow(/file name/);
  });
});

describe('published event guides', () => {
  const events = loadEvents(GAME_IDS);

  it('exist and point at real showdowns', () => {
    expect(events.length).toBeGreaterThan(0);
    const ids = new Set(showdowns.map((s) => s.id));
    for (const e of events) {
      for (const id of e.showdowns) expect(ids.has(id), `${e.slug}: ${id}`).toBe(true);
      expect(eventSchedule(e, showdowns), e.slug).not.toBeNull();
    }
  });

  it('only link to pages that exist, and showdown guides point at real guides', async () => {
    // The built guides, with automatic player links.
    const { PAGES, EVENTS } = await import('../build/pages.js');
    const paths = new Set(PAGES.map((p) => p.path));
    for (const e of EVENTS) {
      for (const [, href] of e.html.matchAll(/href="(\/[^"#]*)"/g)) {
        expect(paths.has(href), `${e.slug} links to ${href}`).toBe(true);
      }
    }
    for (const s of showdowns.filter((x) => x.guide)) {
      expect(paths.has(s.guide), `${s.id} guide ${s.guide}`).toBe(true);
    }
  });

  it('have an FAQ, dates and a venue for search engines', () => {
    for (const e of events) {
      expect(e.faq.length, e.slug).toBeGreaterThanOrEqual(3);
      const node = sportsEventNode(e, 'https://s.test', { showdowns, games });
      expect(node).toMatchObject({ '@type': 'SportsEvent', name: e.title });
      expect(node.startDate, e.slug).toBeTruthy();
      expect(node.endDate, e.slug).toBeTruthy();
      // Every event guide is a world finals or an Evo, so it names who runs it.
      expect(node.organizer?.url, e.slug).toMatch(/^https:\/\//);
    }
  });

  it('leave registration and ticket deadlines out of the event dates', () => {
    const cc = events.find((e) => e.slug === 'capcom-cup-13');
    const s = eventSchedule(cc, showdowns);
    expect(s.items.some((x) => x.tier === 'Deadline')).toBe(true);
    expect(s.startsAt).toBe('2027-03-10T00:00:00+09:00');
    expect(s.endsAt).toBe('2027-03-14T00:00:00+09:00');
    const twt = eventSchedule(
      events.find((e) => e.slug === 'tekken-world-tour-2026-global-finals'),
      showdowns,
    );
    expect([twt.startsAt, twt.endsAt]).toEqual([
      '2027-01-14T00:00:00+08:00',
      '2027-01-17T00:00:00+08:00',
    ]);
  });

  it('render dates, venue and a guides list', () => {
    const e = events[0];
    expect(eventMetaHtml(e, showdowns, games)).toMatch(/<time datetime=/);
    expect(eventGuidesHtml(events, showdowns, games)).toContain(`href="/events/${e.slug}/"`);
  });
});
