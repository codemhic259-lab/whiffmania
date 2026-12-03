/**
 * MCP Server Card (SEP-1649), served by the Worker at /.well-known/mcp/server-card.json and
 * copied into the site at the same path by build/site-files.js.
 */
export const SERVER_CARD = {
  name: 'whiffmania',
  title: 'Whiffmania',
  version: '1.0.0',
  description:
    'Read-only fighting game esports data from whiffmania.com: search, power rankings, tier lists from tournament results, and the games covered (Tekken 8, Street Fighter 6, Fatal Fury: City of the Wolves, Guilty Gear -Strive-).',
  websiteUrl: 'https://whiffmania.com',
  endpoints: [
    {
      transport: 'streamable-http',
      url: 'https://whiffmania-mcp.codemhic259.workers.dev/mcp',
    },
  ],
  authentication: { required: false },
  capabilities: { tools: { listChanged: false } },
  tools: ['search_whiffmania', 'get_power_rankings', 'get_tier_list', 'list_games'],
  contact: { email: 'contact@whiffmania.com', url: 'https://whiffmania.com/contact/' },
};
