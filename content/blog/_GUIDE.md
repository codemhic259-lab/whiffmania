# Whiffmania blog: writing guide

This file is the standard for every post in `content/blog/` (files starting with `_` are
not published). The daily blog routine follows it, and so should anyone writing by hand.
The README's "Blog" section has the front matter format.

## 1. How many posts: one per game every day, more during a tournament

The site publishes **one post per game every day** (four a day while it covers four
games). Each game's post is its best news topic from the last ~7 days; when a game has no
news, its post is an evergreen explainer for that game (see "Quiet days" below).

**Tournament days:** while a game has a major event running or just finished (a world
finals, an Evo, a Master+/Premier/major circuit stop, or another event in
`src/data/showdowns.json` with roughly 200+ entrants or a big prize pool), that game may get
**up to three posts** that day, each on a different subject, for example: the day's
results and top 8, a preview of what's left (bracket, who's still in, schedule and how to
watch), and a storyline (an upset, a player's run, what the result means for the points
race). Every one still needs its own sourced facts; never split one story into three thin
posts.

Quality still comes first: if a game has neither a sourced news topic nor an explainer you
can source from official pages today, skip that game rather than publish filler.

A post needs a **genuine, sourced topic** from the last ~7 days, or a clearly useful
evergreen explainer. Good topics:

