import { h, mount, avatar, emptyState } from '../lib/dom.js';
import { formatDate } from '../lib/format.js';

/**
 * Interview cards; the full Q&A opens in a native <dialog> (focus trapping, Esc to close
 * and inert background come from the platform).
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
      ),
      h(
        'dl',
        { class: 'qa' },
        iv.qa.flatMap((item) => [h('dt', {}, item.q), h('dd', {}, item.a)]),
      ),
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
        const btn = h('button', { type: 'button', class: 'btn' }, 'Read interview');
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
          h('blockquote', {}, h('p', {}, iv.quote)),
          btn,
        );
      }),
    ),
  );
}
