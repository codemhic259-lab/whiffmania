/**
 * schema.org JSON-LD for each page (rich results in search, and machine-readable facts
 * for answer/generative engines). Built from the same data and FAQ text that is visible
 * on the page.
 */
import { SITE_DESCRIPTION, SITE_NAME, pageById } from './pages.js';
import { crumbName } from './html.js';

const toDay = (iso, timeZone = 'UTC') => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return undefined;
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', { timeZone }).format(d);
};

const clean = (obj) => JSON.parse(JSON.stringify(obj)); // drops undefined fields

function eventNode(s) {
  const online = /online/i.test(s.city);
  return clean({
    '@type': 'SportsEvent',
    name: s.name,
    sport: 'Tekken 8',
    url: s.url,
    startDate: s.allDay ? toDay(s.startsAt, s.timeZone) : s.startsAt,
    eventStatus: 'https://schema.org/EventScheduled',
    eventAttendanceMode: online
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: online
      ? { '@type': 'VirtualLocation', url: s.url }
      : {
          '@type': 'Place',
          name: s.country === 'Marina Bay Sands' ? 'Marina Bay Sands' : s.city,
          address: {
            '@type': 'PostalAddress',
            addressLocality: s.city,
            addressCountry: s.country === 'Marina Bay Sands' ? 'Singapore' : s.country,
          },
        },
    description: s.detail,
    organizer:
      s.tier === 'Finals'
        ? {
            '@type': 'Organization',
            name: 'Bandai Namco Entertainment',
            url: 'https://www.bandainamcoent.com/',
          }
        : undefined,
  });
}

const person = (name) => ({ '@type': 'Person', name });

function mainEntityFor(page, data) {
  switch (page.id) {
    case 'news':
      return {
        '@type': 'ItemList',
        name: 'Latest Tekken news',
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
        name: data.rankings.title,
        itemListOrder: 'https://schema.org/ItemListOrderDescending',
        itemListElement: data.rankings.standings.map((s) => ({
          '@type': 'ListItem',
          position: s.rank,
          name: `${s.player}: ${s.points} points`,
          item: clean({
            ...person(s.player),
            memberOf: s.team ? { '@type': 'SportsTeam', name: s.team } : undefined,
          }),
        })),
      };
    case 'events':
      return {
        '@type': 'ItemList',
        name: 'Upcoming Tekken events',
        itemListElement: data.showdowns
          .filter((s) => s.tier !== 'Deadline' && new Date(s.startsAt) > new Date())
          .map((s, i) => ({ '@type': 'ListItem', position: i + 1, item: eventNode(s) })),
      };
    case 'results':
      return {
        '@type': 'ItemList',
        name: 'Recent Tekken 8 results',
        itemListElement: data.matches.map((m, i) => {
          const [w, l] = m.p1.score > m.p2.score ? [m.p1, m.p2] : [m.p2, m.p1];
          return {
            '@type': 'ListItem',
            position: i + 1,
            item: clean({
              '@type': 'SportsEvent',
              name: `${m.event} ${m.round}: ${m.p1.name} vs ${m.p2.name}`,
              sport: 'Tekken 8',
              startDate: m.playedOn,
              superEvent: { '@type': 'SportsEvent', name: m.event },
              competitor: [person(m.p1.name), person(m.p2.name)],
              description: `${w.name} won ${w.score}–${l.score}.`,
              url: m.source,
            }),
          };
        }),
      };
    case 'brackets':
      return {
        '@type': 'ItemList',
        name: 'Tekken 8 top 8 brackets',
        itemListElement: data.brackets.map((b, i) => ({
          '@type': 'ListItem',
          position: i + 1,
          item: clean({
            '@type': 'SportsEvent',
            name: b.event,
            sport: 'Tekken 8',
            startDate: b.sortDate,
            location: b.location ? { '@type': 'Place', name: b.location } : undefined,
            description: b.champion ? `Champion: ${b.champion}` : undefined,
            url: b.source?.url,
          }),
        })),
      };
    case 'interviews':
      return {
        '@type': 'ItemList',
        name: 'Tekken player quotes',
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
  };
  const website = {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: `${base}/`,
    name: SITE_NAME,
    description: SITE_DESCRIPTION,
    inLanguage: 'en',
    publisher: { '@id': org['@id'] },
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
    dateModified: data.meta.updatedAt,
    primaryImageOfPage: { '@type': 'ImageObject', url: `${base}/og-image.png` },
    breadcrumb: page.id === 'home' ? undefined : { '@id': `${pageUrl}#breadcrumb` },
    mainEntity: page.id === 'about' ? { '@id': org['@id'] } : mainEntityFor(page, data),
  });
  graph.push(webPage);

  if (page.id !== 'home') {
    graph.push({
      '@type': 'BreadcrumbList',
      '@id': `${pageUrl}#breadcrumb`,
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: crumbName(pageById('home')), item: `${base}/` },
        { '@type': 'ListItem', position: 2, name: crumbName(page), item: pageUrl },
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
