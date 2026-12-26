// Pure game logic. Two phones never talk to each other: each one builds the
// same round from the same code, so everything here must be deterministic.
import { PAIRS } from './words.js';

const PUZZLE_VERSION = 1; // bump if puzzle generation changes

export function hash(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

// Integer-only generator (mulberry32); below(n) returns 0..n-1.
export function random(seedText) {
  let a = hash(seedText);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return (t ^ (t >>> 14)) >>> 0;
  };
  const below = (n) => next() % n;
  const shuffle = (list) => {
    const out = [...list];
    for (let i = out.length - 1; i > 0; i--) {
      const j = below(i + 1);
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  };
  return { below, shuffle };
}

// Two phones holding different word lists or puzzle rules must not look in sync.
export const CONTENT = hash(JSON.stringify(PAIRS) + PUZZLE_VERSION).toString(36);

export const cleanCode = (raw) => raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);

// O/0 and I/1 are easy to mishear across an armrest, so they count as equal.
export const seedOf = (code) => cleanCode(code).replace(/O/g, '0').replace(/I/g, '1');

export function randomCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => letters[b % letters.length]).join('');
}

// Four rings, each with a colour above and below the seam, plus a number.
export function emblem(seed, place) {
  const r = random(`emblem|${CONTENT}|${seed}|${place}`);
  return {
    rings: Array.from({ length: 4 }, () => [r.below(5), r.below(5)]),
    number: 10 + r.below(90),
  };
}

export function sameRound(seed, round) {
  const lap = Math.floor(round / PAIRS.length);
  const order = random(`pairs|${seed}|${lap}`).shuffle(PAIRS.map((_, i) => i));
  const r = random(`same|${seed}|${round}`);
  const [a, b] = r.shuffle(PAIRS[order[round % PAIRS.length]]);
  const same = r.below(2) === 0;
  return { left: a, right: same ? a : b, same, starts: r.below(2) === 0 ? 'left' : 'right' };
}

// 6x6 sudoku: rows, columns and 2-row by 3-column boxes each hold 1-6.
const SIZE = 6;
const boxOf = (i) => Math.floor(Math.floor(i / SIZE) / 2) * 2 + Math.floor((i % SIZE) / 3);
export const PEERS = Array.from({ length: 36 }, (_, i) =>
  Array.from({ length: 36 }, (_, j) => j).filter(
    (j) => j !== i && (j % SIZE === i % SIZE || Math.floor(j / SIZE) === Math.floor(i / SIZE) || boxOf(j) === boxOf(i))));

const options = (cells, i) => [1, 2, 3, 4, 5, 6].filter((n) => !PEERS[i].some((p) => cells[p] === n));

// Visits solutions until visit() returns true.
function search(cells, visit, order = (x) => x) {
  let best = -1;
  let bestOptions = null;
  for (let i = 0; i < 36; i++) {
    if (cells[i]) continue;
    const o = options(cells, i);
    if (!bestOptions || o.length < bestOptions.length) { best = i; bestOptions = o; }
  }
  if (best < 0) return visit(cells);
  for (const n of order(bestOptions)) {
    cells[best] = n;
    if (search(cells, visit, order)) return true;
    cells[best] = 0;
  }
  return false;
}

export function countSolutions(givens, limit = 2) {
  let count = 0;
  search([...givens], () => ++count >= limit);
  return count;
}

export function puzzle(seed, round, turn = 0) {
  const r = random(`race|${seed}|${round}|${turn}`);
  const solution = Array(36).fill(0);
  search(solution, () => true, r.shuffle);
  const givens = [...solution];
  let left = 36;
  for (const i of r.shuffle(givens.map((_, k) => k))) {
    if (left <= 13) break;
    const kept = givens[i];
    givens[i] = 0;
    if (countSolutions(givens) === 1) left--;
    else givens[i] = kept;
  }
  return { givens, solution };
}

export const conflicts = (cells) =>
  new Set(cells.flatMap((n, i) => (n && PEERS[i].some((p) => cells[p] === n) ? [i] : [])));

export const isSolved = (cells) => cells.every(Boolean) && conflicts(cells).size === 0;

export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}
