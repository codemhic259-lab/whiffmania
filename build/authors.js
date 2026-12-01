/**
 * Authors: who writes Whiffmania's posts. src/data/authors.json lists each author (slug,
 * name, type "Person" or "Organization", role, bio, optional sameAs links). Every post's
 * `author` must match one by name, so bylines always link to a real author page
 * (/authors/<slug>/) and structured data names the right Person or Organization.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { escapeHtml as esc } from './blog.js';

const FILE = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data', 'authors.json');

export const loadAuthors = (file = FILE) => JSON.parse(readFileSync(file, 'utf8'));

export const authorPath = (a) => `/authors/${a.slug}/`;

/** The author record for a post's `author` name, or null. */
export const authorFor = (authors, name) => authors.find((a) => a.name === name) ?? null;

/** Byline name: a link to the author page when the author is known. */
export const authorLink = (authors, name) => {
  const a = authorFor(authors, name);
  return a
    ? `<a class="text-link" href="${esc(authorPath(a))}" rel="author">${esc(a.name)}</a>`
    : esc(name);
};

/** schema.org author node for a post. */
export const authorNode = (authors, name, base) => {
  const a = authorFor(authors, name);
  if (!a) return { '@type': 'Organization', name, url: `${base}/about/` };
  return {
    '@type': a.type === 'Person' ? 'Person' : 'Organization',
    name: a.name,
    url: `${base}${authorPath(a)}`,
    ...(a.sameAs?.length ? { sameAs: a.sameAs } : {}),
  };
};
