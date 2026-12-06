import { describe, expect, it } from 'vitest';
import { liveBlogHtml, liveContext, writeUp } from '../build/live-blog.js';
import { recentSets, streamedSets } from '../scripts/startgg/transform.js';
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

describe('streamed match write-ups', () => {
  const who = (n) => n;
  const m = (over) => ({
    pool: 'Bracket A1',
    round: 'Winners Quarter-Final',
    losersSide: false,
    p1: 'Atif',
    p2: 'Kashi',
    s1: 2,
    s2: 0,
    seed1: 1,
    seed2: 32,
    ...over,
  });

  it('says where, the score, a clean sweep and what the loser faces next', () => {
    const html = writeUp(m(), who);
    expect(html).toContain('Bracket A1, Winners Quarter-Final');
    expect(html).toContain('<strong>Atif 2-0 Kashi</strong>');
    expect(html).toContain("Atif didn't drop a game.");
    expect(html).toContain('Kashi drops to the losers side of the bracket.');
    expect(html).not.toContain('upset');
  });

  it('calls upsets on seeding, deciding games and eliminations', () => {
    const html = writeUp(m({ s1: 1, s2: 2, losersSide: true }), who);
    expect(html).toContain('Kashi, seeded 32nd, beat the top seed.');
    expect(html).toContain('It went to a deciding game.');
    expect(html).toContain('Atif is out.');
    const big = writeUp(m({ seed1: 9, seed2: 25 }), who);
    expect(big).not.toContain('upset');
    const upset = writeUp(m({ seed1: 9, seed2: 25, s1: 0, s2: 2 }), who);
    expect(upset).toContain('An upset on seeding: Kashi was seeded 25th, Atif 9th.');
  });

  it("doesn't guess what a grand final means", () => {
    const html = writeUp(m({ round: 'Grand Final' }), who);
    expect(html).not.toMatch(/is out|drops to/);
  });

  it('adds what the site knows: earlier stage finishes and power ranking', () => {
    const stage = (n, placements) => ({
      id: `b-s${n}`,
      event: `Pakistan Tekken League 2026 – Stage ${n}`,
      placements,
    });
    const ctx = liveContext(
      { live: ['b-lcq'] },
      [
        stage(3, [{ place: '1', player: 'usama abbasi' }]),
        stage(4, [
          { place: '3', player: 'Atif' },
          { place: '5', player: 'usama abbasi' },
        ]),
      ],
      [{ brackets: ['b-s3', 'b-s4', 'b-lcq'] }],
      (n) => (n === 'Atif' ? 12 : null),
    );
    expect(ctx('Atif')).toBe('was 3rd at Stage 4 this season, and is #12 in our power rankings');
    expect(ctx('Usama Abbasi')).toBe('won Stage 3 and was 5th at Stage 4 this season');
    expect(ctx('Nobody')).toBeNull();
    expect(writeUp(m(), who, ctx)).toContain('Atif was 3rd at Stage 4 this season');
  });

  it('appear under the bracket in the live box', () => {
    const html = liveBlogHtml(post, [{ ...lcq, streamed: [m()] }], [], now);
    expect(html).toContain('<h4>On stream</h4>');
  });
});

describe('streamed sets from start.gg', () => {
  it('keeps finished sets that were on stream, with pool, side and seeds', () => {
    const slot = (name, score, seed) => ({
      entrant: { name, initialSeedNum: seed },
      standing: { stats: { score: { value: score } } },
    });
    const pg = { displayIdentifier: 'A1', phase: { name: 'Bracket' } };
    const sets = [
      {
        round: -4,
        fullRoundText: 'Losers Round 4',
        winnerId: 1,
        stream: { streamName: 'baaz_gg' },
        phaseGroup: pg,
        slots: [slot('Falcons | ATIF', 2, 1), slot('Kashi', 1, 32)],
      },
      {
        round: 3,
        fullRoundText: 'Winners Round 3',
        winnerId: 1,
        stream: null,
        phaseGroup: pg,
        slots: [slot('A', 2, 2), slot('B', 0, 3)],
      },
      {
        round: 3,
        fullRoundText: 'Winners Round 3',
        winnerId: null,
        stream: { streamName: 'baaz_gg' },
        phaseGroup: pg,
        slots: [slot('C', 0, 2), slot('D', 0, 3)],
      },
    ];
    expect(streamedSets(sets)).toEqual([
      {
        pool: 'Bracket A1',
        round: 'Losers Round 4',
        losersSide: true,
        stream: 'baaz_gg',
        p1: 'ATIF',
        p2: 'Kashi',
        s1: 2,
        s2: 1,
        seed1: 1,
        seed2: 32,
      },
    ]);
  });
});

describe('pinned posts', () => {
  const front = (extra) =>
    `---\ntitle: T\ndescription: D\npublishedAt: 2026-12-05T09:45:00Z\ngame: tekken-8\nauthor: C0de\n${extra}sources:\n  - S | https://example.com/s\n---\nBody.`;

  it('reads pin: true and rejects anything else', () => {
    expect(parsePost('p', front('pin: true\n')).pin).toBe(true);
    expect(parsePost('p', front('')).pin).toBeUndefined();
    expect(() => parsePost('p', front('pin: yes\n'))).toThrow(/pin/);
  });
});
