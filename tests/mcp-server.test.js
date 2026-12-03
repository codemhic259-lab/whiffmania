import { afterEach, describe, expect, it, vi } from 'vitest';
import worker, { handleRpc, TOOLS } from '../cloudflare-mcp/worker.js';
import { SERVER_CARD } from '../cloudflare-mcp/server-card.js';

const POWER = {
  about: 'x',
  games: [
    {
      game: { id: 'tekken-8', name: 'Tekken 8', short: 'T8' },
      rows: Array.from({ length: 12 }, (_, i) => ({ rank: i + 1, player: `P${i + 1}` })),
    },
  ],
};
const INDEX = [
  { t: 'Arslan Ash', u: '/players/arslan-ash/', k: 'Player', g: 'tekken-8', d: 'Profile' },
];
const site = (path) => {
  const body = path.endsWith('search-index.json')
    ? INDEX
    : path.includes('power')
      ? POWER
      : { games: [] };
  return Promise.resolve(new Response(JSON.stringify(body)));
};
afterEach(() => vi.restoreAllMocks());

describe('MCP server', () => {
  it('initializes with tools capability and negotiates the protocol version', async () => {
    const r = await handleRpc({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26' },
    });
    expect(r.result.protocolVersion).toBe('2025-03-26');
    expect(r.result.capabilities.tools).toBeTruthy();
    expect(r.result.serverInfo.name).toBe('whiffmania');
    const other = await handleRpc({
      jsonrpc: '2.0',
      id: 2,
      method: 'initialize',
      params: { protocolVersion: '1999-01-01' },
    });
    expect(other.result.protocolVersion).toBe('2025-06-18');
  });

  it('lists read-only tools with schemas (and no internals)', async () => {
    const r = await handleRpc({ jsonrpc: '2.0', id: 3, method: 'tools/list' });
    expect(r.result.tools.map((t) => t.name)).toEqual(TOOLS.map((t) => t.name));
    for (const t of r.result.tools) {
      expect(t.inputSchema.type).toBe('object');
      expect(t.annotations.readOnlyHint).toBe(true);
      expect(t.run).toBeUndefined();
    }
    expect(SERVER_CARD.tools).toEqual(TOOLS.map((t) => t.name));
  });

  it('runs tools against the site data', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation((url) => site(String(url)));
    const s = await handleRpc({
      jsonrpc: '2.0',
      id: 4,
      method: 'tools/call',
      params: { name: 'search_whiffmania', arguments: { query: 'arslan' } },
    });
    expect(JSON.parse(s.result.content[0].text)[0].url).toBe(
      'https://whiffmania.com/players/arslan-ash/',
    );
    const p = await handleRpc({
      jsonrpc: '2.0',
      id: 5,
      method: 'tools/call',
      params: { name: 'get_power_rankings', arguments: { game: 'tekken-8', limit: 3 } },
    });
    expect(JSON.parse(p.result.content[0].text).rows).toHaveLength(3);
    const bad = await handleRpc({
      jsonrpc: '2.0',
      id: 6,
      method: 'tools/call',
      params: { name: 'get_power_rankings', arguments: { game: 'chess' } },
    });
    expect(bad.result.isError).toBe(true);
  });

  it('handles notifications, unknown methods and the HTTP layer', async () => {
    expect(await handleRpc({ jsonrpc: '2.0', method: 'notifications/initialized' })).toBe(null);
    expect((await handleRpc({ jsonrpc: '2.0', id: 7, method: 'nope' })).error.code).toBe(-32601);
    const note = await worker.fetch(
      new Request('https://x.test/mcp', {
        method: 'POST',
        body: JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
      }),
    );
    expect(note.status).toBe(202);
    expect((await worker.fetch(new Request('https://x.test/mcp'))).status).toBe(405);
    const card = await worker.fetch(new Request('https://x.test/.well-known/mcp/server-card.json'));
    expect((await card.json()).endpoints[0].url).toMatch(/\/mcp$/);
  });
});
