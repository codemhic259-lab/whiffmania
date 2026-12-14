/**
 * Fighting-game inputs in posts: {{236HS}} or {{4 + SP + D}} → small arrow and button icons.
 *
 * Directions use numpad notation (1–9; 5 is neutral and skipped). Buttons are Guilty Gear
 * -Strive- CLASSIC (P K S HS D), NEXUS (L M H SP) and Street Fighter 6 (LP MP HP LK MK HK)
 * names. The icons are our own drawing (an SVG arrow in a styled box), not publisher art.
 * Anything that does not parse is shown as plain text, so a typo never breaks a post.
 */

/** Numpad direction → degrees to turn the forward arrow (CSS classes input-dir-1 … -9). */
const DIRECTIONS = new Set(['1', '2', '3', '4', '6', '7', '8', '9']);

/** One thick forward arrow, drawn by us; CSS turns it for the other seven directions. */
const ARROW_SVG =
  '<svg viewBox="0 0 16 16" focusable="false"><path d="M2.5 8h10M8.5 3.5 13 8l-4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** Button name → CSS colour class. Longest names first so "HS" wins over "H". */
export const BUTTONS = {
  HS: 'hs',
  SP: 'sp',
  LP: 'p',
  MP: 'p',
  HP: 'p',
  LK: 'k',
  MK: 'k',
  HK: 'k',
  P: 'p',
  K: 'k',
  S: 's',
  D: 'd',
  L: 'n',
  M: 'n',
  H: 'n',
};

const BUTTON_RE = new RegExp(`^(${Object.keys(BUTTONS).join('|')})`);

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * Parse "632146HS" or "4 + SP + D" into tokens: { arrow } | { button } | { plus }.
 * Returns null when any part is not a direction or a known button.
 */
export function parseInput(notation) {
  const parts = String(notation)
    .trim()
    .split(/\s*\+\s*/);
  if (!parts.length || parts.some((p) => !p)) return null;
  const tokens = [];
  for (const [i, part] of parts.entries()) {
    if (i > 0) tokens.push({ plus: true });
    let rest = part.replace(/\s+/g, '');
    while (rest) {
      const d = rest.match(/^[1-9]/);
      if (d) {
        if (DIRECTIONS.has(d[0])) tokens.push({ arrow: d[0] });
        rest = rest.slice(1);
        continue;
      }
      const b = rest.match(BUTTON_RE);
      if (!b) return null;
      tokens.push({ button: b[1] });
      rest = rest.slice(b[1].length);
    }
  }
  return tokens.some((t) => !t.plus) ? tokens : null;
}

/** HTML for one input. Screen readers get the notation; the icons are hidden from them. */
export function renderInput(notation) {
  const raw = String(notation).trim();
  const tokens = parseInput(raw);
  if (!tokens) return esc(raw);
  const icons = tokens
    .map((t) => {
      if (t.plus) return '<span class="input-plus">+</span>';
      if (t.arrow) return `<span class="input-dir input-dir-${t.arrow}">${ARROW_SVG}</span>`;
      return `<span class="input-btn input-btn-${BUTTONS[t.button]}">${esc(t.button)}</span>`;
    })
    .join('');
  return `<span class="input"><span class="visually-hidden">${esc(raw)}</span><span class="input-icons" aria-hidden="true">${icons}</span></span>`;
}

/** The {{…}} marker used in post Markdown. */
export const INPUT_MARKER = /\{\{([^{}\n]+)\}\}/g;
