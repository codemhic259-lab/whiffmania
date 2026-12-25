/**
 * schema.org JSON-LD for each page (rich results in search, and machine-readable facts
 * for answer/generative engines). Built from the same data and FAQ text that is visible
 * on the page.
 */
import { authorNode, loadAuthors } from './authors.js';

import {
  CONTACT_EMAIL,
  SOCIAL_PROFILES,
  GAMES,
  POSTS,
  SITE_DESCRIPTION,
  SITE_NAME,
} from './pages.js';
import { crumbTrail } from './html.js';
import { buildPlayerIndex, notablePlayers } from '../src/lib/players.js';
import { countryName } from '../src/sections/player-link.js';
import { eventSchedule } from './event-html.js';
import { cardPath, needsCard } from './share-cards.js';
import { postThumbPaths } from './thumb-paths.js';

const AUTHORS = loadAuthors();

const toDay = (iso, timeZone = 'UTC') => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
};

const clean = (obj) => JSON.parse(JSON.stringify(obj)); // drops undefined fields

// Generic sport label; the specific game is on each page's VideoGame node.
const SPORT = 'Fighting game esports';

/**
 * Who runs an event, when we know: a circuit's world finals ("Finals") and a team league's
 * championship ("Team finals") are run by the game's publisher, and Evo events by Evo. Other
 * events are run by independent organisers we don't record, so they get none.
 */
export function eventOrganizer(s, games = GAMES) {
  if (s.tier === 'Evo') return { '@type': 'Organization', name: 'Evo', url: 'https://www.evo.gg/' };
  if (s.tier !== 'Finals' && s.tier !== 'Team finals') return undefined;
  const g = games.find((x) => x.id === [].concat(s.game ?? [])[0]);
  return g?.publisher
    ? clean({ '@type': 'Organization', name: g.publisher, url: g.circuitUrl })
    : undefined;
}

function eventNode(s, base = '') {
  const online = /online/i.test(s.city);
  const day = (v) => (v && s.allDay ? toDay(v, s.timeZone) : v);
  return clean({
    '@type': 'SportsEvent',
    name: s.name,
    sport: SPORT,
    url: s.url,
    image: base ? `${base}/og/events.png` : undefined,
    startDate: day(s.startsAt),
    // An all-day entry with no end is a single-day event: it ends the day it starts.
    endDate: day(s.endsAt ?? (s.allDay ? s.startsAt : undefined)),
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: online
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: online
      ? { '@type': 'VirtualLocation', url: s.url }
      : {
          '@type': 'Place',
          name: s.venue ?? s.city ?? s.country,
          address: {
            '@type': 'PostalAddress',
            addressLocality: s.city,
            addressCountry: s.country,
          },
        },
    description: s.detail ?? [s.tier, 'event', s.city && `in ${s.city}`].filter(Boolean).join(' '),
    organizer: eventOrganizer(s),
  });
}

const person = (name) => ({ '@type': 'Person', name });

const standingsList = (r) => ({
  '@type': 'ItemList',
  name: r.title,
  itemListOrder: 'https://schema.org/ItemListOrderDescending',
  itemListElement: r.standings.map((s) => ({
    '@type': 'ListItem',
    position: s.rank,
    name: `${s.player}: ${s.points} points`,
    item: clean({
      ...person(s.player),
      memberOf: s.team ? { '@type': 'SportsTeam', name: s.team } : undefined,
    }),
  })),
});

const upcomingEvents = (showdowns, name, base = '') => ({
  '@type': 'ItemList',
  name,
  itemListElement: showdowns
    .filter((s) => s.tier !== 'Deadline' && new Date(s.endsAt ?? s.startsAt) > new Date())
    .map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: eventNode(s, base) })),
});

/** schema.org VideoGame for a game hub. */
export const videoGame = (g) => ({
  '@type': 'VideoGame',
  name: g.name,
  genre: 'Fighting',
  publisher: { '@type': 'Organization', name: g.publisher },
});