- a result (who won, the top 8, the upsets, what it means for the points race)
- an announcement (DLC character, season, patch, collaboration, event, venue, format)
- an upcoming event preview (dates, format, prize pool, who's qualified, how to watch)
- the points race at a turning point (who's in, who's out, what each player needs)
- a player storyline backed by data (form, career milestones from our player pages)
- an explainer fans actually search for ("How does TWT qualification work?")

Never pad, never repeat a post we already have: check `content/blog/` for the same
subject first. A follow-up is fine when there is new information, and it must say what
changed.

### Quiet days: an evergreen explainer for that game

When a game has no genuine news topic today, its post is an evergreen explainer for that
game. Pick it from that game's section of `content/blog/_EVERGREEN.md`. Other good
evergreen subjects: a player spotlight built from our own player pages (career record,
titles, head-to-heads, with start.gg as the source), or a guide to an upcoming event.
Whenever you use a backlog topic, add at least one new, sourceable idea to the same game's
section so the list never runs dry.

- It must answer a question fans search for, and stay true for months. Anything that can
  change (points, rosters, schedules) gets an "as of" date.
- Source it from official pages first: the publisher's site, the game's official guide,
  official tour rules. Fan wikis and outlets can support, not replace, an official source.
- Never repeat a subject an existing post covers. News always wins for that game: write
  the explainer only when the game has no news topic today.
- Use the normal structure (section 3). The title is the question or a direct answer to
  it, such as "Tekken 8 Heat system explained: Heat Burst, Heat Smash and more".
- Player spotlights: a player page has two results tables, our hand-checked "Top-8
  placements" and start.gg's "Career top-8 finishes". They overlap. The same game, the
  same place and dates a day or two apart is one finish, even if the names differ
  (start.gg's "TGU 2026" is Thaiger Uppercut 2026). List it once, under the full name.

## 2. Facts

- Research with `content/SOURCES.md`: official sites and outlets, the official YouTube
  channel feeds (new videos and announcements) and Reddit (leads only, never cited).
- Every fact comes from a source listed in `sources:` (https only; official sites first,
  then reputable outlets: EventHubs, Dexerto, Shacknews, Saiga NAK, esports.gg, Gematsu,
  Liquipedia, start.gg). Never invent or estimate scores, dates, prize money, quotes,
  teams or countries. If sources disagree, say so or leave it out.
- Quotes are verbatim and attributed, and only from a source you can link.
- Prefer facts already on the site (rankings, brackets, player pages) and link to them.
- Dates are absolute ("14 January 2027"), never "next week". When a source gives a time
  zone, keep it and say what that means elsewhere ("3:00 p.m. PST, 12 November in Asia").
  Don't add a time the source doesn't give.
- Standings and top 8s: use a bullet list with explicit places (`- **5th (tied):** …`),
  never a numbered list. Numbered lists renumber, so tied places would show wrongly.
- Say only what the source says: no extra details, counts ("second collaboration") or
  versions that aren't in it. Attribute claims a source quotes from someone else
  ("he called it his first win, in a post quoted by EventHubs").

## 3. Structure (SEO, AEO and GEO)

Search engines rank it, answer engines (Google AI Overviews, Bing, Perplexity, ChatGPT)
quote it. Both reward the same thing: a clear answer, early, with evidence.

1. **Title** (≤ 65 characters, counted including spaces; tests/blog.test.js fails above 65): the topic plus the game name and the key fact or
   question, e.g. "Tekken 8 Roger Jr. release date and season 3 roadmap". Write it in
   the words fans type into Google, not the official styling: "Guilty Gear Strive Season
   5 characters" (what people search), not "Guilty Gear -Strive- Season Pass 5". Use
   short names searchers use ("SF6", "CotW") when the full name doesn't fit. Put the main
   search phrase first. Buying guides and "best …" lists end with the year, e.g. "(2026)".
2. **description** (140–160 characters): a complete one-sentence answer with the key
   fact in it (the date, the winner, the price), so a searcher gets the answer and a
   reason to click. It is the search snippet and the card text.
3. **Opening paragraph: answer first.** Two or three sentences that fully answer the
   main question (who / what / when / where), with the key numbers in **bold**. An
   answer engine should be able to quote this paragraph alone.
4. **"## Key facts"**: a short bullet list (dates, venue, prize pool, format, players).
5. **Body**: 3–5 `##` sections whose headings are the questions people search
   ("## When is …?", "## Who has qualified?", "## How to watch"). Short paragraphs,
   lists where they help. Include context only we provide: links to the player pages,
   points races, brackets and game hubs on this site.
6. **"## Frequently asked questions"**: 3–5 `### Question?` headings, each followed by
   a one- to three-sentence self-contained answer. These become FAQPage structured data.
7. Length: 500–900 words. Longer only when the facts need it.

## 4. Style

- Plain, friendly English for fans; explain jargon once ("Last Chance Qualifier (LCQ)").
- Our own words throughout; never copy sentences from sources.
- Names exactly as the official source writes them (gamer tags, characters, events).
- No hype words without facts ("insane", "massive"), no clickbait, no emojis.
- Neutral on players and teams; we report, we don't take sides.

## 5. Links

- Internal: `/players/<slug>/` (only slugs that exist), `/games/<game-id>/`,
  `/rankings/`, `/events/`, `/brackets/`, `/results/`, other posts `/blog/<slug>/`.
  The tests fail on internal links to pages that don't exist.
- External: https only, to the sources.
- Every new post links to 2–3 related posts on the site, and the most-searched related
  post (the season roster, the release-date post, the event guide) gets a link from the new
  post near the top. When a post becomes a big search page (Search Console), add
  `pin: true` to its front matter so it stays first in its game hub's blog section.
  To show a post first in the homepage's "From the blog" section, add `featured: true`
  (the newest featured post wins).
- When news lands on a topic that already has a post (a reveal, a release, a result),
  update that post (new title if the answer changed, `updatedAt`, answer-first opening)
  instead of only writing a new one, and link the two. Keep its file name and URL.

## 6. Front matter checklist

- File name = slug: lowercase-words-with-dashes, includes the game and topic
  (e.g. `tekken-8-roger-jr-release-season-3.md`). Never reuse an existing slug.
- `title`, `description`, `publishedAt` (current UTC time), `game` (a games.json id),
  `author: C0de`, `sources:` (every source used, `Name | https://…`).
- Optional `updatedAt` when revising an existing post.
- Photos only if openly licensed or official press-kit material with permission, saved
  as WebP (see the README). Otherwise leave the image fields out; the post gets a
  generated thumbnail (cover, card and share image) in its game's colours.
- Thumbnail art: add `art:` with an official character from the list in
  `build/fan-art.js` that fits the post (a character it discusses, the character a winner
  used, or a DLC it covers), and avoid repeating the character of the newest post for the
  same game. Guilty Gear -Strive-: `ggst-sol`, `ggst-ky`, `ggst-may`, `ggst-ramlethal`,
  `ggst-nagoriyuki`, `ggst-giovanna`, `ggst-i-no`, `ggst-bridget`, `ggst-asuka`. Tekken 8:
  `tekken-jin`, `tekken-kazuya`, `tekken-king`, `tekken-paul`, `tekken-roger-jr`. Fatal
  Fury: NO SNK art exists or may be used (SNK declined permission); use guest
  `tekken-reina` only for posts about Reina in Fatal Fury (guests are listed in
  `GUEST_ART`), otherwise leave `art` out and pick a `thumb:`. Street Fighter 6: `sf6-ryu`,
  `sf6-ken`, `sf6-luke`, `sf6-chun-li`, `sf6-cammy`, `sf6-juri`, `sf6-akuma`, `sf6-m-bison`.
  Only claim a player used a character if a source says so. Never add art files or use
  art from any other source; the site owner adds new art.
- Thumbnail motif, other games: optional `thumb:` = `results` (trophy: wins, results),
  `gear` (arcade stick: controllers, settings), `release` ("NEW!" burst: launches, DLC)
  or `mascot` (everything else). Leave it out to let the build pick from the title.
  Fatal Fury posts default to `wolf` (an original howling wolf at a full moon) instead of
  `mascot`; results, gear and release posts still get their own motifs.
