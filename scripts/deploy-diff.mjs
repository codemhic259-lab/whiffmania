#!/usr/bin/env node
/**
 * Upload only what changed: the Hostinger deploy used to mirror all of dist/ over FTP, and
 * because every build gives every file a new timestamp, lftp re-uploaded all ~900 files
 * each time (about 15 minutes of GitHub Actions per deploy).
 *
 *   node scripts/deploy-diff.mjs <dist> <previous manifest> <out dir>
 *
 * Hashes every file in <dist> (minus the ones the deploy never uploads) into
 * <out dir>/manifest.json, compares it with <previous manifest> (the copy on the server
 * from the last deploy) and writes:
 *   <out dir>/upload/   copies of the new and changed files, in their folders
 *   <out dir>/remove.txt the files the build no longer has, one per line
 * Exits 3, with the manifest still written, when the previous manifest is missing or
 * unreadable: the deploy then mirrors everything once, as before.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

export const MANIFEST_NAME = '.deploy-manifest.json';

/** Files the FTP deploy leaves alone (see deploy.yml): host and IndexNow files, .well-known. */
export const skipped = (path) =>
  path === '_headers' ||
  path === '_redirects' ||
  path === 'indexnow-pending.json' ||
  path === MANIFEST_NAME ||
  path.startsWith('.well-known/');

/** Every file under dir, as forward-slash paths relative to it. */
export function listFiles(dir) {
  return readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((d) => d.isFile())
    .map((d) =>
      relative(dir, join(d.parentPath ?? d.path, d.name))
        .split(sep)
        .join('/'),
    )
    .sort();
}

/** { path: sha256 } for the files of dir the deploy uploads. */
export function buildManifest(dir) {
  const files = {};
  for (const path of listFiles(dir)) {
    if (skipped(path)) continue;
    files[path] = createHash('sha256')
      .update(readFileSync(join(dir, path)))
      .digest('hex');
  }
  return { version: 1, files };
}

/** What to upload (new or changed, hashed /assets/ first) and what to delete. */
export function diffManifests(previous, next) {
  const old = previous?.files ?? {};
  const upload = Object.keys(next.files)
    .filter((p) => old[p] !== next.files[p])
    .sort((a, b) => Number(!a.startsWith('assets/')) - Number(!b.startsWith('assets/')));
  const remove = Object.keys(old)
    .filter((p) => !(p in next.files) && !skipped(p))
    .sort();
  return { upload, remove };
}

/** The previous manifest, or null when it is missing or not one of ours. */
export function readManifest(path) {
  try {
    const m = JSON.parse(readFileSync(path, 'utf8'));
    return m?.version === 1 && m.files && typeof m.files === 'object' ? m : null;
  } catch {
    return null;
  }
}

function main([dist, previousPath, out]) {
  if (!dist || !previousPath || !out) {
    console.error('Usage: node scripts/deploy-diff.mjs <dist> <previous manifest> <out dir>');
    process.exit(2);
  }
  const next = buildManifest(dist);
  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, 'manifest.json'), JSON.stringify(next));
  const previous = readManifest(previousPath);
  if (!previous) {
    console.log(`No previous manifest: full upload of ${Object.keys(next.files).length} files.`);
    process.exit(3);
  }
  const { upload, remove } = diffManifests(previous, next);
  for (const path of upload) {
    const to = join(out, 'upload', path);
    mkdirSync(dirname(to), { recursive: true });
    copyFileSync(join(dist, path), to);
  }
  mkdirSync(join(out, 'upload'), { recursive: true });
  writeFileSync(join(out, 'remove.txt'), remove.map((p) => `${p}\n`).join(''));
  console.log(`${upload.length} files to upload, ${remove.length} to delete.`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