/** schema.org Person for a player profile, from verified data only. */
export function personNode(p, base, games = []) {
  const gameName = (id) => games.find((g) => g.id === id)?.name;
  return clean({
    '@type': 'Person',
    '@id': `${base}/players/${p.slug}/#person`,
    name: p.name,
    alternateName: p.aliases.length ? p.aliases : undefined,
    url: `${base}/players/${p.slug}/`,
    image: p.photo?.src ? `${base}${p.photo.src}` : undefined,
    memberOf: p.team ? { '@type': 'SportsTeam', name: p.team } : undefined,
    nationality: p.country ? { '@type': 'Country', name: countryName(p.country) } : undefined,
    knowsAbout: p.games.map(gameName).filter(Boolean),
    award:
      p.titles.length || p.leagues?.length
        ? [
            ...p.titles.map((t) => `Champion, ${t.event}`),
            ...(p.leagues ?? []).map((l) => `${l.league} ${l.region} champion (${l.team})`),
          ]
        : undefined,
    description: p.rankings[0]
      ? `#${p.rankings[0].rank} in the ${p.rankings[0].title} (${p.rankings[0].points} points)`
      : undefined,
  });
}

/** schema.org BlogPosting for a post (sources become citations). */
export function blogPostingNode(post, base = '', games = GAMES) {
  const url = `${base}/blog/${post.slug}/`;
  const game = games.find((g) => g.id === post.game);
  return clean({
    '@type': post.live ? 'LiveBlogPosting' : 'BlogPosting',
    '@id': `${url}#article`,
    coverageStartTime: post.live ? post.publishedAt : undefined,
    url,
    headline: post.title,
    description: post.description,
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    inLanguage: 'en',
    author: authorNode(AUTHORS, post.author, base),
    publisher: { '@id': `${base}/#organization` },
    mainEntityOfPage: { '@id': `${url}#webpage` },
    image: post.image
      ? {
          '@type': 'ImageObject',
          url: `${base}${post.image.share ?? post.image.src}`,
          width: post.image.width,
          height: post.image.height,
          creditText: post.image.credit,
          copyrightNotice: post.image.license,
        }
      : {
          '@type': 'ImageObject',
          url: `${base}${postThumbPaths(post).jpg}`,
          width: 1200,
          height: 630,
        },
    about: game ? videoGame(game) : undefined,
    citation: post.sources.map((s) => ({ '@type': 'CreativeWork', name: s.name, url: s.url })),
  });
}

/** An event guide as a schema.org SportsEvent, with dates and venue from showdowns.json. */
export function sportsEventNode(event, base = '', data = {}) {
  const url = `${base}/events/${event.slug}/`;
  const s = eventSchedule(event, data.showdowns ?? []);
  const game = (data.games ?? GAMES).find((g) => g.id === event.game);
  return clean({
    '@type': 'SportsEvent',
    '@id': `${url}#event`,
    url,
    name: event.title,
    description: event.description,
    image: base ? `${base}/og/event-${event.slug}.png` : undefined,
    startDate: s?.startsAt,
    endDate: s?.endsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: 'https://schema.org/MixedEventAttendanceMode',
    location:
      s?.venue || s?.city
        ? {
            '@type': 'Place',
            name: s.venue ?? s.city,
            address: clean({
              '@type': 'PostalAddress',
              addressLocality: s.city ?? undefined,
              addressCountry: s.country ?? undefined,
            }),
          }
        : undefined,
    organizer: s ? eventOrganizer(s, data.games ?? GAMES) : undefined,
    about: game ? videoGame(game) : undefined,
    mainEntityOfPage: { '@id': `${url}#webpage` },
  });
}

