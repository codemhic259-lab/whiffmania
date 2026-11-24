import { describe, expect, it } from 'vitest';
import {
  countryCode,
  entrantPlayers,
  socialsOf,
  summarisePlayer,
} from '../scripts/startgg/players.js';
import { buildPlayerIndex } from '../src/lib/players.js';
import { matchProfiled } from '../scripts/startgg/events.js';

describe('countryCode', () => {
  it('maps start.gg country names to ISO codes', () => {
    expect(countryCode('Pakistan')).toBe('PK');
    expect(countryCode('south korea')).toBe('KR');
    expect(countryCode('United States')).toBe('US');
    expect(countryCode('USA')).toBe('US');
    expect(countryCode('Japan ')).toBe('JP');
  });
  it('returns null for unknown or empty values', () => {
    expect(countryCode('Atlantis')).toBeNull();
    expect(countryCode('')).toBeNull();
    expect(countryCode(null)).toBeNull();
  });
});

describe('socialsOf', () => {
  it('builds https links for X and Twitch only', () => {
    const user = {
      authorizations: [
        { type: 'TWITTER', externalUsername: 'ArslanAsh' },
        { type: 'TWITCH', externalUsername: 'ArslanAsh' },
        { type: 'DISCORD', externalUsername: 'secret#1' },
        { type: 'TWITTER', externalUsername: '' },
      ],
    };
    expect(socialsOf(user)).toEqual([
      { type: 'X', handle: 'ArslanAsh', url: 'https://x.com/ArslanAsh' },
      { type: 'Twitch', handle: 'ArslanAsh', url: 'https://www.twitch.tv/arslanash' },
    ]);
  });
  it('encodes handles so they cannot change the URL', () => {
    const [x] = socialsOf({ authorizations: [{ type: 'TWITTER', externalUsername: 'a/../b?c' }] });
    expect(x.url).toBe('https://x.com/a%2F..%2Fb%3Fc');
  });
  it('handles missing users', () => {
    expect(socialsOf(null)).toEqual([]);
  });
});

describe('entrantPlayers', () => {
  const event = {
    videogame: { id: 49783 },
    standings: {
      nodes: [
        {
          placement: 1,
          entrant: {
            name: 'TM | Arslan Ash',
            participants: [
              {
                player: { id: 123, gamerTag: 'Arslan Ash', prefix: 'TM' },
                user: {
                  slug: 'user/abc',
                  location: { country: 'Pakistan' },
                  authorizations: [{ type: 'TWITTER', externalUsername: 'ArslanAsh' }],
                },
              },
            ],
          },
        },
        // Doubles teams and entrants without a player id are skipped.
        { placement: 2, entrant: { name: 'A / B', participants: [{}, {}] } },
        { placement: 3, entrant: { name: 'X', participants: [{ player: null }] } },
      ],
    },
  };

  it('extracts identities from the top 8', () => {
    const [p, ...rest] = entrantPlayers(event, { game: 'tekken-8' });
    expect(rest).toEqual([]);
    expect(p).toMatchObject({
      key: 'arslanash',
      name: 'Arslan Ash',
      playerId: '123',
      prefix: 'TM',
      userSlug: 'user/abc',
      country: 'PK',
      game: 'tekken-8',
      videogameId: '49783',
    });
    expect(p.socials).toHaveLength(1);
  });
});

describe('summarisePlayer', () => {
  const ME = '1';
  const games = new Map([['49783', 'tekken-8']]);
  const slot = (entrantId, playerId, tag, score) => ({
    entrant: { id: entrantId, participants: [{ player: { id: playerId, gamerTag: tag } }] },
    standing: { stats: { score: { value: score } } },
  });
  const set = (id, winner, opp, oppTag, scores, vg = 49783) => ({
    id,
    winnerId: winner,
    event: { videogame: { id: vg } },
    slots: [slot(`e${id}`, ME, 'Me', scores[0]), slot(`o${id}`, opp, oppTag, scores[1])],
  });

  const result = summarisePlayer({
    playerId: ME,
    standings: [
      {
        placement: 3,
        entrant: {
          event: {
            name: 'Tekken 8',
            slug: 'tournament/a/event/t8',
            numEntrants: 512,
            startAt: 1_760_000_000,
            isOnline: false,
            videogame: { id: 49783 },
            tournament: { name: 'Big Major' },
          },
        },
      },
      {
        placement: 1,
        entrant: {
          event: {
            name: 'T8',
            slug: 'tournament/b/event/t8',
            numEntrants: 64,
            startAt: 1_770_000_000,
            isOnline: true,
            videogame: { id: 49783 },
            tournament: { name: 'Weekly' },
          },
        },
      },
      // A game the site doesn't cover is left out.
      {
        placement: 1,
        entrant: { event: { name: 'Other', startAt: 1_770_000_000, videogame: { id: 9 } } },
      },
    ],
    sets: [
      set('1', 'e1', '2', 'Knee', [3, 1]),
      set('2', 'o2', '2', 'Knee', [2, 3]),
      set('3', 'e3', '3', 'Nobody', [3, 0]),
      set('4', 'e4', '2', 'Knee', [0, -1]), // DQ: not counted
      set('5', 'e5', '2', 'Knee', [3, 0], 9), // other game: not counted
      { id: '6', winnerId: null, slots: [] }, // unfinished
    ],
    charSets: [
      {
        slots: [slot('c1', ME, 'Me'), slot('c2', '2', 'Knee')],
        games: [
          {
            selections: [
              { entrant: { id: 'c1' }, character: { name: 'King' } },
              { entrant: { id: 'c2' }, character: { name: 'Bryan' } },
            ],
          },
          { selections: [{ entrant: { id: 'c1' }, character: { name: 'King' } }] },
          { selections: [{ entrant: { id: 'c1' }, character: { name: 'Jack-8' } }] },
        ],
      },
    ],
    gameByVideogame: games,
    notableKeys: new Set(['knee']),
  });

  it('lists covered results newest first with start.gg links', () => {
    expect(result.recentResults.map((r) => r.tournament)).toEqual(['Weekly', 'Big Major']);
    expect(result.recentResults[1]).toMatchObject({
      game: 'tekken-8',
      placement: 3,
      entrants: 512,
      online: false,
      url: 'https://www.start.gg/tournament/a/event/t8',
    });
  });

  it('counts completed sets, skipping DQs and other games', () => {
    expect(result.record).toEqual({ wins: 2, losses: 1 });
  });

  it('keeps head-to-head only against profiled players', () => {
    expect(result.h2h).toEqual([{ opponent: 'Knee', wins: 1, losses: 1 }]);
  });

  it("counts only the player's own character picks", () => {
    expect(result.characters).toEqual([
      { name: 'King', games: 2 },
      { name: 'Jack-8', games: 1 },
    ]);
  });

  it('returns empty data safely', () => {
    expect(summarisePlayer({ playerId: '1' })).toEqual({
      recentResults: [],
      record: null,
      h2h: [],
      characters: [],
    });
  });
});

