#!/usr/bin/env node
/**
 * Lists blog posts that have probably gone out of date, so they can be refreshed (Google
 * favours pages that stay current, and a stale "coming soon" costs clicks).
 *
 *   node scripts/stale-posts.mjs [--out "<file>"] [--days 30] [--git]
 *
 * A post is flagged when:
 *   - its newest "as of <date>" is more than --days old (default 30), or
 *   - a forward-looking word ("will", "due", "closes", "until"…) comes just before a date
 *     that has passed.
 *
 * Weekly power-rankings posts are snapshots and are skipped. --git reads the posts from
 * origin/main (after a fetch), so the working tree is never touched; without it, reads
 * content/blog. Writes the list to --out (default: "Whiffmania stale posts.txt" on the
 * Desktop) and prints it. Changes nothing.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseFrontMatter } from '../build/blog.js';

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
];
const M = MONTHS.join('|');
const DATE = new RegExp(`\\b(?:(\\d{1,2}) (${M}) (\\d{4})|(${M}) (\\d{1,2}),? (\\d{4}))\\b`, 'gi');
const AS_OF = new RegExp(
  `\\bas of (?:(\\d{1,2}) (${M}) (\\d{4})|(${M}) (\\d{1,2}),? (\\d{4}))`,
  'gi',
);
// A forward-looking word shortly before the date: "closes on 15 December", "will be
// unveiled at The Game Awards on 10 December", "due 3 March".
const AHEAD =
  /\b(will|won't|due|upcoming|coming|scheduled|expected|set to|closes|opens|starts|begins|ends|until|deadline|arrives|launches)\b[^.;:]{0,45}$/i;
const DAY = 86_400_000;

const toDate = (m) => {
  const [day, month, year] = m[1] ? [m[1], m[2], m[3]] : [m[5], m[4], m[6]];
  const d = new Date(Date.UTC(+year, MONTHS.indexOf(month.toLowerCase()), +day));
  return Number.isNaN(d.getTime()) ? null : d;
};
const label = (d) =>
  d.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });

/** Sentences of the post's text, front matter description included, Markdown links flattened. */
function sentences(text) {
  return text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`#>]/g, '')
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * @param {{slug: string, title: string, description?: string, publishedAt?: string, updatedAt?: string, body: string}[]} posts
 * @returns {{slug: string, title: string, reasons: string[]}[]}
 */
export function findStale(posts, now = new Date(), { days = 30 } = {}) {
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const out = [];
  for (const post of posts) {
    if (/-power-rankings-/.test(post.slug)) continue;
    const text = `${post.description || ''}\n${post.body}`;
    const reasons = [];

    const asOf = [...text.matchAll(AS_OF)].map(toDate).filter(Boolean);
    // A post written or updated recently is current even if it quotes an older "as of"
    // figure (e.g. "7.5 million as of 30 September" in a December sales post).
    const touched = Date.parse(post.updatedAt || post.publishedAt || '');
    const fresh = Number.isFinite(touched) && today - touched <= days * DAY;
    if (asOf.length && !fresh) {
      const newest = new Date(Math.max(...asOf.map(Number)));
      const age = Math.floor((today - newest) / DAY);
      if (age > days) reasons.push(`newest "as of" is ${label(newest)}, ${age} days ago`);
    }

    const seen = new Set();
    for (const s of sentences(text)) {
      for (const m of s.matchAll(DATE)) {
        const d = toDate(m);
        if (!d || d.getTime() >= today || seen.has(s)) continue;
        if (!AHEAD.test(s.slice(0, m.index))) continue;
        seen.add(s);
        const short = s.length > 160 ? `${s.slice(0, 157)}…` : s;
        reasons.push(`looks ahead to ${label(d)}, which has passed: "${short}"`);
      }
    }
    if (reasons.length) out.push({ slug: post.slug, title: post.title, reasons });
  }
  return out;
}

export function report(stale, now = new Date()) {
  const head = `Whiffmania posts to refresh, checked ${label(now)}\n`;
  if (!stale.length) return `${head}\nNothing looks out of date.\n`;
  const items = stale.map(
    (p) =>
      `${p.title}\n  content/blog/${p.slug}.md\n${p.reasons.map((r) => `  - ${r}`).join('\n')}`,
  );
  return `${head}${stale.length} post(s). Ask Claude to refresh them.\n\n${items.join('\n\n')}\n`;
}

function readPosts({ git }) {
  const blog = fileURLToPath(new URL('../content/blog/', import.meta.url));
  const root = fileURLToPath(new URL('..', import.meta.url));
  let files;
  let read;
  if (git) {
    execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: root });
    files = execFileSync('git', ['ls-tree', '--name-only', 'origin/main', 'content/blog/'], {
      cwd: root,
      encoding: 'utf8',
    })
      .split('\n')
      .map((f) => f.replace('content/blog/', ''));
    read = (f) =>
      execFileSync('git', ['show', `origin/main:content/blog/${f}`], {
        cwd: root,
        encoding: 'utf8',
      });
  } else {
    files = readdirSync(blog);
    read = (f) => readFileSync(join(blog, f), 'utf8');
  }
  return files
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .map((f) => {
      const { meta, body } = parseFrontMatter(read(f));
      return {
        slug: f.slice(0, -3),
        title: meta.title,
        description: meta.description,
        publishedAt: meta.publishedAt,
        updatedAt: meta.updatedAt,
        body,
      };
    });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const args = process.argv.slice(2);
  const opt = (name, fallback) => {
    const i = args.indexOf(name);
    return i >= 0 ? args[i + 1] : fallback;
  };
  const out = opt('--out', join(homedir(), 'Desktop', 'Whiffmania stale posts.txt'));
  const days = Number(opt('--days', 30));
  const text = report(findStale(readPosts({ git: args.includes('--git') }), new Date(), { days }));
  writeFileSync(out, text);
  console.log(text);
  console.log(`Written to ${out}`);
}
