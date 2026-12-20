/**
 * Share cards: a 1200×630 PNG per page (og:image / twitter:image), drawn at build time
 * from an SVG with resvg and the site's own fonts (bundled in build/fonts, SIL Open Font
 * License), so cards render the same on any build machine. Pages with a credited photo
 * (blog posts, game hubs) keep the photo as their share image.
 *
 * Layout: page type and game on top, the title in the heading font, one fact line
 * (ranking, dates, …), the Whiffmania wordmark, and the home page's four glowing game
 * slashes and four-colour bar.
 */
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import { eventSchedule } from './event-html.js';
import { formatDate } from '../src/lib/format.js';
import { TAGLINE, brandMarkInner } from './brand.js';
import { characterPortraitPath, characterThumbPaths, postThumbPaths } from './thumb-paths.js';

const FONT_DIR = join(dirname(fileURLToPath(import.meta.url)), 'fonts');
export const FONT_FILES = [
  'Rajdhani-Bold.ttf',
  'Rajdhani-SemiBold.ttf',
  'Inter.ttf',
  'Anton-Regular.ttf',
].map((f) => join(FONT_DIR, f));

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;

/** Same colours as the game tags in main.css. */
const GAME_COLORS = {
  'tekken-8': '#d1202b',
  'street-fighter-6': '#c27803',
  'fatal-fury-city-of-the-wolves': '#1c5fb8',
  'guilty-gear-strive': '#7c3aed',
};
const SLASH_COLORS = Object.values(GAME_COLORS);
const SITE_RED = '#d1202b';
const INK = '#12141b';
const MUTED = '#566072';

const xml = (s) =>
  String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

/** Greedy word wrap by character count, with an ellipsis if it runs out of lines. */
export function wrap(text, maxChars, maxLines) {
  const words = String(text ?? '')
    .split(/\s+/)
    .filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (next.length <= maxChars || !line) {
      line = next;
    } else {
      lines.push(line);
      line = w;
    }
  }
  if (line) lines.push(line);
  if (lines.length <= maxLines) return lines;
  const kept = lines.slice(0, maxLines);
  kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.;:–-]+$/, '')}…`;
  return kept;
}

const gameName = (games, id) => games.find((g) => g.id === id);

/** "27–29 Nov 2026", "30 Nov – 2 Dec 2026" or "27 Nov 2026" in the event's time zone. */
export function dateRange(start, end, timeZone) {
  const part = (v, opts) =>
    new Intl.DateTimeFormat('en-GB', { timeZone, ...opts }).format(new Date(v));
  const s = {
    d: part(start, { day: 'numeric' }),
    m: part(start, { month: 'short' }),
    y: part(start, { year: 'numeric' }),
  };
  if (!end || end === start) return `${s.d} ${s.m} ${s.y}`;
  const e = {
    d: part(end, { day: 'numeric' }),
    m: part(end, { month: 'short' }),
    y: part(end, { year: 'numeric' }),
  };
  if (s.y !== e.y) return `${s.d} ${s.m} ${s.y} – ${e.d} ${e.m} ${e.y}`;
  if (s.m !== e.m) return `${s.d} ${s.m} – ${e.d} ${e.m} ${e.y}`;
  return `${s.d}–${e.d} ${e.m} ${e.y}`;
}

/** What a page's card says: { eyebrow, title, subtitle, game }. */
export function cardFor(page, { games = [], showdowns = [] } = {}) {
  const shortOf = (id) => gameName(games, id)?.short;
  switch (page.kind) {
    case 'game':
      return {
        eyebrow: 'Game hub',
        title: page.game.name,
        subtitle: page.game.circuit ?? page.description,
        game: page.game.id,
      };
    case 'player': {
      const p = page.player;
      const best = p.rankings?.[0];
      const fact = best
        ? `#${best.rank} · ${best.title} · ${Number(best.points).toLocaleString('en-US')} pts`
        : p.titles?.length
          ? `${p.titles.length} title${p.titles.length > 1 ? 's' : ''} · ${p.titles[0].event}`
          : p.leagues?.[0]
            ? `${p.leagues[0].league} · ${p.leagues[0].region} champion`
            : p.qualifications?.[0]
              ? `Qualified for ${p.qualifications[0].event}`
              : (p.team ?? '');
      return {
        eyebrow: ['Player profile', ...(p.games ?? []).map(shortOf).filter(Boolean)].join(' · '),
        title: p.name,
        subtitle: [p.team, fact].filter(Boolean).join(' · '),
        game: p.games?.[0],
      };
    }
    case 'post':
      return {
        eyebrow: ['Blog', shortOf(page.post.game)].filter(Boolean).join(' · '),
        title: page.post.title,
        subtitle: `By ${page.post.author} · ${formatDate(page.post.publishedAt, 'UTC')}`,
        game: page.post.game,
      };
    case 'h2h': {
      const { a, b, aWins, bWins, sets } = page.pair;
      const shared = (a.games ?? []).filter((id) => (b.games ?? []).includes(id));
      return {
        eyebrow: ['Head-to-head', ...shared.map(shortOf).filter(Boolean)].join(' · '),
        title: `${a.name} vs ${b.name}`,
        subtitle: `${aWins}–${bWins} in ${sets} sets on start.gg`,
        game: shared[0] ?? a.games?.[0] ?? null,
      };
    }
    case 'event': {
      const s = eventSchedule(page.event, showdowns);
      return {
        eyebrow: ['Event guide', shortOf(page.event.game)].filter(Boolean).join(' · '),
        title: page.event.title,
        subtitle: s
          ? [dateRange(s.startsAt, s.endsAt, s.timeZone), s.city].filter(Boolean).join(' · ')
          : '',
        game: page.event.game,
      };
    }
    default:
      return {
        eyebrow: page.id === 'home' ? 'Fighting game esports' : (page.nav ?? page.heading),
        title: page.heading,
        subtitle: page.id === 'home' ? TAGLINE : page.description,
        game: null,
      };
  }
}

