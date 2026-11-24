/**
 * Finds freely licensed photos of profiled players on Wikimedia Commons, for review.
 * Runs in GitHub Actions (.github/workflows/player-photos.yml); nothing is added to the
 * site automatically: a person checks each candidate shows the right player, then adds
 * it to src/data/players.json with its credit and licence.
 *
 * 1. Players: every "Player" entry in the live site's search index.
 * 2. Candidates: files in Commons' "Fighting game players" category tree, plus a Commons
 *    search for each player's name together with fighting-game words.
 * 3. Keeps only free licences (public domain, CC0, CC BY, CC BY-SA) whose file name,
 *    category or description names the player, and downloads a preview of each.
 *
 * Output: photo-candidates/report.json and photo-candidates/<n>.jpg previews.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const API = 'https://commons.wikimedia.org/w/api.php';
// Wikimedia asks automated clients to identify themselves.
const UA = 'FGCPlayerPhotoFinder/1.0 (GitHub Actions; fan-site photo licence check)';
const OUT = 'photo-candidates';
const ROOT_CATEGORY = 'Category:Fighting game players';
const CONTEXT =
  '(Tekken OR "Street Fighter" OR "Guilty Gear" OR "Fatal Fury" OR Evo OR esports OR "Capcom Cup" OR "fighting game" OR "King of Fighters" OR fgc)';
const FREE = /^(public domain|pd\b|cc0|cc[- ]by(-sa)?[- ]\d)/i;

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (html) =>
  String(html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

async function api(params) {
  for (let attempt = 0; attempt < 5; attempt++) {
    await wait(1000);
    const res = await fetch(`${API}?${new URLSearchParams({ format: 'json', ...params })}`, {
      headers: { 'User-Agent': UA },
    });
    if (res.status === 429 || res.status >= 500) {
      await wait(10000 * (attempt + 1));
      continue;
    }
    return res.json();
  }
  throw new Error(`Commons API failed for ${JSON.stringify(params)}`);
}

async function categoryMembers(title, depth = 2, seen = new Set()) {
  if (seen.has(title) || depth < 0) return [];
  seen.add(title);
  const files = [];
  let cont = {};
  do {
    const r = await api({
      action: 'query',
      list: 'categorymembers',
      cmtitle: title,
      cmtype: 'file|subcat',
      cmlimit: '500',
      ...cont,
    });
    for (const m of r.query?.categorymembers ?? []) {
      if (m.ns === 14) files.push(...(await categoryMembers(m.title, depth - 1, seen)));
      else if (m.ns === 6) files.push({ file: m.title, category: title });
    }
    cont = r.continue ?? null;
  } while (cont);
  return files;
}

async function main() {
  const site = JSON.parse(readFileSync('package.json', 'utf8')).homepage;
  const index = await (await fetch(`${site}/search-index.json`)).json();
  const players = index
    .filter((e) => e.k === 'Player')
    .map((e) => ({ name: e.t, slug: e.u.split('/')[2], game: e.g }));
  console.log(`${players.length} players`);

  // Candidate files: the category tree, then a name search per player.
  const candidates = new Map();
  for (const c of await categoryMembers(ROOT_CATEGORY)) candidates.set(c.file, c);
  console.log(`${candidates.size} files in ${ROOT_CATEGORY}`);
  for (const p of players) {
    if (p.name.length < 3) continue;
    const r = await api({
      action: 'query',
      list: 'search',
      srnamespace: '6',
      srlimit: '20',
      srsearch: `"${p.name.replace(/"/g, '')}" ${CONTEXT}`,
    });
    for (const s of r.query?.search ?? []) {
      if (!candidates.has(s.title)) candidates.set(s.title, { file: s.title, search: p.slug });
    }
  }
  const titles = [...candidates.keys()].filter((t) => /\.(jpe?g|png|webp|tiff?)$/i.test(t));
  console.log(`${titles.length} image files to check`);

  // Licence, author and description, 50 files per request.
  const info = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const r = await api({
      action: 'query',
      prop: 'imageinfo',
      iiprop: 'url|size|extmetadata',
      iiurlwidth: '640',
      titles: titles.slice(i, i + 50).join('|'),
    });
    for (const page of Object.values(r.query?.pages ?? {})) {
      const ii = page.imageinfo?.[0];
      if (ii) info.set(page.title, ii);
    }
  }

  // Match each free file to the players it names.
  const words = (s) =>
    ` ${String(s)
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
  const report = [];
  mkdirSync(OUT, { recursive: true });
  for (const [title, ii] of info) {
    const m = ii.extmetadata ?? {};
    const license = strip(m.LicenseShortName?.value);
    if (!FREE.test(license) || /\b(nc|nd)\b/i.test(license)) continue;
    const c = candidates.get(title);
    const description = strip(m.ImageDescription?.value).slice(0, 400);
    const haystack = words(
      `${title} ${c.category ?? ''} ${description} ${strip(m.Categories?.value)}`,
    );
    const matches = players.filter((p) => p.name.length >= 3 && haystack.includes(words(p.name)));
    if (!matches.length) continue;
    const n = report.length + 1;
    const preview = `${n}.jpg`;
    try {
      const img = await fetch(ii.thumburl, { headers: { 'User-Agent': UA } });
      writeFileSync(join(OUT, preview), Buffer.from(await img.arrayBuffer()));
    } catch (err) {
      console.warn(`preview failed for ${title}: ${err.message}`);
    }
    report.push({
      n,
      preview,
      players: matches.map((p) => p.slug),
      file: title,
      page: ii.descriptionurl,
      license,
      licenseUrl: m.LicenseUrl?.value ?? null,
      artist: strip(m.Artist?.value),
      credit: strip(m.Credit?.value).slice(0, 200),
      description,
      category: c.category ?? null,
      width: ii.width,
      height: ii.height,
      original: ii.url,
    });
  }
  writeFileSync(join(OUT, 'report.json'), `${JSON.stringify(report, null, 1)}\n`);
  console.log(`${report.length} free-licence candidates naming a profiled player`);
  for (const r of report) console.log(`#${r.n} ${r.players.join(',')} | ${r.license} | ${r.file}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
