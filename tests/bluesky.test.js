import { describe, expect, it } from 'vitest';
import {
  blogItems,
  pageDescription,
  postText,
  shouldPost,
  thumbUrl,
} from '../scripts/post-bluesky.mjs';

const FEED = `<rss><channel>
<item><title>Tekken 8&apos;s Reina joins Fatal Fury</title><link>https://site.example/blog/reina-ff/</link>
<pubDate>Thu, 26 Nov 2026 07:00:00 GMT</pubDate><category>Blog</category>
<description>Reina &amp; more.</description></item>
<item><title>A news story</title><link>https://other.example/story</link>
<pubDate>Thu, 26 Nov 2026 07:00:00 GMT</pubDate><category>Esports</category><description>x</description></item>
</channel></rss>`;

describe('Bluesky poster', () => {
  it('reads only blog posts from the feed', () => {
    const items = blogItems(FEED);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      link: 'https://site.example/blog/reina-ff/',
      description: 'Reina & more.',
    });
    expect(items[0].date.toISOString()).toBe('2026-11-26T07:00:00.000Z');
  });

  it('tags every game a title names, with byte-accurate facets', () => {
    const { text, facets } = postText({ title: 'Tekken 8’s Reina joins Fatal Fury' });
    expect(text).toBe('Tekken 8’s Reina joins Fatal Fury\n\n#FatalFury #Tekken8 #FGC');
    const bytes = new TextEncoder().encode(text);
    const tags = facets.map((f) =>
      new TextDecoder().decode(bytes.slice(f.index.byteStart, f.index.byteEnd)),
    );
    expect(tags).toEqual(['#FatalFury', '#Tekken8', '#FGC']);
  });

  it('leads with the summary, and tags GGST titles', () => {
    const { text } = postText({
      title: 'GGST Sol move list: specials',
      summary: "Sol Badguy's official move list: Gun Flame and Volcanic Viper.",
    });
    expect(text).toBe(
      "Sol Badguy's official move list: Gun Flame and Volcanic Viper.\n\n#GGST #FGC",
    );
  });

  it('falls back to the title when there is no summary or it is too long', () => {
    expect(postText({ title: 'Tekken 8 news', summary: '' }).text).toMatch(/^Tekken 8 news\n/);
    expect(postText({ title: 'Tekken 8 news', summary: 'x'.repeat(300) }).text).toMatch(
      /^Tekken 8 news\n/,
    );
  });

  it('reads the full meta description from a page', () => {
    const html = '<head><meta name="description" content="Ragna&#39;s list &amp; more." /></head>';
    expect(pageDescription(html)).toBe("Ragna's list & more.");
    expect(pageDescription('<head></head>')).toBe('');
  });

  it('skips player spotlights', () => {
    expect(shouldPost({ title: 'NAGE spotlight: Guilty Gear Strive record' })).toBe(false);
    expect(shouldPost({ title: 'GGST patch notes 2.04' })).toBe(true);
  });

  it('points the card at the post thumbnail', () => {
    expect(thumbUrl('https://site.example/blog/reina-ff/')).toBe(
      'https://site.example/og/post-reina-ff.jpg',
    );
  });
});
