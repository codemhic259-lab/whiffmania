import { describe, expect, it } from 'vitest';
import { alternateLink, pageMarkdown } from '../scripts/make-markdown.mjs';
import { buildRobots, CONTENT_SIGNAL } from '../build/site-files.js';

const page = `<!doctype html><html><head><title>Atif &amp; friends | Whiffmania</title>
<meta name="description" content="Atif&#39;s results." /></head><body>
<header><nav><a href="/news/">News</a></nav></header>
<main id="main"><h1>Atif</h1><p>Won <strong>Thaiger Uppercut 2026</strong>.</p>
<svg aria-hidden="true"><path d="M0"/></svg><button>Share</button>
<img src="/a.webp" alt="Atif on stage" /><img src="/deco.svg" alt="" />
<table><thead><tr><th>Event</th><th>Place</th></tr></thead><tbody><tr><td>TGU 2026</td><td>1st</td></tr></tbody></table>
</main><footer>Footer links</footer></body></html>`;

describe('Markdown versions of pages', () => {
  const md = pageMarkdown(page, 'https://whiffmania.com/players/atif/');

  it('starts with the title, address and description', () => {
    expect(md).toMatch(/^---\ntitle: "Atif & friends \| Whiffmania"\n/);
    expect(md).toContain('url: https://whiffmania.com/players/atif/');
    expect(md).toContain(`description: "Atif's results."`);
  });

  it('keeps the main content and drops page furniture', () => {
    expect(md).toContain('# Atif');
    expect(md).toContain('Won **Thaiger Uppercut 2026**.');
    expect(md).toContain('![Atif on stage](/a.webp)');
    for (const gone of ['News', 'Footer links', 'Share', 'deco.svg', '<svg']) {
      expect(md).not.toContain(gone);
    }
  });

  it('turns tables into Markdown tables', () => {
    expect(md).toContain('| Event | Place |\n| --- | --- |\n| TGU 2026 | 1st |');
  });

  it('skips pages without a <main>', () => {
    expect(pageMarkdown('<html><body>x</body></html>', 'https://a.com/')).toBeNull();
  });

  it('advertises the Markdown version from the HTML', () => {
    expect(alternateLink('https://whiffmania.com/news/')).toBe(
      '<link rel="alternate" type="text/markdown" href="https://whiffmania.com/news/index.md" />',
    );
  });
});

describe('robots.txt content signals', () => {
  it('declares how the content may be used, for every crawler', () => {
    const robots = buildRobots('https://whiffmania.com');
    expect(robots).toMatch(
      /User-agent: \*\nContent-Signal: search=yes, ai-input=yes, ai-train=yes\n/,
    );
    expect(CONTENT_SIGNAL).toMatch(/^search=(yes|no), ai-input=(yes|no), ai-train=(yes|no)$/);
  });
});
