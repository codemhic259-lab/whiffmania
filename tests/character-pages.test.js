import { describe, expect, it } from 'vitest';
import {
  characterPages,
  characterPath,
  characterSlug,
  hasCharacterPage,
} from '../src/lib/characters.js';
import { characterBodyHtml, characterFaq, characterSummary } from '../build/character-html.js';
import { characterFanArt } from '../build/fan-art.js';
import { CHARACTER_PAGES, GAMES, PAGES } from '../build/pages.js';

const G = 'street-fighter-6';
const player = (name, picks) => ({
  name,
  slug: name.toLowerCase(),
  notable: true,
  career: { characters: picks.map(([c, games]) => ({ name: c, games, game: G })) },
});
const INDEX = {
  list: [
    player('Ann', [
      ['Ryu', 90],
      ['Ken', 10],
    ]),
    player('Bob', [
      ['Ryu', 40],
      ['Luke', 60],
    ]),
    player('Cat', [['Luke', 100]]),
    player('Dan', [['Ken', 100]]),
    player('Eve', [
      ['Juri', 100],
      ['Ryu', 2],
    ]),
  ],
};
const GAMES_ = [{ id: G, name: 'Street Fighter 6', short: 'SF6' }];

describe('character pages', () => {
  it('slugs and paths are URL-safe', () => {
    expect(characterSlug('M. Bison')).toBe('m-bison');
    expect(characterSlug('Asuka R♯')).toBe('asuka-r-sharp');
    expect(characterPath(G, 'Chun-Li')).toBe('/characters/street-fighter-6/chun-li/');
  });

  it('only gives a page to characters at least two players play regularly', () => {
    const pages = characterPages(INDEX, [G]);
    // Ryu (Ann main, Bob 40%), Luke (Bob main, Cat main), Ken (Ann 10%, Dan main).
    // Juri has one player; Eve's 2 Ryu games are under a tenth of hers.
    expect(pages.map((p) => p.name).sort()).toEqual(['Ken', 'Luke', 'Ryu']);
    const ryu = pages.find((p) => p.name === 'Ryu');
    expect(ryu.players.map((x) => [x.player.name, x.games, x.main])).toEqual([
      ['Ann', 90, true],
      ['Bob', 40, false],
    ]);
    expect(hasCharacterPage({ players: [1, 2] }, { players: 3 })).toBe(false);
  });

  it('writes a sourced summary and FAQ from the numbers', () => {
    const ryu = characterPages(INDEX, [G]).find((p) => p.name === 'Ryu');
    const summary = characterSummary(ryu, GAMES_);
    expect(summary).toContain('played regularly by 2 of the 5 profiled Street Fighter 6 players');
    expect(summary).toContain('main of Ann');
    const faq = characterFaq(ryu, GAMES_);
    expect(faq.map((f) => f.id)).toEqual(['faq-char-who', 'faq-char-popular', 'faq-char-main']);
    const html = characterBodyHtml(ryu, GAMES_, characterPages(INDEX, [G]));
    expect(html).toContain('href="/players/ann/"');
    expect(html).toContain('/characters/street-fighter-6/luke/');
    expect(html).toContain('/og/character-street-fighter-6-ryu.webp');
  });

  it('uses official art when the character has some', () => {
    expect(characterFanArt('guilty-gear-strive', 'Sol')?.key).toBe('ggst-sol');
    expect(characterFanArt('street-fighter-6', 'Mai')).toBeNull();
  });

  it('has one page per character page in the site, all in /characters/', () => {
    const pages = PAGES.filter((p) => p.kind === 'character');
    expect(pages).toHaveLength(CHARACTER_PAGES.length);
    for (const p of pages) {
      expect(p.path).toMatch(/^\/characters\/[a-z0-9-]+\/[a-z0-9-]+\/$/);
      expect(GAMES.some((g) => g.id === p.character.gameId)).toBe(true);
    }
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });
});