function mainEntityFor(page, data, base = '') {
  if (page.kind === 'post') return blogPostingNode(page.post, base, data.games);
  if (page.kind === 'event') return sportsEventNode(page.event, base, data);
  if (page.id === 'blog') {
    return {
      '@type': 'Blog',
      '@id': `${base}/blog/#blog`,
      name: `${SITE_NAME} blog`,
      publisher: { '@id': `${base}/#organization` },
      blogPost: POSTS.map((p) => ({
        '@type': 'BlogPosting',
        headline: p.title,
        url: `${base}/blog/${p.slug}/`,
        datePublished: p.publishedAt,
      })),
    };
  }
  if (page.kind === 'player') return personNode(page.player, base, data.games);
  if (page.kind === 'author') {
    // Google's ProfilePage needs mainEntity: the person (or newsroom) the page is about.
    const a = page.author;
    const isPerson = a.type === 'Person';
    return {
      '@type': isPerson ? 'Person' : 'Organization',
      '@id': `${base}${page.path}#${isPerson ? 'person' : 'organization'}`,
      name: a.name,
      url: `${base}${page.path}`,
      description: a.bio,
      ...(isPerson && a.role ? { jobTitle: a.role } : {}),
      ...(isPerson ? { worksFor: { '@id': `${base}/#organization` } } : {}),
      ...(a.sameAs?.length ? { sameAs: a.sameAs } : {}),
    };
  }
  if (page.id === 'players') {
    return {
      '@type': 'ItemList',
      name: 'Fighting game player profiles',
      itemListElement: notablePlayers(buildPlayerIndex(data)).map((p, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        url: `${base}/players/${p.slug}/`,
        name: p.name,
      })),
    };
  }
  if (page.kind === 'game') {
    const r = data.rankings?.[page.game.id];
    return r?.standings?.length
      ? standingsList(r)
      : upcomingEvents(
          data.showdowns.filter((s) => [].concat(s.game).includes(page.game.id)),
          `Upcoming ${page.game.name} events`,
          base,
        );
  }
  switch (page.id) {
    case 'news':
      return {
        '@type': 'ItemList',
        name: 'Latest fighting game news',
        itemListElement: data.news.map((a, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          url: a.source.url,
          name: a.title,
        })),
      };
    case 'rankings':
      return {
        '@type': 'ItemList',
        name: 'Fighting game points races',
        itemListElement: Object.values(data.rankings ?? {})
          .filter((r) => r.standings?.length)
          .map((r, i) => ({ '@type': 'ListItem', position: i + 1, item: standingsList(r) })),
      };
    case 'events':
      return upcomingEvents(data.showdowns, 'Upcoming fighting game events', base);
    case 'results':
      return {
        '@type': 'ItemList',
        name: 'Recent fighting game results',
        itemListElement: data.matches.map((m, i) => {
          const [w, l] = m.p1.score > m.p2.score ? [m.p1, m.p2] : [m.p2, m.p1];
          // A single set isn't an event in Google's sense (no venue of its own), so each
          // result is a plain list entry rather than a SportsEvent.
          return clean({
            '@type': 'ListItem',
            position: i + 1,
            name: `${m.event} ${m.round}: ${m.p1.name} vs ${m.p2.name}`,
            description: `${w.name} won ${w.score}–${l.score} on ${m.playedOn}.`,
            url: m.source,
          });
        }),
      };
    case 'brackets':
      return {
        '@type': 'ItemList',
        name: 'Fighting game top 8 brackets',
        // Finished tournaments are results, not events anyone can attend, so they are plain
        // list entries: Google's Event rich results are for upcoming events, and marking past
        // brackets as events only produced "missing offers/performer/endDate" warnings.
        itemListElement: data.brackets.map((b, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          ...clean({
            name: b.event,
            description: b.champion ? `Champion: ${b.champion}` : undefined,
            url: b.source?.url,
          }),
        })),
      };
    case 'interviews':
      return {
        '@type': 'ItemList',
        name: 'Fighting game player quotes',
        itemListElement: data.interviews
          .flatMap((iv) =>
            iv.quotes.map((q) => ({
              '@type': 'Quotation',
              text: q.text,
              spokenByCharacter: person(iv.player),
              datePublished: iv.publishedAt,
              isBasedOn: iv.source.url,
            })),
          )
          .map((item, i) => ({ '@type': 'ListItem', position: i + 1, item })),
      };
    default:
      return undefined;
  }
}

