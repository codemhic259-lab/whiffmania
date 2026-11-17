# Iron Fist Wire — Tekken News Website

A fast, mobile-first fan site for Tekken news, the finals points race, upcoming showdowns,
recent matches, player interviews and tournament brackets. See [prd.md](prd.md) for the
full product requirements.

> Content is **real and sourced** (TEKKEN World Tour 2026 season, as of 18 Nov 2026).
> Every story, result, quote and standing links to its original source. Re-check the
> [official leaderboard](https://tekken-esports.bn-ent.net/ranking?lang=en) before each
> update — it changes twice a day.

## Stack

- Plain HTML + modern CSS + vanilla ES modules (no runtime framework)
- [Vite](https://vite.dev) for dev server and production build
- Self-hosted fonts via Fontsource (Rajdhani + Inter Variable)
- ESLint (flat config) + Prettier

## Getting started

```bash
npm install
npm run dev       # http://localhost:5173
npm run build     # production build to dist/
npm run preview   # serve the production build
npm run lint
npm run format
```

`npm run check` runs everything CI runs: lint, format check, tests and build.

## Deploying

The repo is ready for **Netlify** (`netlify.toml`) or **Cloudflare Pages**
(build command `npm run build`, output `dist`, Node 24). Both apply the security and
caching headers in `public/_headers`.

| Variable        | Required | Purpose                                                                      |
| --------------- | -------- | ---------------------------------------------------------------------------- |
| `SITE_URL`      | No\*     | Public https URL. Enables `feed.xml`, `sitemap.xml`, canonical and og: tags. |
| `STARTGG_TOKEN` | No       | start.gg API token for `npm run fetch:startgg` (see below). Never committed. |

\* Netlify (`URL`) and Cloudflare Pages (`CF_PAGES_URL`) provide the site URL
automatically; set `SITE_URL` only for a custom domain.

## Live brackets from start.gg

`npm run fetch:startgg` pulls the top cut (bracket + top 8 standings) for each event in
`src/data/startgg-events.json` and writes `src/data/brackets.startgg.json`, which the
site shows before the hand-written brackets.

1. Create a token at <https://start.gg/admin/profile/developer>.
2. Locally: copy `.env.example` to `.env` and set `STARTGG_TOKEN`.
   On Netlify: add `STARTGG_TOKEN` under _Site configuration → Environment variables_.
3. Add events using the slug from the event's start.gg URL:

   ```json
   [{ "id": "b-my-event", "slug": "tournament/my-event-2026/event/tekken-8", "tier": "Master" }]
   ```

Netlify runs the fetch before every build, so redeploying refreshes results. Without a
token the step is skipped and the build still succeeds. The token is only ever read from
the environment and sent to `api.start.gg`; it never reaches the browser.

## Installable & offline

The site is a PWA: `public/manifest.webmanifest` plus a service worker (`public/sw.js`)
that serves the page network-first and hashed assets cache-first, so the last loaded
news, standings and brackets stay readable offline. Bump `CACHE_VERSION` in `sw.js` to
drop old caches.

## Project structure

```
index.html              Page shell and section landmarks
public/_headers         Security + caching headers (Netlify / Cloudflare Pages)
public/sw.js            Service worker (offline support)
build/site-files.js     Build plugin: RSS feed, sitemap, robots.txt, absolute meta tags
tests/                  Vitest unit + content guard-rail tests
.github/workflows/      CI: lint, format, test, build, audit
src/main.js             Bootstraps the app and renders each section
src/services/api.js     Data access layer — swap JSON for a real API here
src/data/*.json         Content: news, rankings, showdowns, matches, interviews, brackets
src/sections/*.js       One render module per section
src/lib/                Safe DOM builder, URL sanitiser, formatters
src/styles/main.css     Design tokens (15px radius, colours, type) + components
```

## Updating content

Edit the JSON files in `src/data/`; no UI code changes are needed. For example, to
publish a story add an object to `news.json`:

```json
{
  "id": "n-unique-id",
  "title": "Headline in your own words",
  "summary": "One or two sentences summarising the source — don't copy it.",
  "category": "Esports",
  "source": { "name": "Outlet", "url": "https://example.com/story" },
  "publishedAt": "2026-11-18T12:00:00Z",
  "readMinutes": 3
}
```

Editorial rules:

- Every item needs a `source` with an `https:` URL; only `https:` URLs and same-site
  paths/anchors are rendered as links.
- Interview `quotes` must be **verbatim** from the source, with a `context` line.
- If a source only gives a month, use a `dateLabel` (e.g. `"Aug 2026"`), not a guessed date.
- Date-only values (`"2026-11-15"`) are shown as calendar days; all-day events take an
  IANA `timeZone` so they show the local date of the venue.
- Fields such as `team`, `characters`, `previousRank`, `events`, `sections` and
  `placements` are optional — leave them out rather than guessing.

## Security

- All dynamic content goes through `h()` in `src/lib/dom.js`, which uses `textContent`
  only; ESLint forbids `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `eval`.
- Links are validated by `safeUrl()`; external links open with `rel="noopener noreferrer"`.
- A strict Content Security Policy is injected into the production build, and
  `public/_headers` adds CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, etc.
- No third-party scripts, fonts or trackers.