/** The card as SVG (all text escaped). */
export function cardSvg({ eyebrow, title, subtitle, game }) {
  const accent = GAME_COLORS[game] ?? SITE_RED;
  const upper = String(title ?? '').toUpperCase();
  const size = upper.length <= 18 ? 104 : upper.length <= 36 ? 84 : 68;
  const titleLines = wrap(upper, Math.floor(760 / (size * 0.52)), 3);
  // Long titles leave room for one subtitle line above the wordmark.
  const subLines = wrap(subtitle, 46, titleLines.length >= 3 ? 1 : 2);
  const titleTop = 196 + size * 0.8;
  const subTop = titleTop + (titleLines.length - 1) * size * 0.98 + 66;

  const slashes = SLASH_COLORS.map((c, i) => {
    const x = 900 + i * 26;
    return `<polygon points="${x + 150},0 ${x + 168},0 ${x + 18},${CARD_HEIGHT} ${x},${CARD_HEIGHT}" fill="${c}"/>`;
  }).join('');
  const bar = SLASH_COLORS.map(
    (c, i) =>
      `<rect x="${i * (CARD_WIDTH / 4)}" y="${CARD_HEIGHT - 14}" width="${CARD_WIDTH / 4}" height="14" fill="${c}"/>`,
  ).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}">
  <defs>
    <pattern id="dots" width="22" height="22" patternUnits="userSpaceOnUse"><circle cx="4" cy="4" r="2" fill="#d5dae3"/></pattern>
    <filter id="glow" x="-50%" y="-10%" width="200%" height="120%"><feGaussianBlur stdDeviation="12"/></filter>
  </defs>
  <rect width="100%" height="100%" fill="#ffffff"/>
  <polygon points="980,0 ${CARD_WIDTH},0 ${CARD_WIDTH},${CARD_HEIGHT} 830,${CARD_HEIGHT}" fill="#f1f3f7"/>
  <polygon points="980,0 ${CARD_WIDTH},0 ${CARD_WIDTH},${CARD_HEIGHT} 830,${CARD_HEIGHT}" fill="url(#dots)"/>
  <g filter="url(#glow)" opacity="0.55">${slashes}</g>
  <g>${slashes}</g>
  <rect x="72" y="104" width="44" height="8" rx="4" fill="${accent}"/>
  <text x="132" y="117" font-family="Rajdhani" font-weight="600" font-size="30" letter-spacing="3" fill="${accent}">${xml(String(eyebrow ?? '').toUpperCase())}</text>
  ${titleLines
    .map(
      (l, i) =>
        `<text x="72" y="${titleTop + i * size * 0.98}" font-family="Rajdhani" font-weight="700" font-size="${size}" fill="${INK}">${xml(l)}</text>`,
    )
    .join('\n  ')}
  ${subLines
    .map(
      (l, i) =>
        `<text x="72" y="${subTop + i * 42}" font-family="Inter" font-size="30" fill="${MUTED}">${xml(l)}</text>`,
    )
    .join('\n  ')}
  <svg x="72" y="${CARD_HEIGHT - 104}" width="60" height="60" viewBox="0 0 64 64">${brandMarkInner('card')}</svg>
  <text x="146" y="${CARD_HEIGHT - 55}" font-family="Anton" font-size="46" letter-spacing="1"><tspan fill="${INK}">WHIFF</tspan><tspan fill="${SITE_RED}">MANIA</tspan></text>
  ${bar}
