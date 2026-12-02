import { describe, expect, it, vi } from 'vitest';
import { registerWebMcpTools, SEARCH_TOOL } from '../src/lib/webmcp.js';

const INDEX = [
  {
    t: 'Arslan Ash',
    d: 'Tekken 8 player profile',
    u: '/players/arslan-ash/',
    k: 'Player',
    g: 'tekken-8',
  },
  {
    t: 'Tekken 8 tier list',
    d: 'From tournament results',
    u: '/tier-list/tekken-8/',
    k: 'Tier list',
    g: 'tekken-8',
  },
  {
    t: 'Capcom Cup 13',
    d: 'Event guide',
    u: '/events/capcom-cup-13/',
    k: 'Event guide',
    g: 'street-fighter-6',
  },
];
const fetchFn = vi.fn(async () => ({ ok: true, json: async () => INDEX }));

describe('WebMCP tools', () => {
  it('does nothing in browsers without WebMCP', () => {
    expect(registerWebMcpTools({ nav: {}, fetchFn })).toBe(false);
    expect(registerWebMcpTools({ nav: undefined, fetchFn })).toBe(false);
  });

  it('registers a read-only search tool with a schema', () => {
    const registerTool = vi.fn();
    expect(registerWebMcpTools({ nav: { modelContext: { registerTool } }, fetchFn })).toBe(true);
    const tool = registerTool.mock.calls[0][0];
    expect(tool.name).toBe(SEARCH_TOOL);
    expect(tool.description).toMatch(/Tekken 8/);
    expect(tool.inputSchema.required).toEqual(['query']);
    expect(tool.annotations.readOnlyHint).toBe(true);
    expect(typeof tool.execute).toBe('function');
  });

  it('answers with matching pages as absolute URLs', async () => {
    const registerTool = vi.fn();
    registerWebMcpTools({
      nav: { modelContext: { registerTool } },
      fetchFn,
      origin: 'https://whiffmania.com',
    });
    const { execute } = registerTool.mock.calls[0][0];
    const out = await execute({ query: 'arslan', limit: 5 });
    const results = JSON.parse(out.content[0].text);
    expect(results[0]).toMatchObject({
      title: 'Arslan Ash',
      type: 'Player',
      url: 'https://whiffmania.com/players/arslan-ash/',
    });
    const none = await execute({ query: 'zzzz' });
    expect(none.content[0].text).toMatch(/No Whiffmania pages match/);
  });

  it('survives a browser whose registerTool throws', () => {
    const registerTool = () => {
      throw new Error('already registered');
    };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(registerWebMcpTools({ nav: { modelContext: { registerTool } }, fetchFn })).toBe(false);
    warn.mockRestore();
  });
});
