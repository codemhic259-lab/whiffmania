import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { execPath } from 'node:process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  buildManifest,
  diffManifests,
  MANIFEST_NAME,
  readManifest,
  skipped,
} from '../scripts/deploy-diff.mjs';
import { finishedBrackets } from '../scripts/startgg/events.js';

const dirs = [];
const tmp = () => {
  const d = mkdtempSync(join(tmpdir(), 'deploy-diff-'));
  dirs.push(d);
  return d;
};
const put = (dir, path, text) => {
  mkdirSync(join(dir, path, '..'), { recursive: true });
  writeFileSync(join(dir, path), text);
};
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('deploy diff', () => {
  it('hashes every uploaded file and leaves out the ones the deploy never touches', () => {
    const d = tmp();
    put(d, 'index.html', 'home');
    put(d, 'blog/a/index.html', 'a');
    put(d, '_headers', 'x');
    put(d, '.well-known/mcp/server-card.json', '{}');
    put(d, 'indexnow-pending.json', '[]');
    put(d, MANIFEST_NAME, '{}');
    expect(Object.keys(buildManifest(d).files)).toEqual(['blog/a/index.html', 'index.html']);
    expect(skipped('.well-known/acme')).toBe(true);
    expect(skipped('assets/app.js')).toBe(false);
  });

  it('uploads new and changed files, hashed assets first, and deletes removed ones', () => {
    const prev = { version: 1, files: { 'index.html': '1', 'old.html': '2', 'same.html': '3' } };
    const next = {
      version: 1,
      files: { 'index.html': '9', 'same.html': '3', 'assets/app-abc.js': '4', 'new.html': '5' },
    };
    expect(diffManifests(prev, next)).toEqual({
      upload: ['assets/app-abc.js', 'index.html', 'new.html'],
      remove: ['old.html'],
    });
  });

  it('rejects a missing or foreign manifest', () => {
    const d = tmp();
    expect(readManifest(join(d, 'nope.json'))).toBeNull();
    put(d, 'bad.json', '<html>');
    expect(readManifest(join(d, 'bad.json'))).toBeNull();
    put(d, 'other.json', '{"files":{}}');
    expect(readManifest(join(d, 'other.json'))).toBeNull();
  });

  it('stages only the changed files and exits 3 when there is no previous manifest', () => {
    const dist = tmp();
    const out = tmp();
    put(dist, 'index.html', 'home');
    put(dist, 'blog/a/index.html', 'a');
    const script = join(import.meta.dirname, '../scripts/deploy-diff.mjs');
    const run = (prev) => {
      try {
        execFileSync(execPath, [script, dist, prev, out], { stdio: 'pipe' });
        return 0;
      } catch (e) {
        return e.status;
      }
    };
    expect(run(join(out, 'none.json'))).toBe(3);
    const first = readFileSync(join(out, 'manifest.json'), 'utf8');
    put(dist, 'blog/a/index.html', 'changed');
    writeFileSync(join(out, 'prev.json'), first);
    expect(run(join(out, 'prev.json'))).toBe(0);
    expect(readFileSync(join(out, 'upload/blog/a/index.html'), 'utf8')).toBe('changed');
    expect(() => readFileSync(join(out, 'upload/index.html'))).toThrow();
    expect(readFileSync(join(out, 'remove.txt'), 'utf8')).toBe('');
  });
});

describe('reusing finished brackets', () => {
  const entry = { id: 'b-x', game: 'tekken-8', slug: 'tournament/x/event/t8', tier: 'Major' };
  const bracket = (over) => ({
    id: 'b-x',
    game: 'tekken-8',
    tier: 'Major',
    event: 'X',
    sortDate: '2026-11-01',
    source: { url: 'https://www.start.gg/tournament/x/event/t8' },
    placements: [{ place: '1', player: 'A' }],
    ...over,
  });
  const now = new Date('2026-12-07T00:00:00Z');

  it('reuses a finished event a week or more old', () => {
    expect(finishedBrackets([bracket()], [entry], now).get('b-x')).toEqual(bracket());
  });

  it('fetches again when recent, in progress, empty or configured differently', () => {
    const none = (b, e = entry) => finishedBrackets([b], [e], now).size;
    expect(none(bracket({ sortDate: '2026-12-03' }))).toBe(0);
    expect(none(bracket({ inProgress: true }))).toBe(0);
    expect(none(bracket({ placements: [] }))).toBe(0);
    expect(none(bracket(), { ...entry, slug: 'tournament/y/event/t8' })).toBe(0);
    expect(none(bracket(), { ...entry, tier: 'Premier' })).toBe(0);
    expect(none(bracket(), { ...entry, name: 'Renamed' })).toBe(0);
    expect(finishedBrackets(null, [entry], now).size).toBe(0);
  });
});
