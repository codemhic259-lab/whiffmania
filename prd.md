# Product Requirements Document — Whiffmania (Fighting Game Esports News)

| Field        | Value                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------- |
| Status       | v3.0: live; player data, careers, blog, Cloudflare hosting                                            |
| Last updated | 2026-11-19                                                                                            |
| Owner        | Harris                                                                                                |
| Platform     | Static multi-page website (HTML/CSS/JS), prerendered at build time                                    |
| Live site    | <https://whiffmania.com> (Hostinger; Cloudflare copy at <https://whiffmania.codemhic259.workers.dev>) |
| Repository   | <https://github.com/codemhic259-lab/whiffmania>                                                       |

---

## 1. Overview

**Whiffmania** is a fan-run news hub for the fighting game competitive scene (FGC). It covers **Tekken 8**, **Street Fighter 6**, **Fatal Fury: City of the Wolves** and **Guilty Gear -Strive-**, and more games can be added from data alone. In one fast, mobile-friendly site it collects:

- the latest news per game (esports, patches, DLC, community), every item linked to its source,
- each circuit's **points race** toward its world finals (TEKKEN World Tour, Capcom Pro Tour),
- upcoming **events** and world finals, with countdowns,
- recent **match** results and top-8 **brackets** (live from start.gg),
- player **interviews** (verbatim, sourced quotes),
- **player profiles** with results, form, head-to-head and whole-career history,
- a **blog** of previews and explainers,
- a **hub page per game** (`/games/<id>/`), with the latest official trailer from the publisher's YouTube channel.

The site is unofficial and not affiliated with Bandai Namco Entertainment, Capcom, SNK or Arc System Works.

## 2. Problem

Fighting game esports information is spread across publisher sites, social media, stream VODs, start.gg pages and community spreadsheets, separately for every game. Fans have to check many places to answer simple questions such as "who is qualified for finals?", "who won last weekend?", "how good is this player?" or "when is the next major?".

## 3. Goals

1. Answer the most common fan questions in one place: what's new, who's leading, what's next, who won, how the bracket went, and how a player is doing.
2. Be trustworthy: every fact links to its source; nothing is invented; corrections are public.
3. Load fast on mid-range phones over 4G (Lighthouse performance ≥ 90 on mobile).
4. Keep content current with little manual work (daily content routine, scheduled start.gg data).
5. Be found by search engines and AI answer engines (SEO, AEO, GEO).
6. Be secure by default: no user-generated HTML, strict Content Security Policy.

### Non-goals

- User accounts, comments or voting.
- Live score streaming / websockets.
- A CMS admin UI (content lives in JSON and Markdown files in the repo).
- Using images without a licence or permission (no "fair use" images).

## 4. Target users

| Persona            | Needs                                                                 |
| ------------------ | --------------------------------------------------------------------- |
| Competitive fan    | Standings, results, brackets, upcoming events and player form.        |
| Casual player      | Headlines, patch and DLC news, previews that explain what's at stake. |
| Competitor / coach | Exact points, qualification cutoffs, head-to-head records.            |
| Editor (Harris)    | Review daily content PRs; write blog posts; little else to maintain.  |

## 5. Features & requirements

### 5.1 Site structure & layout

- Multi-page site: Home, News, Rankings, Events, Results, Brackets, Players, Interviews, Blog, About, one hub per game, one profile per notable player, one page per blog post, and a real 404 page.
- Sticky header with section links (accessible menu button on small screens) and a games bar linking every game hub.
- Breadcrumbs on every page except Home; footer with disclaimer, links and data-freshness time.
- Visual style: white background, **solid colours only (no gradients)**, one colour per game (T8 red, SF6 amber, Fatal Fury blue, GGST purple), **15px border radius** on cards, buttons and panels.

### 5.2 News

- Featured story plus a grid; filter by game; generated cover art in the game's colour.
- Each story: game, category, title, summary in our own words, source name and link, date.

### 5.3 Points races (finals qualification)

- Per game where an official ranking exists: rank, player, flag, team, points, as-of time and source.
- Qualification cutoff lines (e.g. top 4 / top 16 for TWT; top 8 for CPT Premier).
- Podium for the top 3 (with licensed player photos where available) and a points bar chart.

