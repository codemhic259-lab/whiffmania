/**
 * Links the first mention of each known player in a Markdown body (blog posts and event
 * guides) to their profile page, before the Markdown is rendered.
 *
 * Kept deliberately cautious so it never links the wrong thing:
 *   - only players with a profile page who play the article's game
 *   - names must match exactly (case-sensitive), as whole words, and be 4+ characters,
 *     or exactly 3 capitals/digits (GO1, ZJZ, CBM), which can't be an ordinary word
 *   - headings, existing links and inline code are never touched
 *   - a player already linked anywhere in the text is not linked again
 */
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Long enough to be unambiguous: 4+ characters, or 3 capitals/digits with a letter. */
export const linkableName = (n) => n.length >= 4 || (/^[A-Z0-9]{3}$/.test(n) && /[A-Z]/.test(n));

const LINK = /\[[^\]]*\]\([^)\s]+\)/g;
const CODE = /`[^`]*`/g;

/** Split a line into [text, protected, text, …] so links and code stay untouched. */
function segments(line) {
  const out = [];
  const re = new RegExp(`${LINK.source}|${CODE.source}`, 'g');
  let last = 0;
  for (const m of line.matchAll(re)) {
    out.push({ text: line.slice(last, m.index) }, { keep: m[0] });
    last = m.index + m[0].length;
  }
  out.push({ text: line.slice(last) });
  return out;
}

/**
 * Link the first mention of each entity. `entities` are { spellings, href }; `notBefore`
 * is a pattern that must not follow a match (so "King of Iron Fist" stays plain).
 */
function linkMentions(md, entities, { notBefore } = {}) {
  const bySpelling = new Map();
  for (const e of entities) {
    for (const n of e.spellings) if (n && !bySpelling.has(n)) bySpelling.set(n, e);
  }
  if (!bySpelling.size) return md;

  const text = String(md);
  // Pages the author already linked by hand.
  const linked = new Set(entities.filter((e) => text.includes(`(${e.href})`)).map((e) => e.href));
  const names = [...bySpelling.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
  const after = `(?=$|[^\\p{L}\\p{N}])${notBefore ? `(?!${notBefore.source})` : ''}`;
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${names.join('|')})${after}`, 'gu');

  return text
    .split('\n')
    .map((line) => {
      if (/^\s*#/.test(line)) return line; // headings stay plain
      return segments(line)
        .map((seg) => {
          if (seg.keep) return seg.keep;
          return seg.text.replace(re, (whole, before, name) => {
            const e = bySpelling.get(name);
            if (linked.has(e.href)) return whole;
            linked.add(e.href);
            return `${before}[${name}](${e.href})`;
          });
        })
        .join('');
    })
    .join('\n');
}

/**
 * @param {string} md  Markdown body
 * @param {Array<{ name: string, aliases?: string[], slug: string, games?: string[] }>} players
 * @param {{ game?: string }} [opts]  only link players of this game
 */
export function linkPlayerMentions(md, players = [], { game } = {}) {
  const entities = players
    .filter((p) => !game || !p.games || p.games.includes(game))
    .map((p) => ({
      href: `/players/${p.slug}/`,
      spellings: [p.name, ...(p.aliases ?? [])].filter((n) => n && linkableName(n)),
    }));
  return linkMentions(md, entities);
}

/**
 * Link the first mention of each character that has a page, in an article for that
 * character's game. Same safeguards as players (exact case, whole words, never headings,
 * links or code), plus: names of 3+ characters only (no "Ky", "Ed"), a name a player also
 * uses is left to the player link, and "<Name> of …" stays plain ("King of Iron Fist").
 * @param {Array<{ name: string, gameId: string, path: string }>} characters
 * @param {{ game?: string, players?: Array<{ name: string, aliases?: string[] }> }} [opts]
 */
export function linkCharacterMentions(md, characters = [], { game, players = [] } = {}) {
  const taken = new Set(
    players.flatMap((p) => [p.name, ...(p.aliases ?? [])]).map((n) => String(n).toLowerCase()),
  );
  const entities = characters
    .filter((c) => c.gameId === game && c.name.length >= 3 && !taken.has(c.name.toLowerCase()))
    .map((c) => ({ href: c.path, spellings: [c.name] }));
  return linkMentions(md, entities, { notBefore: /\s+of\s/ });
}
