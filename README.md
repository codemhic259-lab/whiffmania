# Iron Fist Wire — Tekken News Website

A fast, mobile-first fan site for Tekken news, the finals points race, upcoming showdowns,
recent matches, player interviews and tournament brackets. See [prd.md](prd.md) for the
full product requirements.

> Ships with **sample data** (fictional players and events). Replace the files in
> `src/data/` with real, sourced content before launch and set `isSampleData` to `false`
> in `src/data/meta.json`.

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

## Project structure

```
index.html              Page shell and section landmarks
public/_headers         Security headers (Netlify / Cloudflare Pages)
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
  "id": "n-109",
  "title": "Headline",
  "summary": "One or two sentences.",
  "category": "Esports",
  "author": "Name",
  "publishedAt": "2026-11-18T12:00:00Z",
  "readMinutes": 3,
  "url": "https://example.com/story"
}
```

Only `https:` URLs and same-site paths/anchors are rendered as links.

## Security

- All dynamic content goes through `h()` in `src/lib/dom.js`, which uses `textContent`
  only; ESLint forbids `innerHTML`, `outerHTML`, `insertAdjacentHTML` and `eval`.
- Links are validated by `safeUrl()`; external links open with `rel="noopener noreferrer"`.
- A strict Content Security Policy is injected into the production build, and
  `public/_headers` adds CSP, HSTS, `X-Content-Type-Options`, `Referrer-Policy`, etc.
- No third-party scripts, fonts or trackers.
