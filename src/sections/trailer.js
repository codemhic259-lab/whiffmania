/**
 * The game's latest official trailer, embedded from the publisher's own YouTube channel.
 *
 * Nothing loads from YouTube until the visitor presses play (no cookies, no tracking, no
 * third-party requests on page load). The poster is our own generated cover in the game's
 * colour, so no publisher artwork is copied. A plain "Watch on YouTube" link always works,
 * including without JavaScript. The player uses youtube-nocookie.com, which is the only
 * frame source the Content Security Policy allows.
 */
import { h, mount } from '../lib/dom.js';
import { storyCover } from './covers.js';

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;

export const embedUrl = (id) =>
  `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`;
export const watchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;

export function renderTrailer(container, game) {
  const t = game?.trailer;
  if (!t || !YOUTUBE_ID.test(t.youtubeId ?? '')) {
    mount(container);
    return;
  }
  const frame = h('div', { class: 'trailer-frame' });
  const play = h(
    'button',
    {
      type: 'button',
      class: 'trailer-play',
      'aria-label': `Play trailer: ${t.title}`,
      on: {
        click: () => {
          const iframe = h('iframe', {
            src: embedUrl(t.youtubeId),
            title: t.title,
            allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen',
            allowfullscreen: '',
            referrerpolicy: 'strict-origin-when-cross-origin',
          });
          mount(frame, iframe);
          iframe.focus();
        },
      },
    },
    storyCover({ id: `trailer-${game.id}`, category: 'content', game: game.id }, [game], {
      featured: true,
    }),
    h('span', { class: 'trailer-play-icon', 'aria-hidden': 'true' }),
  );
  mount(frame, play);

  mount(
    container,
    h(
      'figure',
      { class: 'trailer' },
      frame,
      h(
        'figcaption',
        { class: 'trailer-caption' },
        h('strong', {}, t.title),
        h('span', { class: 'muted small' }, ` · ${t.channel} on YouTube · `),
        h('a', { class: 'text-link small', href: watchUrl(t.youtubeId) }, 'Watch on YouTube'),
        h(
          'span',
          { class: 'muted small trailer-note' },
          'Pressing play loads the video from YouTube (privacy-enhanced mode).',
        ),
      ),
    ),
  );
}
