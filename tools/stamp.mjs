// Writes a content hash into files.js and sw.js so phones fetch a new copy when anything changes.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const at = (f) => new URL(`../${f}`, import.meta.url);
const read = (f) => readFileSync(at(f), 'utf8');
const STAMPED = [
  ['files.js', /(self\.VERSION = ')(.*)(';)/],
  ['sw.js', /(const STAMP = ')(.*)(';)/],
];

export function currentStamp() {
  const sources = STAMPED.map(([f, line]) => read(f).replace(line, ''));
  const h = createHash('sha256');
  sources.forEach((s) => h.update(s));
  for (const [, name] of sources[0].matchAll(/^ {2}'(.+)',$/gm)) {
    if (name !== 'files.js') h.update(name).update(readFileSync(at(name === './' ? 'index.html' : name)));
  }
  return h.digest('hex').slice(0, 10);
}

export const savedStamps = () => STAMPED.map(([f, line]) => read(f).match(line)[2]);

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const stamp = currentStamp();
  for (const [f, line] of STAMPED) writeFileSync(at(f), read(f).replace(line, (_, before, old, after) => before + stamp + after));
  console.log(`Stamped ${stamp}`);
}
