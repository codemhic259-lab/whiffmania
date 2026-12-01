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
 * @param {string} md  Markdown body
 * @param {Array<{ name: string, aliases?: string[], slug: string, games?: string[] }>} players
 * @param {{ game?: string }} [opts]  only link players of this game
 */
export function linkPlayerMentions(md, players = [], { game } = {}) {
  const candidates = players.filter((p) => !game || !p.games || p.games.includes(game));
  const bySpelling = new Map();
  for (const p of candidates) {
    for (const n of [p.name, ...(p.aliases ?? [])]) {
      if (n && linkableName(n) && !bySpelling.has(n)) bySpelling.set(n, p);
    }
  }
  if (!bySpelling.size) return md;

  const text = String(md);
  // Players the author already linked by hand.
  const linked = new Set(
    candidates.filter((p) => text.includes(`(/players/${p.slug}/)`)).map((p) => p.slug),
  );
  const names = [...bySpelling.keys()].sort((a, b) => b.length - a.length).map(escapeRe);
  const re = new RegExp(`(^|[^\\p{L}\\p{N}])(${names.join('|')})(?=$|[^\\p{L}\\p{N}])`, 'gu');

  return text
    .split('\n')
    .map((line) => {
      if (/^\s*#/.test(line)) return line; // headings stay plain
      return segments(line)
        .map((seg) => {
          if (seg.keep) return seg.keep;
          return seg.text.replace(re, (whole, before, name) => {
            const p = bySpelling.get(name);
            if (linked.has(p.slug)) return whole;
            linked.add(p.slug);
            return `${before}[${name}](/players/${p.slug}/)`;
          });
        })
        .join('');
    })
    .join('\n');
}