### 5.4 Events

- Upcoming events and world finals with venue, dates in the event's own time zone, and a live countdown. Past events hide themselves.

### 5.5 Results & brackets

- Match cards in a versus layout (players, flags, characters, score, winner highlighted).
- Top-8 brackets and standings, generated from start.gg for tracked events, with hand-written ones for events not on start.gg.

### 5.6 Interviews

- Verbatim quotes with context, in an accessible modal (native `<dialog>`).

### 5.7 Player profiles

- Every notable player gets `/players/<slug>/` (notable = on a leaderboard, a title, a quote, or two or more top-8s).
- Header: photo (only with an open licence or written permission, always credited), country flag, team, games, characters, headline stats, X/Twitch/start.gg links.
- Points races, tournament results timeline, matches, quotes and news mentions.
- **Form (last 12 months, from start.gg):** set record and win rate, characters played, head-to-head vs other profiled players, every singles result.
- **Career on start.gg:** totals, record per game title including older versions (Tekken 7, SFV, USF4, Xrd, Garou), win rate by year, career head-to-head, and every top-8 finish (newest 20 shown, the rest behind a toggle). The page states that pre-start.gg events (before ~2018) aren't included.

### 5.8 Blog

- Markdown posts in `content/blog/` by "Whiffmania Staff", rendered to static HTML at build time.
- Each post: game, date, reading time, a generated cover or an openly licensed photo (credited under it, also used as the share image), table of contents for longer posts, a required **sources** list, and "more from the blog".
- A post with missing fields, an unknown game or no https source fails the build.

### 5.9 Corrections

- "Report a correction" on the About page opens a GitHub issue form (public log, no personal data requested).

### 5.10 Revenue and audience (opt-in)

- Cookie-free analytics (Cloudflare Web Analytics), a Ko-fi support link, a weekly newsletter sign-up (Buttondown) and Amazon affiliate links in guides, each enabled by one field in `src/data/monetization.json` and off by default.
- Affiliate links are marked `rel="sponsored"` and every post that uses them shows a disclosure; the About page explains how the site is funded.
- No display ads yet: they would need third-party scripts and slow the site; revisit with a custom domain and steady traffic.

## 6. Content operations

| Job                     | When                         | What it does                                                                                                                                        | Review           |
| ----------------------- | ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| Daily content routine   | Every day, 10:00 PKT         | Checks official sources and FGC outlets; updates news, rankings, events, results; opens a PR.                                                       | Editor merges PR |
| Daily blog routine      | Every day, 11:30 PKT         | Writes up to one sourced post per game following content/blog/_GUIDE.md (answer-first, key facts, FAQ); skips games with no real topic; opens a PR. | Editor merges PR |
| Site build (Cloudflare) | Every push to `main`         | Fetches start.gg brackets and 12-month player data, syncs flags, builds and deploys.                                                                | Automatic        |
| start.gg careers        | Mondays 08:00 PKT, on demand | Fetches each profiled player's whole start.gg history (incremental) and opens a PR with the data.                                                   | Editor merges PR |

Editorial rules: every item has an https source; facts are never invented or guessed; summaries are in our own words; quotes are verbatim; unverifiable items are left out and listed in the PR.

## 7. Non-functional requirements

| Area            | Requirement                                                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mobile          | Mobile-first CSS; works from 320px wide; no horizontal page scroll; tables become labelled cards.                                                                                                                    |
| Typography      | _Rajdhani_ for headings, _Inter Variable_ for body; self-hosted (no third-party CDN).                                                                                                                                |
| Accessibility   | WCAG 2.2 AA contrast; semantic landmarks; keyboard navigable; every chart has a text/table version.                                                                                                                  |
| Performance     | No framework runtime; prerendered HTML; data split per page (career data only on profiles).                                                                                                                          |
| SEO / AEO / GEO | Canonical URLs, sitemap, RSS, `llms.txt`, robots.txt welcoming AI crawlers, JSON-LD (Organization, WebSite, ProfilePage/Person, SportsEvent, BlogPosting, FAQPage, BreadcrumbList), answer-first summaries and FAQs. |
| Images          | Only openly licensed or permission-granted images, self-hosted as WebP (800px copies for wide photos), with credit, licence and source. PNG only for app icons and share previews.                                   |
| Browser support | Last 2 versions of evergreen browsers.                                                                                                                                                                               |

