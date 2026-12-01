/**
 * Event guides: Markdown files in content/events/<slug>.md, one page each at
 * /events/<slug>/. They reuse the blog's parser and renderer (build/blog.js), so the same
 * safety rules apply: raw HTML is escaped, links must be https or site paths, and a
 * "## Frequently asked questions" section becomes FAQPage data.
 *
 * Front matter (all required unless noted):
 *   ---
 *   title: SNK World Championship 2026 Finals
 *   description: One or two sentences for search results.
 *   updatedAt: 2026-11-21T15:00:00Z
 *   game: fatal-fury-city-of-the-wolves
 *   showdowns:                 (ids in showdowns.json: dates, venue and countdown)
 *     - s-swc-2026-finals
 *   brackets:                  (optional: bracket ids, shown once results exist)
 *     - b-swc-2026
 *   sources:
 *     - SNK / TriplePoint: finals schedule | https://example.com
 *   ---
 */
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractFaq, parseFrontMatter, renderMarkdown, safeHref } from './blog.js';
import { linkCharacterMentions, linkPlayerMentions } from './player-links.js';

const EVENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'content', 'events');
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ID = /^[a-z0-9-]+$/;

const list = (v) => (Array.isArray(v) ? v : v ? [v] : []);

export function parseEvent(slug, text, gameIds = [], { players = [], characters = [] } = {}) {
  const where = `content/events/${slug}.md`;
  try {
    if (!SLUG.test(slug)) throw new Error('file name must be lowercase-words-with-dashes');
    const { meta, body } = parseFrontMatter(text);
    for (const key of ['title', 'description', 'updatedAt', 'game']) {
      if (!meta[key] || typeof meta[key] !== 'string') throw new Error(`missing "${key}"`);
    }
    if (Number.isNaN(new Date(meta.updatedAt).getTime())) throw new Error('bad updatedAt');
    if (gameIds.length && !gameIds.includes(meta.game)) {
      throw new Error(`unknown game "${meta.game}"`);
    }
    const showdowns = list(meta.showdowns);
    const brackets = list(meta.brackets);
    if (!showdowns.length) throw new Error('at least one showdown id is required');
    for (const id of [...showdowns, ...brackets]) {
      if (!ID.test(id)) throw new Error(`bad id "${id}"`);
    }
    const sources = list(meta.sources).map((s) => {
      const [name, url] = s.split('|').map((x) => x.trim());
      if (!name || !url?.startsWith('https://') || !safeHref(url)) {
        throw new Error(`source must be "Name | https://url", got "${s}"`);
      }
      return { name, url };
    });
    if (!sources.length) throw new Error('at least one source is required');
    const { html, headings } = renderMarkdown(
      linkCharacterMentions(linkPlayerMentions(body, players, { game: meta.game }), characters, {
        game: meta.game,
        players,
      }),
    );
    return {
      slug,
      title: meta.title,
      description: meta.description,
      updatedAt: meta.updatedAt,
      game: meta.game,
      showdowns,
      brackets,
      sources,
      html,
      headings,
      faq: extractFaq(body),
    };
  } catch (err) {
    throw new Error(`${where}: ${err.message}`, { cause: err });
  }
}

export function loadEvents(gameIds = [], dir = EVENTS_DIR, { players = [], characters = [] } = {}) {
  let files;
  try {
    files = readdirSync(dir).filter((f) => f.endsWith('.md') && !f.startsWith('_'));
  } catch {
    return [];
  }
  return files
    .map((f) =>
      parseEvent(f.replace(/\.md$/, ''), readFileSync(join(dir, f), 'utf8'), gameIds, {
        players,
        characters,
      }),
    )
    .sort((a, b) => a.slug.localeCompare(b.slug));
}
