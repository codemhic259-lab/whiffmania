# Whiffmania — Fighting Game Esports News

A fast, mobile-first fan site for fighting game esports: news, points races, upcoming
events, results, brackets and player interviews for **Tekken 8**, **Street Fighter 6**,
**Fatal Fury: City of the Wolves** and **Guilty Gear -Strive-**. See [prd.md](prd.md) for
the product requirements.

**Live site:** <https://whiffmania.com> · **Repo:**
[codemhic259-lab/whiffmania](https://github.com/codemhic259-lab/whiffmania)

> Content is **real and sourced** (2026 season, as of November 2026). Every story,
> result, quote and standing links to its original source.

## Adding a game

1. Add an entry to `src/data/games.json` (`id`, `name`, `short`, `publisher`, `circuit`,
   optional `finalsName` / `finalsNote`).
2. Create `games/<id>/index.html` by copying another game's page and changing
   `data-game` on `<body>`.
3. Optionally add a points race at `src/data/rankings/<id>.json`, and tag content
   (`news`, `showdowns`, `matches`, `interviews`, `brackets`, `faq`,
   `startgg-events`) with `"game": "<id>"`.
4. Add the game to the footer in `partials/footer.html`.

The tests fail if a game has no page or any content references an unknown game.

## Player pages

Profiles at `/players/<slug>/` are **generated automatically** from the data
(`src/lib/players.js`): everyone in a points race, every champion, everyone quoted, and
anyone with 2+ top-8 finishes or one top 8 at an event of 200+ entrants. Spellings are merged ("ATIF", "Atif", "Falcons | ATIF"),
and player names across the site link to their profiles. All pages are rendered from
`players/_profile/index.html` by `build/virtual-pages.js`.

Optional details go in `src/data/players.json`:

```json
[
  {
    "name": "Atif",
    "aliases": ["Atif Butt"],
    "country": "Pakistan",
    "photo": {
      "src": "/players/photos/atif.webp",
      "alt": "Atif at Evo 2026",
      "width": 640,
      "height": 640,
      "credit": "Photographer Name",
      "license": "CC BY 4.0",
      "licenseUrl": "https://creativecommons.org/licenses/by/4.0/",
      "sourceUrl": "https://commons.wikimedia.org/wiki/File:Example.jpg"
    }
  }
]
```

**Countries and flags:** add `"country": "PK"` (ISO 3166-1 alpha-2) and a
`"countrySource"` link to the player's entry, then run `npm run flags` to copy that flag
(from the MIT-licensed `flag-icons` package) into `public/flags/`. Flags appear next to the
player's name everywhere. Only add a country a source states; skip players whose sources
disagree.

**Photos must be legally usable:** an open license (e.g. Creative Commons, credited as the
license requires) or written permission from the photographer/player. Save the file in
`public/players/photos/` and convert it with `npm run images -- <file>` (pages use WebP
only; delete the original afterwards). The tests reject photos without a credit, license and source,
and the page always shows the credit. Without a photo, profiles show an initials badge.

To find candidates, run **Actions → Player photo finder → Run workflow**
(`scripts/find-player-photos.mjs`). It lists freely licensed Wikimedia Commons photos
(public domain, CC0, CC BY, CC BY-SA) whose name, category or description names a
profiled player, with author and licence, as a downloadable artifact with previews.
Nothing is added automatically: check each photo really shows that player (the same
handle can belong to someone else entirely) before adding it.

## Stack

- Plain HTML + modern CSS + vanilla ES modules (no runtime framework)
- [Vite](https://vite.dev) for dev server and production build
- Self-hosted fonts via Fontsource (Rajdhani, Inter Variable and Anton for the wordmark)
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

The live site is <https://whiffmania.com> on **Hostinger** (see "Hostinger" below). Deploys go to Hostinger only (`DEPLOY_TARGET` = `hostinger`, since 30 November 2026). The
old **Cloudflare Workers** address <https://whiffmania.codemhic259.workers.dev> now
redirects every URL to the same path on whiffmania.com (`cloudflare-redirect/`, deployed
by hand with the _Cloudflare redirect_ workflow). Setting `DEPLOY_TARGET` to `cloudflare`
or `both` puts the site back there instead. `wrangler.jsonc` serves `dist/`, returns
`404.html` with a real 404 for unknown URLs, and normalises trailing slashes.
`npm run build` runs `prebuild` first, which fetches start.gg data (when `STARTGG_TOKEN`
is set) and syncs flags.

Deploys run in **GitHub Actions** (`.github/workflows/deploy.yml`) three times a day
(09:00, 15:00 and 21:00 PKT; a run is skipped in seconds when nothing changed), by hand from
the Actions tab or `gh workflow run deploy.yml` for anything urgent, and from
`live-results.yml`. Pushes to `main` don't deploy, to stay inside the private repo's 2,000
Actions minutes a month. start.gg player data is cached per day, so a deploy takes about
2–5 minutes, against 20–45 minutes for Cloudflare's own Workers Builds. Workers Builds
should stay **switched off** (Cloudflare dashboard → the `whiffmania` Worker → _Settings →
Build_ → disconnect the repository), or its slower build can finish after a newer GitHub
deploy and briefly put an older version back. Secrets: `STARTGG_TOKEN`,
`CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` in the repository's Actions secrets.

After each deploy, new blog posts from the last three days are posted to **Bluesky** as
link cards with their thumbnail and game hashtags (`scripts/post-bluesky.mjs`). It reads
the live RSS feed and skips posts the account has already linked, so nothing is posted
twice. It stays off until the `BLUESKY_HANDLE` and `BLUESKY_APP_PASSWORD` (an app
password, not the account password) secrets are added.

The site URL for canonical links, the sitemap and the feed comes from `homepage` in
`package.json`; change it there when moving to a custom domain (or set the `SITE_URL`
repository variable, which the deploy workflow passes to the build and to Bluesky).

### Hostinger (or any Apache / LiteSpeed host)

Apache and LiteSpeed ignore `_headers` and `_redirects`, so the build also writes
`dist/.htaccess` (plus `dist/assets/.htaccess`) from those two files
(`build/htaccess.js`): the same security headers and Content-Security-Policy, the
redirects, `404.html` for unknown URLs, HTTPS only, `/page/index.html` → `/page/`,
caching (hashed `/assets/` forever, pages revalidated every visit) and compression. Edit
`_headers` / `_redirects`, never the generated files; a rule with no `.htaccess`
equivalent fails the build. CI serves every build from a real Apache and runs
`scripts/check-htaccess.mjs` against it.

To deploy there, in the repository's _Settings → Secrets and variables → Actions_:

1. Secrets `HOSTINGER_FTP_HOST`, `HOSTINGER_FTP_USER`, `HOSTINGER_FTP_PASSWORD` (hPanel →
   _Files → FTP Accounts_).
2. Variable `SITE_URL` = the domain, e.g. `https://whiffmania.com`.
3. Variable `DEPLOY_TARGET` = `hostinger` (or `both` while moving; unset means
   `cloudflare`). Optional: `HOSTINGER_FTP_DIR` (the upload folder; found automatically:
   `domains/<domain>/public_html`, `public_html` or the login folder). An IP address as
   the FTP host is fine: the certificate chain is still checked, only its name isn't.

The upload is FTP over TLS with `lftp mirror --delete`, so the upload folder must hold
only this site (Hostinger's placeholder files are removed; `.well-known/` is kept). New
`/assets/` files go up before the pages that use them. Builds still run in GitHub
Actions: Hostinger only receives the finished `dist/`.

**For AI agents and crawlers:** `robots.txt` declares a Content-Signal
(`search=yes, ai-input=yes, ai-train=yes`; change `CONTENT_SIGNAL` in
`build/site-files.js` to opt out of training). Every response carries
`Link: </llms.txt>; rel=describedby`. After `vite build`, `npm run build` also writes a
Markdown version of every sitemap page (`<page>/index.md`, `scripts/make-markdown.mjs`),
linked from each page's `<head>`; `.htaccess` serves it when a request sends
`Accept: text/markdown`.

After each Hostinger deploy, **IndexNow** (`scripts/indexnow.mjs`) tells Bing, Yandex and
other IndexNow search engines which pages changed, so they re-crawl them at once. Page
hashes from the previous deploy live at `/indexnow-pages.json`; only pages whose content
changed are sent (renamed `/assets/` files don't count). Each batch is saved as
`/indexnow-pending.json` and cleared only once IndexNow accepts it, so a rejected batch is
retried with the next deploy. The key file is
`public/<key>.txt`, public by design.

Google Search Console is verified for whiffmania.com through a DNS TXT record
(`google-site-verification=…`), which must stay in place; the sitemap is submitted there.
Bing Webmaster Tools can import the site from Search Console.

The repo also still works on **Cloudflare Pages** (the address comes from `CF_PAGES_URL`)
and **Netlify** (`netlify.toml`; its free plan allows only about 20 production deploys a
month, which is why the site moved). All of them apply `public/_headers`, and the Node
version comes from `.node-version`.

| Variable        | Required | Purpose                                                                      |
| --------------- | -------- | ---------------------------------------------------------------------------- |
| `SITE_URL`      | No\*     | Public https URL. Enables `feed.xml`, `sitemap.xml`, canonical and og: tags. |
| `STARTGG_TOKEN` | No       | start.gg API token for `npm run fetch:startgg` (see below). Never committed. |

\* Otherwise taken from Netlify's `URL`, Cloudflare Pages' `CF_PAGES_URL`, or (on CI and
Cloudflare Workers builds) `homepage` in `package.json`.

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

   Add `"name": "Thaiger Uppercut 2026"` when start.gg's tournament name isn't how the
   site should write it (abbreviations, all capitals). Player names that match a profile
   or a leaderboard entry (ignoring case and punctuation) are shown with the site's
   spelling automatically.

Netlify runs the fetch before every build, so redeploying refreshes results. Without a
token the step is skipped and the build still succeeds. The token is only ever read from
the environment and sent to `api.start.gg`; it never reaches the browser.

### Player data

The same script then fetches start.gg data for every player who has a profile page
(matched by the start.gg identity seen in the tracked events' top 8s) and writes
`src/data/players.startgg.json`:

- every singles result from the last 12 months in a game we cover, with start.gg links
- set record and win rate (DQs and forfeits excluded)
- head-to-head against other profiled players
- characters played (from games with characters reported)
- country and connected X / Twitch accounts from their start.gg profile

A curated, sourced country in `players.json` always wins over the start.gg one. Netlify
runs `npm run flags` after the fetch, so new countries get their flag. Transforms live in
`scripts/startgg/players.js` (pure, unit-tested); each player is fetched separately, so one
failure never blocks the rest, and failures are listed under `errors` in the output.

### Careers (whole start.gg history)

Too slow for a Netlify build, so it runs from the **start.gg careers** GitHub Action
(`.github/workflows/careers.yml`): monthly on the 1st, or on demand from the Actions tab
(_Run workflow_). It tests the new data, commits it straight to `main` and deploys:

- `data/startgg-cache/<playerId>.json`: compact per-player history (one row per set or
  result). The first run backfills everything since 2015, about an hour for every
  player. Later runs only fetch what changed.
- `src/data/players.careers.json`: the summary the profile pages show (career record,
  per-title table, win rate by year, career head-to-head, every top-8 finish). Only
  profile pages load it.

Older versions count towards each game through `startggTitles` in `games.json` (e.g.
Tekken 7 → Tekken 8). The summary's `otherTitles` lists the most-played titles that
didn't match, which helps spot a start.gg title name to add.

Setup: add the start.gg token as the repository secret `STARTGG_TOKEN`. The job stops
cleanly before its time limit and the next run resumes. start.gg only covers events it hosted (widely used by the FGC from about 2018), and the page says so.

## Installable & offline

The site is a PWA: `public/manifest.webmanifest` plus a service worker (`public/sw.js`)
that serves the page network-first and hashed assets cache-first, so the last loaded
news, standings and brackets stay readable offline. Bump `CACHE_VERSION` in `sw.js` to
drop old caches.

## Pages

| URL            | File                    | Content                                            |
| -------------- | ----------------------- | -------------------------------------------------- |
| `/`            | `index.html`            | Hub: summary, game cards, news, events, bracket    |
| `/games/<id>/` | `games/<id>/index.html` | Game hub: points race, news, events, brackets, FAQ |
| `/news/`       | `news/index.html`       | All news with game/category filters and search     |
| `/rankings/`   | `rankings/index.html`   | Every circuit's podium and standings, FAQ          |
| `/events/`     | `events/index.html`     | Upcoming events with countdowns, finals FAQ        |
| `/results/`    | `results/index.html`    | Recent matches, filterable by game                 |
| `/brackets/`   | `brackets/index.html`   | Every top-8 bracket and final standings            |
| `/interviews/` | `interviews/index.html` | Verbatim player quotes                             |
| `/about/`      | `about/index.html`      | Editorial policy, sources, corrections form        |
| —              | `404.html`              | Not-found page (served by the host)                |

Page titles, descriptions and headings live in `build/pages.js`. To add a page: copy an
existing `*/index.html`, add an entry to `PAGES`, and place sections with
`<div data-section="name" data-limit="N"></div>`.

## SEO, AEO & GEO

Built for search engines, answer engines and AI assistants:

- **Prerendered HTML.** At build time every section is rendered with the same code the
  browser uses (`build/prerender.js`, happy-dom), so crawlers that don't run JavaScript
  (including most AI crawlers) see all content. The browser then re-renders for
  interactivity and fresh countdowns.
- **Per-page metadata** from `build/pages.js`: title, description, canonical, robots,
  Open Graph/Twitter cards, one `<h1>`, visible breadcrumbs.
- **Structured data (JSON-LD)** in `build/structured-data.js`: Organization, WebSite,
  WebPage/CollectionPage/AboutPage, BreadcrumbList, FAQPage, ItemLists of SportsEvent,
  Person and Quotation, with `dateModified`.
- **Answer-first content.** Each page opens with a factual summary and pages carry FAQs,
  both generated from the data in `src/lib/content.js`, so they are never stale.
- **Crawler files:** `sitemap.xml` (all pages), `robots.txt` (explicitly welcomes
  GPTBot, ClaudeBot, PerplexityBot, Google-Extended and others), `llms.txt` (factual
  overview for LLMs) and `feed.xml`.
- **Trust signals (E-E-A-T):** source links on every item, update timestamps, an
  editorial policy and a corrections form on `/about/`.

Corrections are reported through a GitHub issue form
(`.github/ISSUE_TEMPLATE/correction.yml`, label `correction`), which works on any host and
keeps a public log of every fix. The form asks reporters not to include personal details.

## Project structure

```
index.html, */index.html  Page skeletons (sections declared with data-section)
partials/                 Shared header and footer, included at build time
build/pages.js            Page registry: URLs, titles, descriptions, headings
build/html.js             Includes partials, head tags, breadcrumbs, nav state
build/prerender.js        Static HTML generation + JSON-LD injection
build/structured-data.js  schema.org builders
build/site-files.js       feed.xml, sitemap.xml, robots.txt, llms.txt
build/data.js             Loads src/data for the build
public/_headers           Security + caching headers (Netlify / Cloudflare Pages)
public/sw.js              Service worker (offline support)
src/main.js               Browser entry: renders the page's sections
src/sections/index.js     Section registry shared by browser and prerenderer
src/sections/*.js         One render module per section
src/services/             Data loading (api.js) and shared preparation (prepare.js)
src/lib/                  Safe DOM builder, URL sanitiser, formatters, answer content
src/data/*.json           Content: news, rankings, showdowns, matches, interviews,
                          brackets, faq
src/styles/main.css       Design tokens (solid colours, 15px radius) + components
tests/                    Vitest unit, SEO and content guard-rail tests
.github/workflows/        CI: lint, format, test, build, audit
```

## Updating content

Where to look for news (official sites, outlets, official YouTube channel feeds, Reddit
as leads only) and how to handle player quotes is listed in `content/SOURCES.md`; the daily
routines read it before researching.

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

## Blog

The daily blog routine writes **one post per game every day**: that game's best news
topic, or an evergreen explainer from `content/blog/_EVERGREEN.md` when it has no news.
A game with a major event running gets up to three posts that day (rules in
`content/blog/_GUIDE.md`, section 1).

Posts are Markdown files in `content/blog/<slug>.md` (the file name becomes the URL,
`/blog/<slug>/`). Each starts with front matter:

```md
---
title: Capcom Cup 13: dates, venue and who's already qualified
description: One or two sentences for search results and cards.
publishedAt: 2026-11-18T10:00:00Z
game: street-fighter-6
author: C0de
sources:
  - Saiga NAK: Capcom Cup 13 date and venue | https://example.com/article
---
```

`updatedAt` is optional. The body supports `##`/`###` headings, paragraphs, `-` and `1.`
lists, `>` quotes, bold, italic, links (https or site paths only) and `| a | b |` tables
(header row, then a `| --- |` row; on phones each row stacks with its column labels).
Fighting-game inputs written as `{{236HS}}` or `{{4 + SP + D}}` become our own arrow and
button icons (`build/inputs.js`: numpad directions, Strive CLASSIC/NEXUS and SF6 buttons);
anything that doesn't parse shows as plain text. Raw HTML is escaped. Posts are rendered to static HTML at build time (`build/blog.js`), with a
generated cover in the game's colour, a table of contents for longer posts, a sources
list, BlogPosting structured data, and entries in the sitemap, RSS feed and `llms.txt`.

A post can use a photo instead of the generated cover. Save it in `public/blog/images/`,
convert it with `npm run images -- public/blog/images/<name>.jpg` (writes `<name>.webp`
and an 800px `<name>-800w.webp`; the `.jpg` stays as the share preview), and add all six
fields (the build fails if any is missing). Use openly licensed photos
only (e.g. Wikimedia Commons), credited exactly as the licence asks:

```md
image: /blog/images/ryogoku-kokugikan.webp
imageAlt: Ryogoku Kokugikan seen from the street
imageCredit: J. Miers
imageLicense: CC BY-SA 3.0
imageSource: https://commons.wikimedia.org/wiki/File:Ryogoku_Kokugikan.jpg
imageSize: 1200x675
```

The photo is shown with a credit line on the post, on blog cards, and as the post's
social preview image.

A post with missing fields, an unknown game or no https source fails the build, and the
tests check that every internal link in a post points at a real page. Like everything
else on the site, every fact in a post must come from a listed source.

## Revenue and audience features (off until configured)

Everything is driven by `src/data/monetization.json`. Each feature stays off, and adds
nothing to the pages or the Content Security Policy, until its field is filled in. The
build validates every value and fails on a malformed one.

| Field                       | What it turns on                                                                 | Where to get it                                                                       |
| --------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `analytics.cloudflareToken` | Cloudflare Web Analytics on every page (no cookies, no personal data)            | Cloudflare dashboard → Analytics & Logs → Web Analytics → Add a site → copy the token |
| `support.kofi`              | "Support Whiffmania" link in the footer and a funding section on About           | Your Ko-fi page name (`ko-fi.com/<name>`)                                             |
| `newsletter.buttondown`     | Email sign-up form on the home page, blog and every post (plain form, no script) | Your Buttondown username                                                              |
| `affiliate.amazonTag`       | Amazon links in blog posts get your tag, `rel="sponsored"` and a disclosure line | Your Amazon Associates tracking ID (e.g. `name-20`)                                   |

The CSP only opens the hosts a feature needs (`static.cloudflareinsights.com` and
`cloudflareinsights.com` for analytics, `buttondown.com` for the form), and
`dist/_headers` is rewritten from the same policy at build time so the header and the
page always match. In posts, write plain Amazon product links; the tag, the sponsored
markup and the disclosure are added automatically.

## Event guides

Patch notes hubs (`/patch-notes/` and `/patch-notes/<game>/`, `build/patch-notes.js`) are
built from blog posts whose slug contains `patch-notes`: the newest one's "Key facts" list
at the top, earlier ones below. Name a patch post `<game>-...-patch-notes-...` and its game's
hub updates itself; the post links back to the hub above its sources.

Major events get a guide at `/events/<slug>/`, written as Markdown in
`content/events/<slug>.md` (format documented at the top of `build/events.js`). The guide
lists the event's showdown ids from `showdowns.json`, which supply the dates, venue and a
live countdown, and optional bracket ids, which appear once results exist. Give those
showdowns `"guide": "/events/<slug>/"` so their calendar cards link to the guide. Each
guide gets SportsEvent and FAQPage structured data and is listed on `/events/`. The same
rules as blog posts apply: every fact sourced, https links only, internal links must
resolve (tests check). Showdowns with `"tier": "Deadline"` (registration or ticket
deadlines) appear in the guide's schedule but don't count towards the event's dates.

While a `Finals` or `Team finals` showdown is on (every day it covers, in its own time
zone), a **Live now** strip under the header on every page shows the event, the day
("Day 2 of 3") and links to the guide and brackets. Add `"stream": { "name": "Twitch:
tekken", "url": "https://www.twitch.tv/tekken" }` to the showdown, once the official
stream is confirmed by a source, to add a **Watch live** button.

## Character pages

`/characters/<game>/<character>/` pages are generated from the start.gg character picks
of profiled players (`src/lib/characters.js`, `build/character-html.js`): who has played the character
most, share of games, how many players play the character regularly (their main, or at least a
tenth of their games), whose main it is, a table of those players, an FAQ and links to the
game's other characters. A character gets a page when it is one of the game's ten most-picked
characters or at least two profiled players play it regularly, in a game with at least
four players to compare, so the set grows by itself
as data comes in. Each page shows the character's official render beside the stats,
matched by name from `build/fan-art.js` (Guilty Gear fan kit, tekken.com and Capcom
renders saved by hand), trimmed and credited. Fatal Fury has no art: SNK declined permission. A character with no render shows no
image, never a stand-in. The share card uses the same art, or the mascot when there is none. `/characters/` lists
them all, and the "Most-picked characters" table on each game hub links to them.

## Automatic player links

Blog posts and event guides link the **first mention** of each player who has a profile
page (`build/player-links.js`). To avoid wrong links it only matches players of the
article's game, exact-case whole names of 4+ characters, and never touches headings,
existing links or inline code. A player you link by hand is left alone.

## Live results on event weekends

`.github/workflows/live-results.yml` rebuilds and deploys the site **every hour during big
events**, so brackets and top 8s update while the event is on, using the same build and
deploy as every push (`deploy.yml`). Each event is one `schedule` line covering its days
and playing hours in UTC; add a line for a new event. The first run each day fetches all
start.gg data and caches the player part; later runs that day only refresh brackets
(`STARTGG_BRACKETS_ONLY=1`). If start.gg fails, the run stops without deploying
(`STARTGG_STRICT=1`), because the data committed to the repo is older than what's live.

Setup: add repository secrets `CLOUDFLARE_API_TOKEN` (a Cloudflare API token with the
"Edit Cloudflare Workers" template) and `CLOUDFLARE_ACCOUNT_ID`. `STARTGG_TOKEN` is
already there for the careers workflow.

To find an event's start.gg slug for `startgg-events.json`, run the workflow by hand
(Actions → Live results → Run workflow) with a tournament slug such as
`tournament/snk-world-championship-2026-1`: it lists the tournament's events and slugs.
Locally: `STARTGG_TOKEN=… node scripts/startgg-list-events.mjs tournament/<slug>`.

## Add to calendar

Every event card has **Add to calendar** (an `.ics` file that opens in Apple Calendar or
Outlook) and **Google** (a Google Calendar link). The build writes
`/calendar/<showdown-id>.ics` for each event in `showdowns.json` and
`/calendar/events.ics` with every current and upcoming event, linked from `/events/`
(`build/calendar.js`, `src/lib/calendar.js`). All-day events use the event's own time
zone for the date.

## Head-to-head pages

Every pair of profiled players with at least 5 sets against each other on start.gg gets a
page at `/head-to-head/<a>-vs-<b>/` (slugs in alphabetical order): the set score, a side
by side comparison (team, country, games, circuit ranking, career record, event wins,
top-8 finishes) and an FAQ with FAQPage data. Pairs come from whole-career start.gg data
(`players.careers.json`), which counts sets across all games, online and offline; when the
two players' records disagree, the larger (more complete) count is used
(`src/lib/h2h.js`, `build/h2h-html.js`). Player profiles link each rivalry that has a page,
and `/players/` lists the 24 most-played. Pages appear and update automatically as the
weekly careers refresh brings in new sets.

## Character stats

Each game hub has a **Most-picked characters** section: every character's share of the
games played by profiled players, how many of them pick it, and whose main it is (their
most-picked character). It uses each player's whole start.gg career where the careers
workflow has fetched it (character picks are stored on each set row in
`data/startgg-cache/`), otherwise their most recent start.gg sets (up to 12, fetched by
the build). Picks are counted per game's current title, so a character in two games
(Terry, Mai) is counted per game (`src/lib/characters.js`, `renderCharacterStats`). The section hides
itself when fewer than 4 profiled players have picks for that game. It is rendered at
build time only, so game hub visitors never download the full start.gg data.

## Team leagues

Game hubs can show a team league (Street Fighter League on the SF6 hub) from
`src/data/leagues.json`: one card per region with its status (`champion` or
`in-progress`), team, players, result and a source link. Add `<!-- LEAGUE -->` to a
hub's HTML to show its league. When Japan's team is decided, set that region to
`champion` with the team, players, result and source.

Every player on a `champion` team also gets a profile page: the player index reads the
rosters, so a regional league title counts toward a profile like a ranking or a title
does. The profile shows a "Team leagues" section (team, teammates, result, source), and
the league fact appears in the page description, share card and structured data. A
roster name is merged with the same player's other results (spelling-insensitive), so
write handles as the player writes them. Roster names on the hub link to the profiles.

World finals qualifiers live in `src/data/qualifiers.json`: one entry per event (Capcom Cup
13 so far), each player with the route they qualified by (`via`) and a source. Every listed
player gets a profile with a "World finals" section, and the qualification feeds the page
description, share card and summary. Add players as they qualify; spell handles as their
existing profile does so they merge.

## Site search

`/search/` searches a small index (`search-index.json`, about 25 KB) built from every
indexable page plus all news stories (`build/search-index.js`). It runs in the browser
with no outside service, so the CSP is unchanged. The query lives in the URL
(`/search/?q=punk`), and the WebSite structured data advertises it as a SearchAction.
The header has a search icon on every page.

## Share cards

Every indexable page without its own photo gets a 1200×630 share card at
`/og/<page-id>.png` (its `og:image`), generated at build time by `build/share-cards.js`:
page type, title, one fact line (ranking, dates, author and date), the logo and the site's
four-colour slashes. Text is drawn with the fonts in `build/fonts/` (Rajdhani, Inter and
Anton, SIL Open Font License, licence files alongside), so cards look the same on any build
machine.

## Blog thumbnails

Blog posts without a photo get a designed thumbnail (`build/thumbnails.js`), used as the
post's cover, its card image and its share image: `/og/post-<slug>.jpg` for sharing and
`.webp` / `-640w.webp` for the site. Each game has its own colours and background lettering.

News stories get the same design as their card image (`/og/news-<id>.webp` and
`-640w.webp`). Their character is the one the title or summary names, an optional `"art"`
key on the story in `src/data/news.json`, or otherwise a fixed pick from the game's
characters (by publish hour). If a story's image is missing (the dev server, or a story
added after the last build), the card falls back to its drawn cover.

- **Guilty Gear -Strive-** posts show a character from Arc System Works' official fan kit
  (`art:` in the front matter, files in `build/fankit/ggst/`, list in `build/fan-art.js`),
  with "© ARC SYSTEM WORKS" on the image and a credit under the cover. The kit is for
  non-commercial use only, so while Ko-fi or Amazon affiliate links are switched on the
  kit is not used and posts show the original guitar motif instead. See
  `build/fankit/ggst/README.md` for the terms.
- **Tekken 8 and Street Fighter 6** posts can show official character art from Bandai
  Namco's and Capcom's own sites (`build/fankit/bandai/`, `capcom/`; Capcom's renders were
  saved by hand, as its site refuses automated downloads), credited with each publisher's
  notice. There is **no permission for these yet** (requests pending);
  `PENDING_PERMISSION_ART = false` in `build/fan-art.js` removes them all at once.
- **Fatal Fury:** no SNK art at all. SNK declined permission (1 Dec 2026); posts use the
  original motifs below, or Tekken 8's Reina where a post is about her in Fatal Fury.
- Posts without art use original motifs: a trophy for results, an arcade stick for gear
  and settings, a "NEW!" burst for releases and the mascot otherwise (`thumb:` in the
  front matter, or guessed from the title).

## Logo

The logo (a player tearing his hair out on the main stage after a K.O.) lives in
`build/brand.js` as plain SVG shapes, with the tagline "We whiffed so you don’t have to".
The header inlines it, and share cards draw it. After changing it, run
`node scripts/make-brand-assets.mjs` to regenerate `public/favicon.svg` (a simplified
version that reads at 16 px), the app icons in `public/icons/` and the default share image
`public/og-image.png`, then commit them. The wordmark uses Anton (Fontsource on the site,
`build/fonts/Anton-Regular.ttf` for generated images).