/**
 * @param {import('./pages.js').Page} page
 * @param {object} data   prepared datasets
 * @param {string} siteUrl
 * @param {Array} faqItems FAQ entries rendered on this page (may be empty)
 */
export function structuredData(page, data, siteUrl, faqItems = []) {
  const base = siteUrl || '';
  const pageUrl = `${base}${page.path}`;
  const org = {
    '@type': 'Organization',
    '@id': `${base}/#organization`,
    name: SITE_NAME,
    url: `${base}/`,
    logo: { '@type': 'ImageObject', url: `${base}/icons/icon-512.png`, width: 512, height: 512 },
    description: SITE_DESCRIPTION,
    email: CONTACT_EMAIL,
    ...(SOCIAL_PROFILES.length ? { sameAs: SOCIAL_PROFILES.map((p) => p.url) } : {}),
    contactPoint: {
      '@type': 'ContactPoint',
      contactType: 'editorial',
      email: CONTACT_EMAIL,
      url: `${base}/contact/`,
      availableLanguage: 'English',
    },
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: `${base}/`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': org['@id'] },
    potentialAction: {
      '@type': 'SearchAction',
      target: { '@type': 'EntryPoint', urlTemplate: `${base}/search/?q={search_term_string}` },
      'query-input': 'required name=search_term_string',
    },
  };

  const graph = [org, website];
  const webPage = clean({
    '@type': page.type,
    '@id': `${pageUrl}#webpage`,
    url: pageUrl,
    name: page.title,
    headline: page.heading,
    description: page.description,
    inLanguage: 'en',
    isPartOf: { '@id': website['@id'] },
    publisher: { '@id': org['@id'] },
    // Only a page's own date: the site-wide data time changed every page's HTML each day.
    dateModified: page.lastmod ?? page.post?.updatedAt,
    primaryImageOfPage: {
      '@type': 'ImageObject',
      url: `${base}${
        page.post?.image
          ? (page.post.image.share ?? page.post.image.src)
          : page.game?.photo
            ? (page.game.photo.share ?? page.game.photo.src)
            : needsCard(page)
              ? cardPath(page)
              : '/og-image.png'
      }`,
    },
    breadcrumb: page.id === 'home' ? undefined : { '@id': `${pageUrl}#breadcrumb` },
    about:
      page.kind === 'game' ||
      page.kind === 'character' ||
      page.kind === 'tier' ||
      page.kind === 'power'
        ? videoGame(page.game)
        : page.kind === 'h2h'
          ? // The two players, pointing at the Person entities on their profile pages.
            [page.pair.a, page.pair.b].map((p) => ({
              '@type': 'Person',
              '@id': `${base}/players/${p.slug}/#person`,
              name: p.name,
              url: `${base}/players/${p.slug}/`,
            }))
          : undefined,
    mainEntity: page.id === 'about' ? { '@id': org['@id'] } : mainEntityFor(page, data, base),
  });
  graph.push(webPage);

  if (page.id !== 'home') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageUrl}#breadcrumb`,
      itemListElement: [
        ...crumbTrail(page).map((c, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          name: c.name,
          item: `${base}${c.path}`,
        })),
      ],
    });
  }

  if (faqItems.length) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${pageUrl}#faq`,
      isPartOf: { '@id': `${pageUrl}#webpage` },
      mainEntity: faqItems.map((f) => ({
        '@type': 'Question',
        name: f.question,
        acceptedAnswer: { '@type': 'Answer', text: f.answer },
      })),
    });
  }

  return { '@context': 'https://schema.org', '@graph': graph };
}

/** Serialise JSON-LD safely for embedding in HTML (no "</script>" breakout). */
export function jsonLdScript(obj) {
  const json = JSON.stringify(obj)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026');
  return `<script type="application/ld+json">${json}</script>`;
}