describe('player index with start.gg data', () => {
  const base = {
    rankings: {
      'tekken-8': {
        title: 'TWT',
        asOf: '2026-11-01',
        standings: [{ rank: 1, player: 'Arslan Ash', points: 100 }],
      },
    },
    players: [],
  };

  it('merges start.gg data and uses its country as a fallback', () => {
    const index = buildPlayerIndex({
      ...base,
      playersStartgg: [
        {
          key: 'arslanash',
          name: 'Arslan Ash',
          country: 'PK',
          socials: [{ type: 'X', handle: 'a', url: 'https://x.com/a' }],
          record: { wins: 5, losses: 1 },
          recentResults: [],
          h2h: [],
          characters: [{ name: 'Kunimitsu', games: 4 }],
        },
      ],
    });
    const p = index.find('Arslan Ash');
    expect(p.country).toBe('PK');
    expect(p.startgg.record).toEqual({ wins: 5, losses: 1 });
    expect(p.startgg.characters[0].name).toBe('Kunimitsu');
  });

  it('prefers the curated (sourced) country', () => {
    const index = buildPlayerIndex({
      ...base,
      players: [{ name: 'Arslan Ash', country: 'PK' }],
      playersStartgg: [{ key: 'arslanash', name: 'Arslan Ash', country: 'AE' }],
    });
    expect(index.find('Arslan Ash').country).toBe('PK');
  });

  it('has no start.gg block when there is no data', () => {
    expect(buildPlayerIndex(base).find('Arslan Ash').startgg).toBeNull();
  });
});

describe('matchProfiled', () => {
  const index = buildPlayerIndex({
    rankings: {
      'tekken-8': {
        title: 'TWT',
        standings: [
          { rank: 1, player: 'KNEE', points: 100 },
          { rank: 2, player: 'M. Zubair', points: 90 },
        ],
      },
    },
  });
  const e = (name, game, placement, playerId = name) => ({
    key: name.toLowerCase(),
    name,
    game,
    placement,
    playerId,
  });

  it('matches profiled players by any spelling, outside the top 8 too', () => {
    const out = matchProfiled([e('Knee', 'tekken-8', 33), e('MZubair', 'tekken-8', 17)], index);
    expect(out.map((p) => [p.key, p.placement])).toEqual([
      ['mzubair', 17],
      ['knee', 33],
    ]);
  });

  it("ignores same-tag players in games the site doesn't have for them", () => {
    expect(matchProfiled([e('Knee', 'street-fighter-6', 1, 'other')], index)).toEqual([]);
  });

  it('prefers the best placing when a player appears in several events', () => {
    const out = matchProfiled(
      [e('KNEE', 'tekken-8', 49, 'a'), e('KNEE', 'tekken-8', 2, 'a')],
      index,
    );
    expect(out).toHaveLength(1);
    expect(out[0].placement).toBe(2);
  });

  it('skips players without a profile', () => {
    expect(matchProfiled([e('Somebody', 'tekken-8', 1)], index)).toEqual([]);
  });
});

describe('countryCode flags', () => {
  it('maps United Kingdom to GB, not the reserved UK code', () => {
    expect(countryCode('United Kingdom')).toBe('GB');
    expect(countryCode('UK')).toBe('GB');
    expect(countryCode('Germany')).toBe('DE');
    expect(countryCode('Russia')).toBe('RU');
  });

  it('gives every country name a code that has a flag file', async () => {
    const { existsSync } = await import('node:fs');
    const names = new Intl.DisplayNames(['en'], { type: 'region' });
    const missing = [];
    for (let i = 65; i < 91; i++) {
      for (let j = 65; j < 91; j++) {
        const code = String.fromCharCode(i, j);
        let label;
        try {
          label = names.of(code);
        } catch {
          continue;
        }
        if (!label || label === code) continue;
        const mapped = countryCode(label);
        if (
          mapped &&
          !existsSync(`node_modules/flag-icons/flags/4x3/${mapped.toLowerCase()}.svg`)
        ) {
          missing.push(`${label} → ${mapped}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });
});
