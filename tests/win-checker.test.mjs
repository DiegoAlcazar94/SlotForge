import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WinChecker, PAYLINES } from '../src/WinChecker.js';
import { grid, middleRow } from './helpers.mjs';

// Con apuesta 9 la apuesta por línea es 1: cada premio vale lo que dice la tabla
const BET = 9;
const wc  = new WinChecker();

test('3 T-Rex en la línea central pagan su premio de la tabla', () => {
  const wins = wc.check(middleRow(['4', '4', '4', 'K', '10']), BET);
  assert.equal(wins.length, 1);
  assert.deepEqual({ ...wins[0] }, { paylineIndex: 0, payline: PAYLINES[0], symbolId: '4', matchCount: 3, payout: 75 });
});

test('el premio es proporcional a la apuesta', () => {
  const [win] = wc.check(middleRow(['4', '4', '4', 'K', '10']), BET * 2);
  assert.equal(win.payout, 150);
});

test('2 iguales seguidos no pagan', () => {
  assert.deepEqual(wc.check(middleRow(['4', '4', 'K', 'Q', '10']), BET), []);
});

test('la racha tiene que empezar en el primer carrete', () => {
  assert.deepEqual(wc.check(middleRow(['K', '4', '4', '4', '10']), BET), []);
});

test('el Wild sustituye a un símbolo normal', () => {
  const [win] = wc.check(middleRow(['wild', '4', '4', '4', '10']), BET);
  assert.equal(win.symbolId, '4');
  assert.equal(win.matchCount, 4);
  assert.equal(win.payout, 200);
});

test('una racha de Wilds paga como Wild si es el mejor premio', () => {
  const [win] = wc.check(middleRow(['wild', 'wild', 'wild', 'A', '10']), BET);
  assert.equal(win.symbolId, 'wild');   // Wild ×3 = 100 > A ×4 = 30
  assert.equal(win.payout, 100);
});

test('los Wilds completan otro símbolo si así se paga más', () => {
  const [win] = wc.check(middleRow(['wild', 'wild', 'wild', '4', '4']), BET);
  assert.equal(win.symbolId, '4');      // T-Rex ×5 = 1200 > Wild ×3 = 100
  assert.equal(win.payout, 1200);
});

test('el Wild no sustituye a Scatter ni a Bonus', () => {
  assert.deepEqual(wc.check(middleRow(['wild', 'scatter', 'scatter', 'K', '10']), BET), []);
  assert.deepEqual(wc.check(middleRow(['wild', 'bonus', 'bonus', 'K', '10']), BET), []);
});

test('Scatter y Bonus no forman premios de línea', () => {
  assert.deepEqual(wc.check(middleRow(['scatter', 'scatter', 'scatter', 'K', '10']), BET), []);
  assert.deepEqual(wc.check(middleRow(['bonus', 'bonus', 'bonus', 'K', '10']), BET), []);
});

test('se suman los premios de varias líneas', () => {
  const wins = wc.check(grid([['4', '4', 'A'], ['4', '4', 'K'], ['4', '4', 'Q'], ['J', 'K', 'A'], ['10', 'Q', 'J']]), BET);
  // central, superior y las dos que en los 3 primeros carretes solo pasan por esas filas
  assert.deepEqual(wins.map(w => w.paylineIndex).sort(), [0, 1, 5, 7]);
  assert.ok(wins.every(w => w.symbolId === '4' && w.matchCount === 3));
});

test('Scatter: 3 en cualquier posición pagan 2 veces la apuesta total', () => {
  const sc = wc.checkScatter(grid([['scatter', 'A', 'K'], ['Q', 'J', '10'], ['A', 'scatter', 'K'], ['Q', 'J', '10'], ['A', 'K', 'scatter']]), BET);
  assert.equal(sc.count, 3);
  assert.equal(sc.payout, 2 * BET);
  assert.deepEqual(sc.positions, [{ reel: 0, row: 0 }, { reel: 2, row: 1 }, { reel: 4, row: 2 }]);
});

test('Scatter: con 2 no hay premio', () => {
  assert.equal(wc.checkScatter(middleRow(['scatter', 'scatter', 'K', 'Q', '10']), BET), null);
});

test('Bonus: hacen falta 3 para abrir el minijuego', () => {
  assert.equal(wc.checkBonus(middleRow(['bonus', 'K', 'bonus', 'Q', '10'])), null);
  assert.equal(wc.checkBonus(middleRow(['bonus', 'K', 'bonus', 'Q', 'bonus'])).count, 3);
});

test('las líneas se pueden elegir al crear el WinChecker', () => {
  const single = new WinChecker([[1, 1, 1]]);
  const [win]  = single.check(grid([['A', '4', 'K'], ['Q', '4', 'J'], ['K', '4', '10']]), 1);
  assert.equal(win.payout, 75);         // una sola línea: apuesta por línea = apuesta total
});
