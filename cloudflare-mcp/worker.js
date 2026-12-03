/**
 * Whiffmania MCP server (Model Context Protocol, Streamable HTTP transport, stateless).
 * POST /mcp takes JSON-RPC 2.0 and answers with JSON. Read-only tools over the live site's
 * public data: search, power rankings, tier lists and the list of games. Everything comes
 * from https://whiffmania.com (search-index.json and /api/*.json), cached for 5 minutes.
 *
 * Deployed by .github/workflows/cloudflare-mcp.yml to
 * https://whiffmania-mcp.codemhic259.workers.dev/mcp
 */
import { search } from '../src/lib/search.js';
import { SERVER_CARD } from './server-card.js';

const SITE = 'https://whiffmania.com';
const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const GAME_IDS = [
  'tekken-8',
  'street-fighter-6',
  'fatal-fury-city-of-the-wolves',
  'guilty-gear-strive',
];

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET, POST, OPTIONS',
  'access-control-allow-headers': 'content-type, accept, mcp-protocol-version, mcp-session-id',
};
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...CORS },
  });

async function siteJson(path) {
  const res = await fetch(`${SITE}${path}`, {
    headers: { 'user-agent': 'whiffmania-mcp' },
    cf: { cacheTtl: 300, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

const gameArg = {
  type: 'string',
  enum: GAME_IDS,
  description:
    'Game id: tekken-8, street-fighter-6, fatal-fury-city-of-the-wolves or guilty-gear-strive.',
};

export const TOOLS = [
  {
    name: 'search_whiffmania',
    title: 'Search Whiffmania',
    description:
      'Search Whiffmania (fighting game esports: Tekken 8, Street Fighter 6, Fatal Fury: City of the Wolves, Guilty Gear -Strive-) for news, blog posts, player profiles, head-to-head records, characters, event guides, tier lists and power rankings. Returns matching pages with title, type, game, URL and description.',
    inputSchema: {
      type: 'object',
      properties: {
        query: { type: 'string', description: 'A player, character, event, game or topic.' },
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 20,
          description: 'Results to return (default 8).',
        },
      },
      required: ['query'],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run({ query, limit }) {
      const n = Math.min(20, Math.max(1, Number.parseInt(limit, 10) || 8));
      const hits = search(await siteJson('/search-index.json'), String(query ?? ''), n);
      return hits.map((e) => ({
        title: e.t,
        type: e.k,
        game: e.g ?? null,
        url: `${SITE}${e.u}`,
        description: e.d ?? '',
      }));
    },
  },
  {
    name: 'get_power_rankings',
    title: 'Power rankings',
    description:
      "Who is in the best form in a game right now: players ranked by offline tournament results in the last 90 days (placement points x event size), with movement since a week earlier, team, main character, points and best result. Use it for questions like 'who is the best Tekken 8 player right now?'.",
    inputSchema: {
      type: 'object',
      properties: {
        game: gameArg,
        limit: {
          type: 'integer',
          minimum: 1,
          maximum: 25,
          description: 'Players to return (default 10).',
        },
      },
      required: ['game'],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run({ game, limit }) {
      const n = Math.min(25, Math.max(1, Number.parseInt(limit, 10) || 10));
      const data = await siteJson('/api/power-rankings.json');
      const g = data.games.find((x) => x.game.id === game);
      if (!g) throw new Error(`Unknown game "${game}". Use one of: ${GAME_IDS.join(', ')}.`);
      return { about: data.about, ...g, rows: g.rows.slice(0, n) };
    },
  },
  {
    name: 'get_tier_list',
    title: 'Tier list from tournament results',
    description:
      "Which characters are winning in a game: characters ranked by top-8 finishes at offline events with 64+ entrants in the last 12 months, with S/A/B/C tiers, wins and the players behind each. Use it for questions like 'best character in Street Fighter 6 right now'. A character with one player behind it ranks on that player's results.",
    inputSchema: { type: 'object', properties: { game: gameArg }, required: ['game'] },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run({ game }) {
      const data = await siteJson('/api/tier-lists.json');
      const g = data.games.find((x) => x.game.id === game);
      if (!g) throw new Error(`Unknown game "${game}". Use one of: ${GAME_IDS.join(', ')}.`);
      return { about: data.about, ...g };
    },
  },
  {
    name: 'list_games',
    title: 'Games covered',
    description: 'The games Whiffmania covers, with their ids (for the other tools) and hub pages.',
    inputSchema: { type: 'object', properties: {} },
    annotations: { readOnlyHint: true, openWorldHint: false },
    async run() {
      return siteJson('/api/games.json');
    },
  },
];

const listed = TOOLS.map(({ run, ...t }) => t); // eslint-disable-line no-unused-vars

/** One JSON-RPC message → a response object, or null for a notification. */
export async function handleRpc(msg) {
  const { id, method, params = {} } = msg ?? {};
  const reply = (result) => ({ jsonrpc: '2.0', id, result });
  const fail = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
  if (msg?.jsonrpc !== '2.0' || typeof method !== 'string') return fail(-32600, 'Invalid request');
  if (id === undefined) return null; // notifications (e.g. notifications/initialized)
  switch (method) {
    case 'initialize': {
      const asked = params.protocolVersion;
      return reply({
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'whiffmania', title: 'Whiffmania', version: SERVER_CARD.version },
        instructions:
          'Read-only fighting game esports data from whiffmania.com (Tekken 8, Street Fighter 6, Fatal Fury: City of the Wolves, Guilty Gear -Strive-). Cite the page URLs the tools return.',
      });
    }
    case 'ping':
      return reply({});
    case 'tools/list':
      return reply({ tools: listed });
    case 'tools/call': {
      const tool = TOOLS.find((t) => t.name === params.name);
      if (!tool) return fail(-32602, `Unknown tool: ${params.name}`);
      try {
        const out = await tool.run(params.arguments ?? {});
        return reply({ content: [{ type: 'text', text: JSON.stringify(out) }], isError: false });
      } catch (err) {
        return reply({
          content: [{ type: 'text', text: String(err.message ?? err) }],
          isError: true,
        });
      }
    }
    default:
      return fail(-32601, `Method not found: ${method}`);
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    if (url.pathname === '/.well-known/mcp/server-card.json') return json(SERVER_CARD);
    if (url.pathname === '/mcp') {
      if (request.method !== 'POST') {
        return json({ error: 'This MCP server uses POST (Streamable HTTP, stateless).' }, 405);
      }
      let body;
      try {
        body = await request.json();
      } catch {
        return json(
          { jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } },
          400,
        );
      }
      if (Array.isArray(body)) {
        const out = (await Promise.all(body.map(handleRpc))).filter(Boolean);
        return out.length ? json(out) : new Response(null, { status: 202, headers: CORS });
      }
      const out = await handleRpc(body);
      return out ? json(out) : new Response(null, { status: 202, headers: CORS });
    }
    if (url.pathname === '/') {
      return json({
        name: 'Whiffmania MCP server',
        endpoint: `${url.origin}/mcp`,
        transport: 'streamable-http',
        tools: TOOLS.map((t) => t.name),
        site: SITE,
      });
    }
    return json({ error: 'Not found' }, 404);
  },
};
