import { describe, expect, it } from 'vitest';
import { linkPlayerMentions } from '../build/player-links.js';
import { POSTS, EVENTS } from '../build/pages.js';

const PLAYERS = [
  { name: 'Atif', aliases: [], slug: 'atif', games: ['tekken-8'] },
  { name: 'Arslan Ash', aliases: ['Arslan'], slug: 'arslan-ash', games: ['tekken-8'] },
  { name: 'Punk', aliases: [], slug: 'punk', games: ['street-fighter-6'] },
  { name: 'AK', aliases: [], slug: 'ak', games: ['tekken-8'] },
];
const link = (md, game = 'tekken-8') => linkPlayerMentions(md, PLAYERS, { game });

describe('automatic player links', () => {
  it('links only the first mention of each player', () => {
    expect(link('Atif beat **Arslan Ash**. Atif then won.')).toBe(
      '[Atif](/players/atif/) beat **[Arslan Ash](/players/arslan-ash/)**. Atif then won.',
    );
  });

  it('only links players of the article’s game', () => {
    expect(link('Punk and Atif.')).toBe('Punk and [Atif](/players/atif/).');
    expect(link('Punk and Atif.', 'street-fighter-6')).toBe('[Punk](/players/punk/) and Atif.');
  });

  it('matches whole words, exact case, and names of 4+ characters', () => {
    expect(link('Atifs and atif and AKA and AK.')).toBe('Atifs and atif and AKA and AK.');
  });

  it('prefers the longest name and leaves headings, links and code alone', () => {
    const md = [
      '## Atif wins',
      'Read [Atif’s story](/blog/x/) and `Atif`.',
      'Arslan Ash and Arslan.',
    ].join('\n');
    expect(link(md)).toBe(
      [
        '## Atif wins',
        'Read [Atif’s story](/blog/x/) and `Atif`.',
        '[Arslan Ash](/players/arslan-ash/) and Arslan.',
      ].join('\n'),
    );
  });

  it('skips players the author already linked', () => {
    expect(link('[Atif](/players/atif/) and later Atif.')).toBe(
      '[Atif](/players/atif/) and later Atif.',
    );
  });

  it('links players in the real posts and guides', () => {
    const capcom = EVENTS.find((e) => e.slug === 'capcom-cup-13');
    expect(capcom.html).toContain('href="/players/punk/"');
    const twt = POSTS.find((p) => p.slug === 'road-to-twt-2026-global-finals');
    expect(twt.html).toContain('href="/players/farzeen/"');
    // Headings never contain links.
    for (const doc of [...POSTS, ...EVENTS]) {
      expect(/<h[23][^>]*>[^<]*<a /.test(doc.html), doc.slug).toBe(false);
    }
  });
});