</svg>`;
}

/** Render a card SVG to a compressed PNG with the bundled fonts. */
export async function renderCard(svg) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: CARD_WIDTH },
    font: { fontFiles: FONT_FILES, loadSystemFonts: false, defaultFontFamily: 'Inter' },
  });
  // Flat colours compress well as a palette PNG (roughly a quarter of the size).
  return sharp(resvg.render().asPng()).png({ palette: true, quality: 90, effort: 8 }).toBuffer();
}

/** Where a page's card is published (posts: their thumbnail). */
export const cardPath = (page) =>
  page.kind === 'post'
    ? postThumbPaths(page.post).jpg
    : page.kind === 'character'
      ? characterThumbPaths(page.character.gameId, page.character.slug).jpg
      : `/og/${page.id}.png`;

/** Pages that get a generated card (indexable pages without their own photo). */
export const needsCard = (page) =>
  !page.noindex &&
  !(page.kind === 'post' && page.post?.image) &&
  !(page.kind === 'game' && page.game?.photo);

/** Vite plugin: emit /og/<page-id>.png for every page that needs a generated card. */
export function shareCards() {
  return {
    name: 'share-cards',
    apply: 'build',
    async generateBundle() {
      const { PAGES, GAMES } = await import('./pages.js');
      const { loadBuildData } = await import('./data.js');
      const { renderThumbnail } = await import('./thumbnails.js');
      const data = loadBuildData();
      const context = { games: GAMES, showdowns: data.showdowns };

      // News stories link to their source, so their thumbnail is only a card image.
      const { newsFanArt } = await import('./fan-art.js');
      const { MONETIZATION } = await import('./monetization.js');
      const { newsThumbPaths } = await import('../src/lib/thumbs.js');
      for (const item of data.news ?? []) {
        const game = [].concat(item.game ?? [])[0];
        const art = newsFanArt(item, MONETIZATION);
        const files = await renderThumbnail(
          { title: item.title, game, art, thumb: null },
          { jpg: false },
        );
        const paths = newsThumbPaths(item);
        for (const key of ['webp', 'webpSmall', 'webp400', 'webp800']) {
          this.emitFile({ type: 'asset', fileName: paths[key].slice(1), source: files[key] });
        }
      }
      for (const page of PAGES.filter(needsCard)) {
        if (page.kind === 'post') {
          // Posts get a designed thumbnail: share JPEG plus WebP copies for the site.
          const files = await renderThumbnail(page.post);
          const paths = postThumbPaths(page.post);
          for (const key of ['jpg', 'webp', 'webpSmall', 'webp400', 'webp800']) {
            this.emitFile({ type: 'asset', fileName: paths[key].slice(1), source: files[key] });
          }
          continue;
        }
        if (page.kind === 'character') {
          // Character pages: the official render as the page portrait, and a share card.
          const { characterFanArt } = await import('./fan-art.js');
          const { MONETIZATION } = await import('./monetization.js');
          const { renderPortrait } = await import('./thumbnails.js');
          const c = page.character;
          const art = characterFanArt(c.gameId, c.name, MONETIZATION);
          if (art) {
            this.emitFile({
              type: 'asset',
              fileName: characterPortraitPath(c.gameId, c.slug).slice(1),
              source: await renderPortrait(art.file),
            });
          }
          const files = await renderThumbnail(
            { title: c.name, game: c.gameId, art, thumb: 'mascot' },
            { webp: false },
          );
          this.emitFile({
            type: 'asset',
            fileName: characterThumbPaths(c.gameId, c.slug).jpg.slice(1),
            source: files.jpg,
          });
          continue;
        }
        const source = await renderCard(cardSvg(cardFor(page, context)));
        this.emitFile({ type: 'asset', fileName: cardPath(page).slice(1), source });
      }
    },
  };
}
