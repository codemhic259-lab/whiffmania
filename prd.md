# Product Requirements Document — Whiffmania (Fighting Game Esports News)

| Field        | Value                                                |
| ------------ | ---------------------------------------------------- |
| Status       | v2.0: multi-game (was "Iron Fist Wire", Tekken only) |
| Last updated | 2026-11-18                                           |
| Owner        | Harris                                               |
| Platform     | Static website (HTML/CSS/JS), prerendered            |

---

## 1. Overview

**Whiffmania** is a fan-run news hub for the fighting game competitive scene (FGC). At launch it covers **Tekken 8**, **Street Fighter 6**, **Fatal Fury: City of the Wolves** and **Guilty Gear -Strive-**, and is built so more games can be added from data alone. It collects, in one fast and mobile-friendly site:

- the latest news per game (esports, patches, DLC, community),
- each circuit's **points race** toward its world finals (TEKKEN World Tour, Capcom Pro Tour, …),
- upcoming **events** and world finals,
- **recent match** results and top-8 **brackets** (including live data from start.gg),
- player **interviews**,
- a **hub page per game** (`/games/<id>/`).

The site is unofficial and not affiliated with Bandai Namco Entertainment, Capcom, SNK or Arc System Works.

## 2. Problem

Fighting game esports information is spread across publisher sites, social media, stream VODs, start.gg pages and community spreadsheets, separately for every game. Fans have to check many places to answer simple questions such as "who is qualified for finals?", "who won last weekend?" or "when is the next major?".

## 3. Goals

1. One page that answers the five most common fan questions: what's new, who's leading, what's next, who won, and how the bracket went.
2. Load fast on mid-range phones over 4G (Lighthouse performance ≥ 90 on mobile).
3. Let content editors update data without touching UI code.
4. Be secure by default: no user-generated HTML, strict Content Security Policy.

### Non-goals (v1)

- User accounts, comments or voting.
- Live score streaming / websockets.
- A CMS admin UI (data lives in JSON files for v1).

## 4. Target users

| Persona            | Needs                                                          |
| ------------------ | -------------------------------------------------------------- |
| Competitive fan    | Standings, results, brackets, upcoming events at a glance.     |
| Casual player      | Headlines, patch notes summaries, highlight interviews.        |
| Competitor / coach | Exact points totals, qualification cutoff, events counted.     |
| Content editor     | A simple, documented way to publish news and update standings. |

## 5. Features & requirements

### 5.1 Navigation & layout

- Sticky header with brand and section links; collapses into an accessible menu button below 860px.
- Single-page layout with anchored sections; active section highlighted while scrolling.
- Footer with disclaimer and data-freshness timestamp.

### 5.2 Latest news

- Featured (lead) story plus a grid of recent stories.
- Filter by category (All, Esports, Patch, Community, Content) and free-text search.
- Each card shows category, title, summary, author, date and read time.
- Empty state when no story matches.

### 5.3 Points race (finals qualification)

- Ranked table: rank, player, region, main character, events counted, points.
- Visual progress bar of points relative to the leader.
- Clear qualification cutoff line (top N qualify, N configured in data).
- Filter by region; rank movement indicator (up/down/same).
- On mobile the table becomes a card list (no horizontal scrolling).

### 5.4 Showdowns (upcoming events)

- Cards with event name, tier (Master / Challenger / Exhibition), location, date, entrants and a live countdown.
- Countdown updates every second without re-rendering the whole section.

### 5.5 Recent matches

- Result cards: event, round, both players and characters, score, winner highlighted, date.

### 5.6 Interviews

- Card list with player, headline and pull quote.
- "Read interview" opens an accessible modal (native `<dialog>`) with the full Q&A.

### 5.7 Brackets

- Event selector; bracket rendered as rounds columns (single elimination top cut).
- Winner of each set highlighted; horizontally scrollable inside its own container on small screens.

## 6. Non-functional requirements

| Area            | Requirement                                                                                          |
| --------------- | ---------------------------------------------------------------------------------------------------- |
| Mobile          | Mobile-first CSS; works from 320px wide; touch targets ≥ 44px.                                       |
| Design          | Dark esports theme with light-mode support; **15px border radius** on all cards, buttons and panels. |
| Typography      | Display font _Rajdhani_ for headings, _Inter Variable_ for body; self-hosted (no third-party CDN).   |
| Accessibility   | WCAG 2.2 AA contrast; semantic landmarks; keyboard navigable; `prefers-reduced-motion` respected.    |
| Performance     | No framework runtime; bundled & minified by Vite; fonts subset via Fontsource.                       |
| Security        | See §7.                                                                                              |
| Browser support | Last 2 versions of evergreen browsers.                                                               |

## 7. Security

- **No `innerHTML` with data.** All dynamic content is rendered via `document.createElement` + `textContent`.
- **URL allow-listing.** Outbound links are validated to `https:` (or same-origin relative) before use; external links get `rel="noopener noreferrer"`.
- **Content Security Policy** injected at build time: `default-src 'self'`, no inline scripts, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`.
- Security headers for hosts that support them (`public/_headers`): `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, CSP.
- Self-hosted fonts and assets — no third-party trackers or CDNs.
- Dependencies kept on latest versions; `npm audit` run before release.

## 8. Architecture

```
index.html                 Page shell & section landmarks
src/
  main.js                  Bootstraps the app, wires sections
  styles/                  Design tokens + component CSS
  lib/                     dom helpers, formatting, sanitisation
  services/api.js          Data access layer (JSON today, REST API later)
  sections/                One module per section (news, rankings, ...)
  data/*.json              Content (editable without code changes)
public/                    Static files copied as-is (_headers, favicon)
```

- **Data layer abstraction:** sections only call `api.getX()` which returns a Promise. Swapping JSON for a real API/CMS is a one-file change.
- **Section modules** export `render(container, data)`; adding a section = new module + new data file + one line in `main.js`.

## 9. Content model (summary)

| Entity    | Key fields                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| Article   | id, title, summary, category, author, publishedAt, readMinutes, url, featured |
| Standing  | rank, previousRank, player, region, main, points, events                      |
| Showdown  | id, name, tier, city, country, startsAt, entrants, url                        |
| Match     | id, event, round, playedAt, p1 {name, character, score}, p2 {…}               |
| Interview | id, player, headline, quote, publishedAt, qa[] {q, a}                         |
| Bracket   | id, event, rounds[] {name, sets[] {p1, p2, s1, s2}}                           |

## 10. Success metrics

- Median time on page ≥ 90s.
- ≥ 40% of sessions interact with the points race or brackets.
- Lighthouse: Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95 (mobile).

## 11. Roadmap

| Phase | Scope                                                                |
| ----- | -------------------------------------------------------------------- |
| v1    | Static site, JSON data, all sections above (this document).          |
| v1.1  | Article detail pages, RSS feed, Open Graph images.                   |
| v2    | Headless CMS + start.gg API integration for live brackets & results. |
| v2.1  | Notifications for followed players, PWA offline support.             |

## 12. Open questions

- Which data source is authoritative for points (official tour site vs. community tracker)?
- Hosting target (Netlify, Cloudflare Pages, GitHub Pages) — affects how security headers are applied.
- Editorial workflow: who approves news before publishing?

> **Note:** v1 ships with clearly-labelled **sample data** (fictional players and events) so the layout can be reviewed. Replace the files in `src/data/` with real, sourced content before launch.
