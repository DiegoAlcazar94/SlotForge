import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARKETS, marketFromQuery, canStartSpin } from '../src/Markets.js';

test('sin parámetro, o con uno desconocido, se juega con las reglas estándar', () => {
  assert.equal(marketFromQuery(''), MARKETS.standard);
  assert.equal(marketFromQuery('?debug'), MARKETS.standard);
  assert.equal(marketFromQuery('?market=xx'), MARKETS.standard);
  assert.equal(marketFromQuery('?market=toString'), MARKETS.standard);
});

test('?market=strict: sin autoplay y 2,5 s como mínimo entre tiradas', () => {
  const m = marketFromQuery('?debug&market=strict');
  assert.equal(m, MARKETS.strict);
  assert.equal(m.autoplay, false);
  assert.equal(m.minSpinMs, 2500);
});

test('canStartSpin respeta el tiempo mínimo', () => {
  assert.ok(canStartSpin(MARKETS.strict, 1000, null), 'la primera tirada siempre');
  assert.ok(!canStartSpin(MARKETS.strict, 3499, 1000));
  assert.ok(canStartSpin(MARKETS.strict, 3500, 1000));
  assert.ok(canStartSpin(MARKETS.standard, 1001, 1000));
});
