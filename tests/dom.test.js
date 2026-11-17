import { describe, expect, it } from 'vitest';
import { h, mount, avatar } from '../src/lib/dom.js';

describe('h()', () => {
  it('renders text children as text, never as HTML', () => {
    const payload = '<img src=x onerror="alert(1)">';
    const el = h('p', {}, payload);
    expect(el.textContent).toBe(payload);
    expect(el.querySelector('img')).toBeNull();
  });

  it('drops unsafe hrefs', () => {
    const el = h('a', { href: 'javascript:alert(1)' }, 'x');
    expect(el.hasAttribute('href')).toBe(false);
  });

  it('adds noopener noreferrer to external links', () => {
    const el = h('a', { href: 'https://example.com/' }, 'x');
    expect(el.getAttribute('rel')).toBe('noopener noreferrer');
    expect(el.getAttribute('target')).toBe('_blank');
  });

  it('keeps same-page anchors in the same tab', () => {
    const el = h('a', { href: '#news' }, 'x');
    expect(el.hasAttribute('target')).toBe(false);
  });

  it('refuses inline event-handler attributes', () => {
    expect(() => h('div', { onclick: 'alert(1)' })).toThrow();
    expect(() => h('div', { OnMouseOver: 'alert(1)' })).toThrow();
  });

  it('wires event listeners passed via `on`', () => {
    let clicked = false;
    const el = h('button', {
      on: {
        click: () => {
          clicked = true;
        },
      },
    });
    el.click();
    expect(clicked).toBe(true);
  });

  it('skips null/false children and props, flattens arrays', () => {
    const el = h('ul', { hidden: false, title: null }, [
      h('li', {}, 'a'),
      null,
      false,
      [h('li', {}, 'b')],
    ]);
    expect(el.children).toHaveLength(2);
    expect(el.hasAttribute('hidden')).toBe(false);
    expect(el.hasAttribute('title')).toBe(false);
  });

  it('joins class arrays and ignores falsy entries', () => {
    expect(h('div', { class: ['a', false, 'b'] }).className).toBe('a b');
  });
});

describe('mount()', () => {
  it('replaces existing children', () => {
    const root = h('div', {}, h('span', {}, 'old'));
    mount(root, h('b', {}, 'new'));
    expect(root.textContent).toBe('new');
  });
});

describe('avatar()', () => {
  it('derives initials and a stable hue', () => {
    const a = avatar('Arslan Ash');
    expect(a.textContent).toBe('AA');
    expect(avatar('Arslan Ash').dataset.hue).toBe(a.dataset.hue);
  });
});
