import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { currentStamp, savedStamps } from '../tools/stamp.mjs';

test('files.js and sw.js are stamped for the current files (run `npm run stamp`)', () => {
  const stamp = currentStamp();
  assert.deepEqual(savedStamps(), [stamp, stamp]);
});

test('the app identity comes from its own folder, not the whole site', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url)));
  const start = new URL(manifest.start_url, 'https://example.com/games/manifest.webmanifest');
  // Browsers resolve an explicit id against the site root, and fall back to start_url without one.
  const id = manifest.id === undefined ? start : new URL(manifest.id, start.origin);
  assert.equal(id.href, 'https://example.com/games/');
});
