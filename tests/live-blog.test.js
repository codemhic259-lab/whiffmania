import { describe, expect, it } from 'vitest';
import { liveBlogHtml } from '../build/live-blog.js';
import { recentSets } from '../scripts/startgg/transform.js';
import { blogPostingNode } from '../build/structured-data.js';
import { parsePost } from '../build/blog.js';

const post = { live: ['b-lcq', 'b-top8'] };
const lcq = {
  id: 'b-lcq',
  event: 'Pakistan Tekken League 2026 – Finale LCQ',
  entrants: 124,
  inProgress: true,
  recent: [{ round: 'Losers Round 5', p1: 'Atif', p2: 'Kashi', s1: 1, s2: 2 }],
};
const top8 = {
  id: 'b-top8',
  event: 'Pakistan Tekken League 2026 – Finale Top 8',
  entrants: 8,
  champion: 'Esharib',
  placements: [
    { place: '1', player: 'Esharib' },
    { place: '2', player: 'Shehram' },
  ],
};
const now = new Date('2026-12-05T14:15:00Z');

describe('live blog', () => {
  it('shows the latest sets of a bracket being played, winner first', () => {
    const html = liveBlogHtml(post, [lcq], [{ name: 'Atif', slug: 'atif' }], now);
    expect(html).toContain('Finale LCQ <span class="live-badge">Live</span>');
    expect(html).toContain('In progress · 124 entrants');
    expect(html).toContain(
      '<strong>Kashi</strong> beat <a class="text-link" href="/players/atif/">Atif</a> 2-1',
    );
    expect(html).toContain('14:15 UTC (7:15 PM in Pakistan)');
  });

  it('puts the newest stage first and names the champion once it is over', () => {
    const html = liveBlogHtml(post, [lcq, top8], [], now);
    expect(html.indexOf('Finale Top 8')).toBeLessThan(html.indexOf('Finale LCQ'));
    expect(html).toContain('Finale Top 8: Esharib wins');
    expect(html).toContain('<span class="placement-rank">2</span> Shehram');
  });

  it('says results are coming when no bracket has started', () => {
    expect(liveBlogHtml(post, [], [], now)).toContain('as soon as the first sets are played');
  });

  it('keeps only finished sets, newest first, with the API order', () => {
    const slot = (name, score) => ({
      entrant: { name },
      standing: { stats: { score: { value: score } } },
    });
    const sets = [
      {
        id: 3,
        round: -5,
        fullRoundText: 'Losers Round 5',
        winnerId: 9,
        slots: [slot('A', 2), slot('B', 0)],
      },
      {
        id: 2,
        round: 4,
        fullRoundText: 'Winners Round 4',
        winnerId: null,
        slots: [slot('C', 1), slot('D', 0)],
      },
      {
        id: 1,
        round: 4,
        fullRoundText: 'Winners Round 4',
        winnerId: 8,
        slots: [slot('E', 0), slot('F', 2)],
      },
    ];
    expect(recentSets(sets).map((s) => s.p1)).toEqual(['A', 'E']);
  });
});

describe('live blog posts', () => {
  const front = (extra) =>
    `---\ntitle: T\ndescription: D\npublishedAt: 2026-12-05T09:45:00Z\ngame: tekken-8\nauthor: Whiffmania Staff\n${extra}sources:\n  - S | https://example.com/s\n---\nBody.`;

  it('reads bracket ids from live: and becomes a LiveBlogPosting', () => {
    const p = parsePost('p', front('live: b-lcq, b-top8\n'));
    expect(p.live).toEqual(['b-lcq', 'b-top8']);
    expect(blogPostingNode(p)).toMatchObject({
      '@type': 'LiveBlogPosting',
      coverageStartTime: '2026-12-05T09:45:00Z',
    });
    expect(blogPostingNode(parsePost('q', front('')))['@type']).toBe('BlogPosting');
  });

  it('rejects anything but bracket ids', () => {
    expect(() => parsePost('p', front('live: <script>\n'))).toThrow(/live/);
  });
});
