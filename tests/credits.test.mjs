import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roundCredits, formatCredits } from '../src/Credits.js';

test('roundCredits redondea a céntimos', () => {
  assert.equal(roundCredits(83.333333), 83.33);
  assert.equal(roundCredits(0.1 + 0.2), 0.3);
  assert.equal(roundCredits(1.005 * 1000), 1005);
});

test('formatCredits: enteros sin decimales y el resto con dos', () => {
  assert.equal(formatCredits(1000), '1000');
  assert.equal(formatCredits(1016.666), '1016.67');
  assert.equal(formatCredits(12.5), '12.50');
});
