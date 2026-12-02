import { describe, expect, it } from 'vitest';
import { PAGES, SOCIAL_PROFILES } from '../build/pages.js';
import { structuredData } from '../build/structured-data.js';
import { transformPage } from '../build/html.js';
import { loadBuildData } from '../build/data.js';

describe('official social profiles', () => {
  it('are https links to Whiffmania accounts', () => {
    expect(SOCIAL_PROFILES.length).toBeGreaterThan(0);
    for (const p of SOCIAL_PROFILES) {
      expect(p.url, p.name).toMatch(/^https:\/\//);
      expect(p.handle, p.name).toMatch(/whiffmania/i);
    }
  });

  it('appear as sameAs on the Organization', () => {
    const home = PAGES.find((p) => p.id === 'home');
    const graph = structuredData(home, loadBuildData(), 'https://s.test')['@graph'];
    const org = graph.find((n) => n['@type'] === 'Organization');
    expect(org.sameAs).toEqual(SOCIAL_PROFILES.map((p) => p.url));
  });

  it('are linked in the footer with rel="me"', () => {
    const about = PAGES.find((p) => p.id === 'about');
    const html = transformPage('<body><!-- include:footer --></body>', about, 'https://s.test');
    for (const p of SOCIAL_PROFILES) expect(html).toContain(`href="${p.url}" rel="me noopener"`);
  });
});
