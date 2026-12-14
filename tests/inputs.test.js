import { describe, expect, it } from 'vitest';
import { parseInput, renderInput } from '../build/inputs.js';
import { extractFaq, renderInline, renderMarkdown } from '../build/blog.js';

describe('input notation', () => {
  it('parses numpad motions and buttons, longest button name first', () => {
    expect(parseInput('632146HS')).toEqual([
      { arrow: '6' },
      { arrow: '3' },
      { arrow: '2' },
      { arrow: '1' },
      { arrow: '4' },
      { arrow: '6' },
      { button: 'HS' },
    ]);
    expect(parseInput('4 + SP + D')).toEqual([
      { arrow: '4' },
      { plus: true },
      { button: 'SP' },
      { plus: true },
      { button: 'D' },
    ]);
    expect(parseInput('236MP')).toEqual([
      { arrow: '2' },
      { arrow: '3' },
      { arrow: '6' },
      { button: 'MP' },
    ]);
  });

  it('skips neutral (5) and rejects anything it does not know', () => {
    expect(parseInput('5K')).toEqual([{ button: 'K' }]);
    expect(parseInput('236X')).toBeNull();
    expect(parseInput('hello')).toBeNull();
    expect(parseInput('+')).toBeNull();
    expect(parseInput('')).toBeNull();
  });

  it('renders icons with the notation kept for screen readers', () => {
    const html = renderInput('214P');
    expect(html).toContain('<span class="visually-hidden">214P</span>');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('class="input-btn input-btn-p">P<');
    expect(html.match(/class="input-dir input-dir-\d"/g)).toHaveLength(3);
    expect(html).toContain('input-dir-2');
    expect(html).toContain('<svg');
  });

  it('falls back to escaped plain text for unknown notation', () => {
    expect(renderInput('<b>X</b>')).toBe('&#60;b&#62;X&#60;/b&#62;');
  });

  it('works inside post text without breaking emphasis or links', () => {
    const html = renderInline('**Dead Spike** is {{236HS}}, see [list](/blog/)');
    expect(html).toContain('<strong>Dead Spike</strong>');
    expect(html).toContain('<span class="input">');
    expect(html).toContain('href="/blog/"');
    expect(html).not.toContain('{{');
  });

  it('shows the plain notation in FAQ answers', () => {
    const faq = extractFaq('## Frequently asked questions\n\n### How?\n\nPress {{236HS}}.');
    expect(faq[0].answer).toBe('Press 236HS.');
  });
});

describe('Markdown tables', () => {
  const md =
    "| Move | CLASSIC |\n| --- | :---: |\n| Hell's Fang | {{214P}} |\n| **Dead Spike** | {{236HS}} |";

  it('renders a labelled results table', () => {
    const { html } = renderMarkdown(md);
    expect(html).toContain('<table class="results-table is-labelled">');
    expect(html).toContain('<th scope="col">Move</th>');
    expect(html).toContain('<td data-label="CLASSIC"><span><span class="input">');
    expect(html).toContain('<strong>Dead Spike</strong>');
    expect(html).not.toContain('| ');
    expect(html.match(/<tr>/g)).toHaveLength(3);
  });

  it('leaves lines that only start with a pipe as a paragraph', () => {
    const { html } = renderMarkdown('| not a table\n| still not');
    expect(html).toMatch(/^<p>/);
  });
});
