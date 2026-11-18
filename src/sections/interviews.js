import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDate } from '../lib/format.js';
import { gameData, gameTag } from './game-tag.js';
import { playerName } from './player-link.js';

/**
 * Interview cards. All quotes are rendered in the page (so they are readable by search
 * and answer engines); the native <dialog>, when present in `root`, offers a focused
 * reading view. Quotes are verbatim and every interview links to its source.
 * @param {{ limit?: number, root?: ParentNode }} [options]
 */
export function renderInterviews(
  container,
  interviews,
  { limit, root = document, games = [], players } = {},
) {
  const shown = interviews.slice(0, limit ?? Infinity);
  if (!shown.length) {
    mount(container, emptyState('No interviews published yet.'));
    return;
  }

  const dialog = root.querySelector('[data-interview-dialog]');
  const body = dialog?.querySelector('[data-dialog-body]');
  if (dialog && !dialog.dataset.wired) {
    dialog.dataset.wired = 'true';
    dialog.querySelector('[data-dialog-close]')?.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (e) => {
      if (e.target === dialog) dialog.close();
    });
  }

  const quoteList = (iv) =>
    h(
      'div',
      { class: 'quote-list' },
      iv.quotes.map((q) =>
        h(
          'figure',
          { class: 'quote' },
          h('blockquote', {}, h('p', {}, `“${q.text}”`)),
          h(
            'figcaption',
            {},
            h('span', { class: 'quote-who' }, iv.player),
            q.context && h('span', { class: 'muted' }, ` — ${q.context}`),
          ),
        ),
      ),
    );

  const open = (iv, trigger) => {
    mount(
      body,
      h('p', { class: 'eyebrow' }, `${iv.player} · ${iv.role}`),
      h('h2', { id: 'dialog-title', class: 'modal-title' }, iv.headline),
      h(
        'p',
        { class: 'muted small' },
        h('time', { datetime: iv.publishedAt }, formatDate(iv.publishedAt)),
        ` · ${iv.source.name}`,
      ),
      h('p', { class: 'modal-summary' }, iv.summary),
      quoteList(iv),
      h('a', { href: iv.source.url, class: 'btn' }, `Read the full story on ${iv.source.name} ↗`),
    );
    dialog.showModal();
    dialog.addEventListener('close', () => trigger.focus(), { once: true });
  };

  mount(
    container,
    h(
      'div',
      { class: 'interview-grid' },
      shown.map((iv) => {
        const btn =
          dialog &&
          h(
            'button',
            { type: 'button', class: 'btn btn-ghost', on: { click: () => open(iv, btn) } },
            'Focus view',
          );
        return h(
          'article',
          { class: ['card', 'interview-card'], id: iv.id, dataset: gameData(iv) },
          gameTag(iv, games),
          h(
            'div',
            { class: 'interview-who' },
            avatar(iv.player, 'lg'),
            h(
              'span',
              { class: 'player-info' },
              h('strong', {}, playerName(iv.player, players)),
              h('span', { class: 'muted small' }, iv.role),
            ),
          ),
          h('h3', { class: 'interview-headline' }, iv.headline),
          h('p', { class: 'muted' }, iv.summary),
          quoteList(iv),
          h(
            'div',
            { class: 'interview-foot' },
            h(
              'a',
              { href: iv.source.url, class: 'text-link' },
              `${iv.source.name}, ${formatDate(iv.publishedAt)} ↗`,
            ),
            btn,
          ),
        );
      }),
    ),
  );
}
