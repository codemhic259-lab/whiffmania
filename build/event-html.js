/**
 * HTML fragments for event guides (/events/<slug>/), filled into events/_event/index.html
 * at build time. Dates, venue and city come from the event's showdowns in showdowns.json,
 * so the guide and the events calendar can never disagree. Every value is escaped.
 */
import { escapeHtml as esc } from './blog.js';
import { postListHtml, postsLinkingTo } from './blog-html.js';
import { formatDate } from '../src/lib/format.js';

const toTime = (v) => new Date(v).getTime();

/** First start, last end and the main venue across an event's showdowns. */
export function eventSchedule(event, showdowns = []) {
  const items = event.showdowns
    .map((id) => showdowns.find((s) => s.id === id))
    .filter(Boolean)
    .sort((a, b) => toTime(a.startsAt) - toTime(b.startsAt));
  if (!items.length) return null;
  // Registration and ticket deadlines show in the schedule but are not event days.
  const days = items.filter((s) => s.tier !== 'Deadline');
  const span = days.length ? days : items;
  const first = span[0];
  const last = span.reduce((a, s) =>
    toTime(s.endsAt ?? s.startsAt) > toTime(a.endsAt ?? a.startsAt) ? s : a,
  );
  const main = items.find((s) => s.venue) ?? first;
  return {
    startsAt: first.startsAt,
    endsAt: last.endsAt ?? last.startsAt,
    timeZone: main.timeZone,
    venue: main.venue ?? null,
    city: main.city ?? null,
    country: main.country ?? null,
    // Kept so structured data can name the organiser (see eventOrganizer).
    tier: main.tier,
    game: main.game,
    items,
  };
}

const gameOf = (games, id) => games.find((g) => g.id === id);

/** Game tag plus "27 Nov – 29 Nov 2026 · DreamHack Stockholm, Stockholm, Sweden". */
export function eventMetaHtml(event, showdowns, games) {
  const s = eventSchedule(event, showdowns);
  const g = gameOf(games, event.game);
  const tag = g
    ? `<a class="game-tag" href="/games/${esc(g.id)}/" title="${esc(g.name)}" data-game-tag="${esc(g.id)}">${esc(g.short)}</a>`
    : '';
  const dates = s
    ? [
        formatDate(s.startsAt, s.timeZone),
        s.endsAt !== s.startsAt && formatDate(s.endsAt, s.timeZone),
      ]
        .filter(Boolean)
        .join(' – ')
    : '';
  const place = s ? [s.venue, s.city, s.country].filter(Boolean).join(', ') : '';
  const facts = [
    dates && `<time datetime="${esc(s.startsAt)}">${esc(dates)}</time>`,
    place && `<span>${esc(place)}</span>`,
    `<span>Updated <time datetime="${esc(event.updatedAt)}">${esc(formatDate(event.updatedAt, 'UTC'))}</time></span>`,
  ].filter(Boolean);
  return `<div class="post-meta event-meta">${tag}<p class="muted">${facts.join(' · ')}</p></div>`;
}

export function eventBodyHtml(event) {
  return `<div class="prose post-body">${event.html}</div>`;
}

export function eventSourcesHtml(event) {
  return `<ul class="post-sources">${event.sources
    .map(
      (s) => `<li><a class="text-link" href="${esc(s.url)}" rel="noopener">${esc(s.name)}</a></li>`,
    )
    .join('')}</ul>`;
}

/** Blog posts about the same game, newest first. */
/** Posts about this event first (they link to its guide), then other posts for the game. */
export function eventPostsHtml(event, posts, games, limit = 3) {
  const about = postsLinkingTo(posts, `/events/${event.slug}/`);
  const sameGame = posts.filter((p) => p.game === event.game && !about.includes(p));
  return postListHtml([...about, ...sameGame].slice(0, limit), games);
}

/** "Event guides" section on /events/: one card per guide, soonest first. */
export function eventGuidesHtml(events, showdowns, games) {
  if (!events.length) return '';
  const rows = events
    .map((e) => ({ e, s: eventSchedule(e, showdowns) }))
    .sort((a, b) => toTime(a.s?.startsAt ?? 0) - toTime(b.s?.startsAt ?? 0))
    .map(({ e, s }) => {
      const g = gameOf(games, e.game);
      const dates = s
        ? [
            formatDate(s.startsAt, s.timeZone),
            s.endsAt !== s.startsAt && formatDate(s.endsAt, s.timeZone),
          ]
            .filter(Boolean)
            .join(' – ')
        : '';
      return `<li class="card guide-card" data-game="${esc(e.game)}"><a class="guide-link" href="/events/${esc(e.slug)}/"><span class="guide-game">${esc(g?.short ?? '')}</span><span class="guide-title">${esc(e.title)}</span><span class="muted small">${esc(dates)}${s?.city ? ` · ${esc(s.city)}` : ''}</span></a></li>`;
    })
    .join('');
  return `<section class="section" aria-labelledby="guides-title"><div class="container"><header class="section-head"><h2 id="guides-title">Event guides</h2></header><ul class="guide-list">${rows}</ul></div></section>`;
}
