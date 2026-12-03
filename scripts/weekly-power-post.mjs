#!/usr/bin/env node
/**
 * Weekly power rankings posts: one blog post per game, written straight from the power
 * rankings data (build/power-rankings.js), so every number is the data's own. No AI and no
 * guessing: the top 10, the biggest climbers and the new entries since the week before.
 *
 *   node scripts/weekly-power-post.mjs [--date YYYY-MM-DD] [--out content/blog]
 *
 * Run every Monday by .github/workflows/weekly-power-post.yml, which opens a pull request.
 * A game with fewer than MIN_RANKED ranked players gets no post that week.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { POWER_RANKINGS, playerByStartggId } from '../build/pages.js';
import { WINDOW_DAYS } from '../build/power-rankings.js';

const MIN_RANKED = 10;
const TOP = 10;

const arg = (name, fallback) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : fallback;
};
const date = arg('--date', new Date().toISOString().slice(0, 10));
const outDir = arg('--out', 'content/blog');

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const fmt = (iso) => dateFmt.format(new Date(`${iso}T00:00:00Z`));
const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  return `${n}${s[(n % 100 > 10 && n % 100 < 14) || n % 10 > 3 ? 0 : n % 10] ?? 'th'}`;
};
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Shorten at a word boundary, ending with "…" when cut. */
const clipWords = (s, max) =>
  s.length <= max
    ? s
    : `${s
        .slice(0, max - 1)
        .replace(/\s+\S*$/, '')
        .replace(/[,:;]$/, '')}…`;

/**
 * Player names stay plain: the blog's auto-linker links each first mention at build time,
 * only when the profile exists in that build. (A hand-written link to a profile that exists
 * with fresh start.gg data but not in the repo's saved data would fail CI.)
 */
const plainName = (r) => playerByStartggId(r.playerId)?.name ?? r.name;
const who = plainName;
const best = (r) => `${r.best.place === 1 ? 'won' : `${ordinal(r.best.place)} at`} ${r.best.name}`;

export function weeklyPost(game, pr, day = date) {
  const rows = pr.rows;
  if (rows.length < MIN_RANKED) return null;
  const top = rows.slice(0, TOP);
  const leader = rows[0];
  const climbers = rows
    .slice(0, 25)
    .filter((r) => r.previous !== null && r.previous - r.rank >= 3)
    .sort((a, b) => b.previous - b.rank - (a.previous - a.rank) || a.rank - b.rank)
    .slice(0, 3);
  const newcomers = rows
    .slice(0, 25)
    .filter((r) => r.previous === null)
    .slice(0, 3);
  const slug = `${game.id}-power-rankings-${day}`;
  // The full game name when it fits (titles get " | Whiffmania" added, 65 characters in all).
  // The game's full name (what people search for, and what the Bluesky hashtags match),
  // shortened only if the title would pass 65 characters ("Fatal Fury", then the code).
  const shortDay = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${day}T00:00:00Z`));
  const titleFor = (name) => `${name} power rankings, ${shortDay}: ${plainName(leader)} on top`;
  const title =
    [game.name, game.name.split(':')[0], game.short].map(titleFor).find((t) => t.length <= 65) ??
    titleFor(game.short);
  const changed =
    leader.previous === null
      ? 'is new at number one'
      : leader.previous === 1
        ? 'stays number one'
        : `climbs to number one from ${ordinal(leader.previous)}`;

  // A numbered list (the blog's Markdown has no tables).
  const moveText = (r) =>
    r.previous === null
      ? 'new'
      : r.previous === r.rank
        ? 'no change'
        : r.previous > r.rank
          ? `up ${r.previous - r.rank}`
          : `down ${r.rank - r.previous}`;
  const table = top
    .map(
      (r) =>
        `${r.rank}. **${who(r)}**${r.main ? ` (${r.main})` : ''}: ${r.points} points, ${best(r)} (${moveText(r)})`,
    )
    .join('\n');
  const climberLines = climbers.length
    ? climbers
        .map((r) => `- ${who(r)}: ${ordinal(r.previous)} → **${ordinal(r.rank)}** (${best(r)})`)
        .join('\n')
    : '- No one in the top 25 moved up three places or more this week.';
  const newLines = newcomers.length
    ? newcomers.map((r) => `- ${who(r)} enters at **${ordinal(r.rank)}** (${best(r)})`).join('\n')
    : '- No new players in the top 25 this week.';

  const description = clipWords(
    `${plainName(leader)} ${changed} in our ${game.name} power rankings for the week of ${fmt(day)}: the top 10, biggest climbers and new entries, from offline results.`,
    160,
  );

  const md = `---
title: ${title}
description: ${description}
publishedAt: ${day}T08:00:00Z
game: ${game.id}
author: Whiffmania Staff
thumb: results
sources:
  - Whiffmania: ${game.name} power rankings | https://whiffmania.com/power-rankings/${game.id}/
  - start.gg: tournament results | https://www.start.gg/
---

**${plainName(leader)}** ${changed} in our **${game.name} power rankings** this week with **${leader.points} points**, having ${best(leader)}. The rankings cover offline results from **${fmt(pr.since)} to ${fmt(pr.until)}**, and ${plural(pr.total, 'player')} are ranked.

## Key facts

- **Number one:** ${plainName(leader)} (${leader.points} points)
- **Ranked players:** ${pr.total}
- **Results counted:** offline events from ${fmt(pr.since)} to ${fmt(pr.until)}
- **Movement:** compared with the rankings one week earlier

## Who is in the top 10?

Points, best result in the period, and movement since last week:

${table}

The full top 25, with links to every result, is on the [${game.name} power rankings](/power-rankings/${game.id}/) page.

## Who climbed the most this week?

${climberLines}

## Who is new in the top 25?

${newLines}

## How are the power rankings worked out?

Every offline finish in the last ${WINDOW_DAYS} days earns placement points (100 for a win down to 1 for a top 33), multiplied by the size of the event, and championship events count extra. Results come from start.gg and our hand-checked [brackets](/brackets/). For which characters are winning, see the [${game.short} tier list](/tier-list/${game.id}/).

## Frequently asked questions

### Who is the best ${game.name} player right now?

On offline results from the last ${WINDOW_DAYS} days, ${plainName(leader)} is number one in our power rankings with ${leader.points} points.

### How often do the power rankings change?

They update every day as new results come in, and this post compares them with one week earlier.
`;
  return { slug, md };
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('scripts/weekly-power-post.mjs')) {
  mkdirSync(outDir, { recursive: true });
  let n = 0;
  for (const { game, pr } of POWER_RANKINGS) {
    const post = weeklyPost(game, pr);
    if (!post) {
      console.log(`${game.short}: only ${pr.rows.length} ranked players, no post`);
      continue;
    }
    const file = join(outDir, `${post.slug}.md`);
    if (existsSync(file)) {
      console.log(`${game.short}: ${file} already exists, skipped`);
      continue;
    }
    writeFileSync(file, post.md);
    console.log(`${game.short}: wrote ${file}`);
    n++;
  }
  console.log(`${n} post(s) written`);
}
