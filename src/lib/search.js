/**
 * Site search over a small index built at build time (build/search-index.js), so it runs
 * entirely in the browser with no outside service.
 *
 * Index entry: { t: title, d: description, u: url, k: kind label, g?: game id,
 *   w?: extra words (aliases, team, game names), at?: ISO date }
 */

/** Lowercase, strip accents and punctuation: "Évo France!" → "evo france". */
export const normalize = (s) =>
  String(s ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

const words = (s) => normalize(s).split(' ').filter(Boolean);

/** Kinds people usually mean when the title matches exactly. */
const KIND_BOOST = { Player: 3, 'Event guide': 3, Game: 3 };

/**
 * Score one entry: every query word must start a word somewhere in the entry. Matches in
 * the title count most, then extra words, then the description. Returns 0 for no match.
 */
export function scoreEntry(entry, queryWords) {
  const title = words(entry.t);
  const extra = words(entry.w);
  const desc = words(entry.d);
  let score = 0;
  for (const q of queryWords) {
    const starts = (list) => list.some((w) => w.startsWith(q));
    if (starts(title)) score += title.includes(q) ? 4 : 3;
    else if (starts(extra)) score += 2;
    else if (starts(desc)) score += 1;
    else return 0;
  }
  if (normalize(entry.t) === queryWords.join(' ')) score += 5 + (KIND_BOOST[entry.k] ?? 0);
  return score;
}

/**
 * Best matches first; ties go to pages people usually mean (players, event guides, games),
 * then the newest item, then alphabetical.
 */
export function search(index, query, limit = 30) {
  const q = words(query);
  if (!q.length) return [];
  return index
    .map((entry) => ({ entry, score: scoreEntry(entry, q) }))
    .filter((r) => r.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (KIND_BOOST[b.entry.k] ?? 0) - (KIND_BOOST[a.entry.k] ?? 0) ||
        String(b.entry.at ?? '').localeCompare(String(a.entry.at ?? '')) ||
        a.entry.t.localeCompare(b.entry.t),
    )
    .slice(0, limit)
    .map((r) => r.entry);
}
