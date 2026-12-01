import { describe, expect, it } from 'vitest';
import { linkCharacterMentions, linkPlayerMentions, linkableName } from '../build/player-links.js';
import { POSTS, EVENTS, PLAYERS as PLAYERS_ALL } from '../build/pages.js';
import { postsLinkingTo, relatedPostsSection } from '../build/blog-html.js';
import { eventPostsHtml } from '../build/event-html.js';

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

  it('also links distinctive 3-character names (capitals and digits only)', () => {
    expect(linkableName('GO1')).toBe(true);
    expect(linkableName('ZJZ')).toBe(true);
    for (const n of ['mok', 'Jr.', 'AK', '123', 'Go1']) expect(linkableName(n), n).toBe(false);
    const players = [{ name: 'GO1', aliases: [], slug: 'go1', games: ['fatal-fury'] }];
    expect(linkPlayerMentions('GO1 won. GO1s and go1 stay.', players, { game: 'fatal-fury' })).toBe(
      '[GO1](/players/go1/) won. GO1s and go1 stay.',
    );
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

describe('links from pages back to blog posts', () => {
  // Real posts (so cards render) with the slug, game and body swapped for the test.
  const fake = (slug, game, html) => ({ ...POSTS[0], slug, game, html });
  const posts = [
    fake('a', 'tekken-8', '<a href="/players/atif/">Atif</a> beat <a href="/players/ak/">AK</a>'),
    fake('b', 'tekken-8', '<a href="/players/atif/">Atif</a> at <a href="/events/evo/">Evo</a>'),
    fake('c', 'tekken-8', 'No links. Atif is mentioned in text only.'),
    fake('d', 'street-fighter-6', '<a href="/events/evo/">Evo</a>'),
  ];

  it('finds posts that link to a page, or to every one of several pages', () => {
    expect(postsLinkingTo(posts, '/players/atif/').map((p) => p.slug)).toEqual(['a', 'b']);
    expect(postsLinkingTo(posts, '/players/atif/', '/players/ak/').map((p) => p.slug)).toEqual([
      'a',
    ]);
    // A prefix must not match a longer slug.
    expect(postsLinkingTo(posts, '/players/at/')).toEqual([]);
  });

  it('renders nothing rather than an empty section', () => {
    expect(relatedPostsSection([], [], { id: 'x', title: 'X' })).toBe('');
  });

  it('puts posts about an event before other posts for the game', () => {
    // b and d link to the guide (d is another game, but still about this event); a and c are
    // only same-game filler, so they come after, and the limit cuts c.
    const html = eventPostsHtml({ slug: 'evo', game: 'tekken-8' }, posts, [], 3);
    const at = (slug) => html.indexOf(`/blog/${slug}/`);
    expect(at('b')).toBeGreaterThan(-1);
    expect(at('d')).toBeGreaterThan(-1);
    expect(at('b')).toBeLessThan(at('a'));
    expect(at('d')).toBeLessThan(at('a'));
    expect(at('c')).toBe(-1);
  });

  it('finds real posts covering real players', () => {
    const covered = PLAYERS_ALL.filter((p) => postsLinkingTo(POSTS, `/players/${p.slug}/`).length);
    expect(covered.length).toBeGreaterThan(0);
  });
});

describe('automatic character links', () => {
  const CHARS = [
    { name: 'King', gameId: 'tekken-8', path: '/characters/tekken-8/king/' },
    { name: 'Reina', gameId: 'tekken-8', path: '/characters/tekken-8/reina/' },
    { name: 'Ky', gameId: 'guilty-gear-strive', path: '/characters/guilty-gear-strive/ky/' },
    { name: 'Ken', gameId: 'street-fighter-6', path: '/characters/street-fighter-6/ken/' },
  ];
  const link = (md, game = 'tekken-8', players = []) =>
    linkCharacterMentions(md, CHARS, { game, players });

  it('links the first mention, in articles for that character’s game only', () => {
    expect(link('Reina and Reina.')).toBe('[Reina](/characters/tekken-8/reina/) and Reina.');
    expect(link('Ken and Reina.', 'street-fighter-6')).toBe(
      '[Ken](/characters/street-fighter-6/ken/) and Reina.',
    );
  });

  it('leaves “King of Iron Fist”, two-letter names and player names alone', () => {
    expect(link('The King of Iron Fist Tournament. King won.')).toBe(
      'The King of Iron Fist Tournament. [King](/characters/tekken-8/king/) won.',
    );
    expect(link('Ky wins.', 'guilty-gear-strive')).toBe('Ky wins.');
    expect(link('Reina played.', 'tekken-8', [{ name: 'Reina' }])).toBe('Reina played.');
  });

  it('works alongside player links without double-linking', () => {
    const players = [{ name: 'Arslan Ash', aliases: [], slug: 'arslan-ash', games: ['tekken-8'] }];
    const md = linkPlayerMentions('Arslan Ash picked King.', players, { game: 'tekken-8' });
    expect(link(md, 'tekken-8', players)).toBe(
      '[Arslan Ash](/players/arslan-ash/) picked [King](/characters/tekken-8/king/).',
    );
  });
});
