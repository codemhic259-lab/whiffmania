import { describe, expect, it } from 'vitest';
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  cardFor,
  cardSvg,
  dateRange,
  needsCard,
  renderCard,
  wrap,
} from '../build/share-cards.js';
import { PAGES, GAMES } from '../build/pages.js';
import showdowns from '../src/data/showdowns.json';
import sharp from 'sharp';

const ctx = { games: GAMES, showdowns };

describe('share cards', () => {
  it('gives every indexable page without a photo a card', () => {
    for (const page of PAGES.filter(needsCard)) {
      const card = cardFor(page, ctx);
      expect(card.title, page.id).toBeTruthy();
      expect(card.eyebrow, page.id).toBeTruthy();
    }
    expect(PAGES.filter((p) => p.noindex).every((p) => !needsCard(p))).toBe(true);
  });

  it('says what the page is about', () => {
    const atif = cardFor(
      PAGES.find((p) => p.id === 'player-atif'),
      ctx,
    );
    expect(atif).toMatchObject({ title: 'Atif', game: 'tekken-8' });
    expect(atif.eyebrow).toContain('Player profile');
    const event = cardFor(
      PAGES.find((p) => p.kind === 'event'),
      ctx,
    );
    expect(event.eyebrow).toContain('Event guide');
    expect(event.subtitle).toMatch(/\d{4}/);
  });

  it('escapes text and wraps long titles', () => {
    const svg = cardSvg({ eyebrow: 'A <b>', title: 'x & y', subtitle: '"q"', game: null });
    expect(svg).toContain('A &lt;B&gt;');
    expect(svg).toContain('X &amp; Y');
    expect(svg).not.toContain('<b>');
    expect(wrap('one two three four five six', 9, 2)).toEqual(['one two', 'three…']);
  });

  it('formats compact date ranges', () => {
    expect(
      dateRange('2026-11-27T00:00:00+01:00', '2026-11-29T00:00:00+01:00', 'Europe/Stockholm'),
    ).toBe('27–29 Nov 2026');
    expect(dateRange('2026-11-30T00:00:00Z', '2026-12-02T00:00:00Z', 'UTC')).toBe(
      '30 Nov – 2 Dec 2026',
    );
  });

  it('renders a 1200×630 PNG with the bundled fonts', async () => {
    const png = await renderCard(
      cardSvg(
        cardFor(
          PAGES.find((p) => p.id === 'home'),
          ctx,
        ),
      ),
    );
    const meta = await sharp(png).metadata();
    expect([meta.format, meta.width, meta.height]).toEqual(['png', CARD_WIDTH, CARD_HEIGHT]);
    expect(png.length).toBeLessThan(80 * 1024);
  });
});