## 8. Security

- **No `innerHTML` with data.** Browser rendering uses a DOM builder with `textContent`; build-time HTML (blog, career lists) escapes every value.
- **URL allow-listing.** Links must be `https:` or same-site; external links get `rel="noopener"`.
- **Content Security Policy** injected at build and sent as a header: `default-src 'self'`, no inline scripts or styles, `object-src 'none'`, `frame-src` limited to `youtube-nocookie.com` (trailers load only after the visitor presses play), `frame-ancestors 'none'`, `base-uri 'self'`. Plus HSTS, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`.
- **Secrets:** the start.gg token lives only in Cloudflare's build secrets and GitHub Actions secrets; never in the repo or the client bundle.
- Dependencies on latest versions; `npm audit` in CI.

## 9. Architecture

```
*.html, games/, players/_profile/, blog/   Page templates (one per page type)
build/        Vite plugins: head tags, CSP, prerendering, generated pages (players, posts),
              blog Markdown, career lists, structured data, sitemap/RSS/llms.txt
src/
  main.js     Browser entry: renders [data-section] containers
  sections/   One module per section, shared by browser and prerenderer
  lib/        DOM builder, formatting, player index, page summaries/FAQs
  services/   Data loading (JSON chunks) and preparation
  data/       Content and generated start.gg data (JSON)
content/blog/ Blog posts (Markdown)
data/startgg-cache/  Per-player start.gg history (generated, committed)
scripts/      start.gg fetchers (build-time and careers) and transforms
public/       Static files: _headers, photos, flags, icons, service worker
wrangler.jsonc  Cloudflare Workers static-assets settings (404 handling)
```

- Sections are rendered by the same code in the browser and at build time (happy-dom), so crawlers get full HTML.
- Adding a game = an entry in `games.json` plus a hub page; adding a section = a module + registry entry.

## 10. Content model (summary)

| Entity        | Key fields                                                                |
| ------------- | ------------------------------------------------------------------------- |
| Game          | id, name, short, publisher, circuit, finalsName, startggTitles[]          |
| Article       | id, game, title, summary, category, source {name, url}, publishedAt       |
| Standing      | rank, player, team, points; board: title, asOf, source, cutoffs[]         |
| Showdown      | id, game, name, tier, city, venue, startsAt, endsAt, timeZone, url        |
| Match         | id, game, event, round, playedOn, p1/p2 {name, team, characters, score}   |
| Interview     | id, game, player, role, headline, summary, quotes[], source, publishedAt  |
| Bracket       | id, game, event, sortDate, placements[], sections[], source               |
| Player extras | name, aliases, country (+source), photo {src, credit, license, sourceUrl} |
| Blog post     | title, description, publishedAt, game, author, sources[] (front matter)   |

## 11. Success metrics

- Median time on page ≥ 90s; ≥ 40% of sessions open a ranking, bracket or player profile.
- Lighthouse (mobile): Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO 100.
- Content freshness: news no more than 24 hours behind official announcements.
- Zero published facts without a source; corrections fixed within 48 hours.

## 12. Roadmap

| Phase | Scope                                                                                  | Status |
| ----- | -------------------------------------------------------------------------------------- | ------ |
| v1    | Static site, JSON data, core sections                                                  | Done   |
| v2    | Multi-game (Whiffmania), game hubs, multiple pages, start.gg brackets, SEO/AEO/GEO     | Done   |
| v2.5  | Player profiles, photos, charts, flags, start.gg form and careers, blog, daily routine | Done   |
| v3    | Custom domain, Search Console/Bing, publisher press-kit images (key art, event photos) | Next   |
| v3.1  | More games, more blog formats (recaps, interviews), notifications for followed players | Later  |

## 13. Open questions

- Custom domain name and registrar (Cloudflare Registrar is simplest).
- Which publisher press portals approve Whiffmania, and their image terms.
- What to do with the old `whiffmania.netlify.app` (redirect once Netlify credits reset, or delete).
