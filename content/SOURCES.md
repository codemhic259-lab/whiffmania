# Where to look for news (for the daily routines)

Read this before researching. It lists where news shows up first and how far each source
can be trusted. The editorial rules in `README.md` and `content/blog/_GUIDE.md` still apply:
every published fact needs an https source you can link.

## 1. Official sites and outlets (citable)

- Publishers: tekken.com, bandainamcoent.com, tekken-esports.bn-ent.net (TWT leaderboard),
  streetfighter.com, sf.esports.capcom.com, streetfighterleague.com, capcom-games.com,
  snk-corp.co.jp, guiltygear.com, arcsystemworks.jp. Capcom's sites often refuse
  automated requests (403); never try to get around that, use another source.
- Outlets: EventHubs, Dexerto, Shacknews, Saiga NAK, esports.gg, Gematsu, Insider Gaming,
  Liquipedia, evo.gg, start.gg.

## 2. Official YouTube channels (citable for what the video itself shows)

Each channel has a feed of its latest videos (title, link, publish time). Fetch:
`https://www.youtube.com/feeds/videos.xml?channel_id=<id>`

| Channel                | Game / circuit            | Channel id               |
| ---------------------- | ------------------------- | ------------------------ |
| Bandai Namco Esports   | Tekken World Tour         | UCKHx_yf3dI2ajWAjXRJ_9Rw |
| TEKKEN                 | Tekken 8 trailers, news   | UCUYfswqRDiiVsTOtpH0e8rw |
| Bandai Namco America   | Tekken 8 trailers         | UC_ntXHv-XdKCD7CPynVvnQw |
| Street Fighter         | Street Fighter 6          | UCVg9nCmmfIyP4QcGOnZZ9Qg |
| Capcom Fighters        | Capcom Pro Tour, SFL      | UCPGuorlvarThSlwJpyTHOmQ |
| SNK Official           | Fatal Fury, SNK esports   | UCI-Q7uYhRVMxyrmcZRf0Egg |
| Arc System Works Japan | Guilty Gear -Strive-, AWT | UClqUSY9SshvuFja6yNXp4nQ |
| EVO                    | Evo events                | UCFwzOXPZKE6aH3fAU0d2Cyg |

- A new trailer or reveal video is an official announcement: cite the video (its URL)
  for what its title and description state.
- Tournament match videos (e.g. "Crescent (Clive) vs AK (Shaheen) - TWT 2026: TGU 2026 -
  Losers Round 1") show who played, the round and the characters as the title gives them.
  Use them to confirm matchups and characters, never to invent scores.
- Never quote speech from a video: transcripts can't be checked. Quote players only from
  written sources.

## 3. Reddit (leads only, never a source)

Fan communities often post news first and link the original announcement or player post.
Read the day's top posts as RSS, at most once per subreddit per run (Reddit answers 429
when asked too often; if it does, skip Reddit for that run):

- `https://www.reddit.com/r/Tekken/top/.rss?t=day`
- `https://www.reddit.com/r/StreetFighter/top/.rss?t=day`
- `https://www.reddit.com/r/Guiltygear/top/.rss?t=day`
- `https://www.reddit.com/r/Fighters/top/.rss?t=day` (all games, including Fatal Fury)

Use a Reddit post only to find a story. Follow its link to the official page or a
reputable outlet and cite that; if nothing citable confirms it, leave it out.

## 4. Player comments and quotes

- Quote a player only word for word, from a written source you link: an outlet's
  interview or article, or an outlet that quotes the player's own post (attribute both:
  "he wrote on X, as quoted by EventHubs").
- Answers players give Whiffmania directly are added by the site owner to
  `src/data/interviews.json` with `"source": { "name": "Whiffmania interview", "url":
"<the player's profile URL>" }` and the date the player answered. Use them like any
  other quote, linking to the player's profile page. Never write one yourself.
