import { h, mount } from '../lib/dom.js';

/**
 * Frequently asked questions as native <details> disclosures. The same items feed the
 * FAQPage structured data, so the visible answers and the markup always match.
 * @param {Array<{ id: string, question: string, answer: string, source?: { name: string, url: string } }>} items
 */
export function renderFaq(container, items) {
  if (!items.length) {
    mount(container);
    return;
  }
  mount(
    container,
    h(
      'div',
      { class: 'faq-list' },
      items.map((item, i) =>
        h(
          'details',
          { class: 'faq-item', id: item.id, open: i === 0 },
          h('summary', {}, h('h3', { class: 'faq-q' }, item.question)),
          h(
            'div',
            { class: 'faq-a' },
            h('p', {}, item.answer),
            item.source &&
              h(
                'p',
                { class: 'source-line' },
                'Source: ',
                h('a', { href: item.source.url, class: 'text-link' }, item.source.name),
              ),
          ),
        ),
      ),
    ),
  );
}
