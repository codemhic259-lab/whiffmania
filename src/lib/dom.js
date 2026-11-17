import { safeUrl, isExternal } from './safe-url.js';

const URL_ATTRS = new Set(['href', 'src', 'action', 'formaction', 'xlink:href']);

/**
 * Minimal, XSS-safe element factory.
 * - Text children are always inserted as text nodes (never parsed as HTML).
 * - URL attributes are validated through safeUrl().
 * - Inline event-handler attributes (on*) are rejected; pass functions via `on`.
 *
 * @param {string} tag
 * @param {Record<string, any>} [props]
 * @param {...(Node|string|number|null|undefined|false|Array)} children
 * @returns {HTMLElement}
 */
export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);

  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;

    if (key === 'class') {
      el.className = Array.isArray(value) ? value.filter(Boolean).join(' ') : value;
    } else if (key === 'dataset') {
      Object.assign(el.dataset, value);
    } else if (key === 'on') {
      for (const [event, handler] of Object.entries(value)) {
        if (typeof handler === 'function') el.addEventListener(event, handler);
      }
    } else if (key === 'text') {
      el.textContent = String(value);
    } else if (/^on/i.test(key)) {
      throw new Error(`Inline event attribute "${key}" is not allowed`);
    } else if (URL_ATTRS.has(key)) {
      const url = safeUrl(value);
      if (!url) continue;
      el.setAttribute(key, url);
      if (key === 'href' && isExternal(url)) {
        el.setAttribute('target', '_blank');
        el.setAttribute('rel', 'noopener noreferrer');
      }
    } else if (value === true) {
      el.setAttribute(key, '');
    } else {
      el.setAttribute(key, String(value));
    }
  }

  append(el, children);
  return el;
}

function append(parent, children) {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    if (Array.isArray(child)) append(parent, child);
    else if (child instanceof Node) parent.append(child);
    else parent.append(document.createTextNode(String(child)));
  }
}

/** Replace all children of `container` with the given nodes. */
export function mount(container, ...nodes) {
  container.replaceChildren(...nodes.flat().filter(Boolean));
}

/** Small querySelector helper that throws early on missing markup. */
export function $(selector, root = document) {
  const el = root.querySelector(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

/** Empty-state block. */
export function emptyState(message) {
  return h('p', { class: 'empty-state', role: 'status' }, message);
}

/** Initials avatar coloured deterministically from the name. */
export function avatar(name, size = 'md') {
  const initials = String(name)
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return h(
    'span',
    { class: `avatar avatar-${size}`, dataset: { hue: String(hash % 6) }, 'aria-hidden': 'true' },
    initials,
  );
}
