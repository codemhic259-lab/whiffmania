import { describe, expect, it } from 'vitest';
import { findStale, report } from '../scripts/stale-posts.mjs';

const now = new Date('2026-12-20T09:00:00Z');
const post = (body, over = {}) => ({
  slug: 'a-post',
  title: 'A post',
  description: '',
  body,
  ...over,
});
const reasons = (body, over) => findStale([post(body, over)], now)[0]?.reasons ?? [];

describe('stale posts', () => {
  it('flags an "as of" date more than 30 days old, using the newest one', () => {
    expect(reasons('Prices as of 1 November 2026.')).toEqual([
      'newest "as of" is 1 November 2026, 49 days ago',
    ]);
    expect(reasons('As of 1 November 2026 it was X. As of 10 December 2026 it is Y.')).toEqual([]);
    expect(reasons('As of November 1, 2026, it was X.')).toHaveLength(1);
  });

  it('skips the "as of" check for posts written or updated in the last 30 days', () => {
    const old = 'Sales were 7.5 million as of 30 September 2026.';
    expect(reasons(old, { publishedAt: '2026-12-10T07:00:00Z' })).toEqual([]);
    expect(
      reasons(old, { publishedAt: '2026-09-01T07:00:00Z', updatedAt: '2026-12-15T07:00:00Z' }),
    ).toEqual([]);
    expect(reasons(old, { publishedAt: '2026-10-01T07:00:00Z' })).toHaveLength(1);
  });

  it('flags a forward-looking date that has passed', () => {
    expect(reasons('Registration closes on 15 December 2026, per the site.')[0]).toMatch(
      /looks ahead to 15 December 2026/,
    );
    expect(
      reasons('The guest will be unveiled at The Game Awards on 10 December 2026.'),
    ).toHaveLength(1);
    expect(reasons('Registration closes on 15 January 2027.')).toEqual([]);
  });

  it('ignores past dates stated as past', () => {
    expect(reasons('Robo-Ky was released on 2 July 2026.')).toEqual([]);
    expect(reasons('Per our player page updated on 1 December 2026.')).toEqual([]);
    expect(reasons('- Release date: 19 November 2026')).toEqual([]);
    expect(reasons('He won it on 2 March 2026, and the next event starts soon.')).toEqual([]);
  });

  it('reads the description and skips weekly power-rankings snapshots', () => {
    expect(reasons('', { description: 'Voting ends on 1 December 2026.' })).toHaveLength(1);
    expect(
      findStale(
        [post('Data as of 1 October 2026.', { slug: 'tekken-8-power-rankings-2026-10-05' })],
        now,
      ),
    ).toEqual([]);
  });

  it('writes a readable report', () => {
    expect(report([], now)).toMatch(/Nothing looks out of date/);
    const text = report([{ slug: 'a-post', title: 'A post', reasons: ['why'] }], now);
    expect(text).toMatch(/1 post\(s\)/);
    expect(text).toMatch(/content\/blog\/a-post\.md\n {2}- why/);
  });
});
