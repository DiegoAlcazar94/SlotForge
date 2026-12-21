import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveBonusSpin, bonusPool, BONUS_SYMBOLS, BONUS_PAYLINES, BONUS_REELS, BONUS_ROWS } from '../src/BonusGameRules.js';
import { bonusGrid } from './helpers.mjs';

// Con apuesta 5 la apuesta por línea es 1 (5 líneas)
const BET = 5;

test('3 carretes × 3 filas y 5 líneas', () => {
  assert.equal(BONUS_REELS, 3);
  assert.equal(BONUS_ROWS, 3);
  assert.equal(BONUS_PAYLINES.length, 5);
});

test('sin Bonus, el premio se paga con el multiplicador que había', () => {
  const r = resolveBonusSpin(bonusGrid([['1', '4', '2'], ['3', '4', '1'], ['2', '4', '3']]), 1, BET);
  assert.equal(r.multiplier, 1);
  assert.equal(r.total, 12);
  assert.deepEqual(r.bonuses, []);
});

test('cada Bonus suma 1 al multiplicador antes de pagar la tirada', () => {
  const r = resolveBonusSpin(bonusGrid([['bonus', '4', '2'], ['3', '4', '1'], ['1', '4', '3']]), 1, BET);
  assert.equal(r.multiplier, 2);
  assert.equal(r.total, 24);           // T-Rex ×3 = 12, por 2
  assert.deepEqual(r.bonuses, [{ reel: 0, row: 0 }]);
});

test('el multiplicador se acumula entre tiradas', () => {
  const r = resolveBonusSpin(bonusGrid([['bonus', '1', '2'], ['3', '2', '1'], ['bonus', '3', '2']]), 3, BET);
  assert.equal(r.multiplier, 5);
  assert.equal(r.total, 0);
});

test('los Bonus no pagan aunque formen línea, y el Wild no los sustituye', () => {
  const r = resolveBonusSpin(bonusGrid([['bonus', '1', '2'], ['wild', '2', '1'], ['bonus', '3', '2']]), 1, BET);
  assert.deepEqual(r.wins, []);
  assert.equal(r.multiplier, 3);
});

test('3 Wilds en diagonal pagan su premio por el multiplicador', () => {
  const r = resolveBonusSpin(bonusGrid([['wild', 'bonus', '1'], ['2', 'wild', '3'], ['bonus', '1', 'wild']]), 2, BET);
  assert.equal(r.multiplier, 4);
  assert.equal(r.wins.length, 1);
  assert.equal(r.wins[0].symbolId, 'wild');
  assert.equal(r.total, 200);          // Wild ×3 = 50, por 4
});

test('los premios se redondean a céntimos', () => {
  const r = resolveBonusSpin(bonusGrid([['1', '4', '2'], ['3', '4', '1'], ['2', '4', '3']]), 1, 1);
  assert.equal(r.total, 2.4);          // 12 × (1 / 5)
});

test('en el minijuego solo hay Wild, Bonus y dinosaurios', () => {
  assert.deepEqual(BONUS_SYMBOLS.map(s => s.id).sort(), ['1', '2', '3', '4', 'bonus', 'wild']);
  assert.equal(bonusPool.length, BONUS_SYMBOLS.reduce((sum, s) => sum + s.weight, 0));
});
