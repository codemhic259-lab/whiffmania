import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDate } from '../lib/format.js';

/**
 * Interview cards. The full set of quotes opens in a native <dialog>, which gives focus
 * trapping, Esc-to-close and an inert background for free. Quotes are verbatim and each
 * interview links to its original source.
 */
export function renderInterviews(container, interviews, dialog) {
  const body = dialog.querySelector('[data-dialog-body]');
  dialog.querySelector('[data-dialog-close]').addEventListener('click', () => dialog.close());
  // Close when clicking the backdrop (the dialog element itself, outside .modal-inner).
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog) dialog.close();
  });

  if (!interviews.length) {
    mount(container, emptyState('No interviews published yet.'));
    return;
  }

  const open = (iv, trigger) => {
    mount(
      body,
      h('p', { class: 'eyebrow' }, `${iv.player} · ${iv.role}`),
      h('h3', { id: 'dialog-title', class: 'modal-title' }, iv.headline),
      h(
        'p',
        { class: 'muted small' },
        h('time', { datetime: iv.publishedAt }, formatDate(iv.publishedAt)),
        ` · ${iv.source.name}`,
      ),
      h('p', { class: 'modal-summary' }, iv.summary),
      h(
        'div',
        { class: 'quote-list' },
        iv.quotes.map((q) =>
          h(
            'figure',
            { class: 'quote' },
            h('blockquote', {}, h('p', {}, `“${q.text}”`)),
            q.context && h('figcaption', { class: 'muted small' }, q.context),
          ),
        ),
      ),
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
      interviews.map((iv) => {
        const btn = h('button', { type: 'button', class: 'btn' }, 'Read quotes');
        btn.addEventListener('click', () => open(iv, btn));
        return h(
          'article',
          { class: ['card', 'interview-card'] },
          h(
            'div',
            { class: 'interview-who' },
            avatar(iv.player, 'lg'),
            h(
              'span',
              { class: 'player-info' },
              h('strong', {}, iv.player),
              h('span', { class: 'muted small' }, iv.role),
            ),
          ),
          h('h3', { class: 'interview-headline' }, iv.headline),
          h('blockquote', {}, h('p', {}, `“${iv.quotes[0]?.text ?? ''}”`)),
          h('p', { class: 'muted small' }, `Source: ${iv.source.name}`),
          btn,
        );
      }),
    ),
  );
}
