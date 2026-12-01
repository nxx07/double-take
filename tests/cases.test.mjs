import assert from 'node:assert/strict';
import test from 'node:test';
import { candidates, cases, catalog, markers, verdict } from '../src/cases.js';

test('the three exhibits make distinct, reproducible calls', () => {
  assert.deepEqual(cases.map(verdict), ['different', 'same', 'unresolved']);
  assert.deepEqual(cases[0].cells.map((cell) => cell.rna), ['Cycling', 'Cycling']);
  assert.notEqual(cases[1].cells[0].rna, cases[1].cells[1].rna);
});

test('missing observations retain every compatible clone', () => {
  assert.deepEqual(candidates({ reads: [null, null, null] }), ['A', 'B']);
  assert.deepEqual(candidates({ reads: [1, null, null] }), ['A', 'B']);
  assert.deepEqual(candidates({ reads: [1, 0, null] }), ['B']);
  assert.deepEqual(candidates({ reads: [1, null, 0] }), ['A']);
});

test('either distinguishing marker can change the verdict for case 03', () => {
  const [known, ambiguous] = cases[2].cells;
  for (const index of [1, 2]) {
    for (const [clone, expected] of [['A', 'same'], ['B', 'different']]) {
      const reads = [...ambiguous.reads];
      reads[index] = catalog[clone][index];
      assert.equal(verdict({ cells: [known, { ...ambiguous, reads }] }), expected);
    }
  }
});

test('lack of evidence and calls outside the toy catalogue cannot establish a relationship', () => {
  const blank = { reads: markers.map(() => null) };
  const noMatch = { reads: [0, 0, 0] };
  assert.deepEqual(candidates(noMatch), []);
  assert.equal(verdict({ cells: [blank, blank] }), 'unresolved');
  assert.equal(verdict({ cells: [noMatch, cases[0].cells[0]] }), 'unresolved');
});
