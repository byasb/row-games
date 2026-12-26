import test from 'node:test';
import assert from 'node:assert/strict';
import { PAIRS } from '../js/words.js';
import { cleanCode, seedOf, emblem, sameRound, puzzle, countSolutions, isSolved, conflicts, clock } from '../js/core.js';

test('codes typed differently still match', () => {
  assert.equal(cleanCode(' ua-212 '), 'UA212');
  assert.equal(seedOf('uaO1'), seedOf('UA0I'));
  assert.notEqual(seedOf('UA212'), seedOf('UA213'));
});

test('word pairs are well formed and unique', () => {
  assert.ok(PAIRS.length >= 100);
  for (const p of PAIRS) assert.ok(p.length === 2 && p[0] && p[1] && p[0] !== p[1], String(p));
  assert.equal(new Set(PAIRS.map((p) => [...p].sort().join())).size, PAIRS.length);
});

test('same round is identical when rebuilt, and the flag matches the words', () => {
  for (let i = 0; i < 300; i++) {
    const r = sameRound('UA212', i);
    assert.deepEqual(r, sameRound('UA212', i));
    assert.equal(r.same, r.left === r.right);
  }
});

test('no pair repeats until every pair has been used', () => {
  const pairFor = (w) => PAIRS.findIndex((p) => p.includes(w));
  const seen = PAIRS.map((_, i) => pairFor(sameRound('X', i).left));
  assert.equal(new Set(seen).size, PAIRS.length);
});

test('same/different and who starts are both roughly fair', () => {
  let same = 0;
  let left = 0;
  for (let i = 0; i < 4000; i++) {
    const r = sameRound(`C${i}`, i % 7);
    same += r.same;
    left += r.starts === 'left';
  }
  for (const n of [same, left]) assert.ok(n > 1850 && n < 2150, `${n} of 4000`);
});

test('every puzzle has exactly one solution and is repeatable', () => {
  for (let i = 0; i < 200; i++) {
    const p = puzzle(`S${i % 9}`, i);
    assert.equal(countSolutions(p.givens), 1);
    assert.ok(isSolved(p.solution));
    assert.ok(p.givens.every((n, k) => !n || n === p.solution[k]));
    const clues = p.givens.filter(Boolean).length;
    assert.ok(clues >= 13 && clues <= 16, `${clues} clues`);
  }
  assert.deepEqual(puzzle('UA212', 3), puzzle('UA212', 3));
  assert.notDeepEqual(puzzle('UA212', 3, 0), puzzle('UA212', 3, 1));
});

test('conflicts and solved checks', () => {
  const { solution } = puzzle('A', 0);
  const bad = [...solution];
  bad[0] = bad[1];
  assert.ok(conflicts(bad).has(0) && conflicts(bad).has(1));
  assert.equal(isSolved(bad), false);
});

test('emblem changes between consecutive rounds', () => {
  for (let i = 0; i < 200; i++) assert.notDeepEqual(emblem('UA212', `same${i}`), emblem('UA212', `same${i + 1}`));
});

test('clock', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(134999), '2:14');
});
