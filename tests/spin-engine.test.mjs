import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { windowAt, matrixAt, evaluateBaseGame, spinBaseGame, spinBonusGame, drawStops } from '../src/SpinEngine.js';
import { BASE_STRIPS, BONUS_STRIPS } from '../src/ReelStrips.js';
import { setRandomSource, seededRandom } from '../src/Rng.js';
import { grid, middleRow } from './helpers.mjs';

afterEach(() => setRandomSource(null));
const BET = 9;

test('la ventana visible son 3 posiciones seguidas de la tira', () => {
  const strip = ['a', 'b', 'c', 'd', 'e'];
  assert.deepEqual(windowAt(strip, 1), ['b', 'c', 'd']);
});

test('la ventana da la vuelta al final de la tira', () => {
  assert.deepEqual(windowAt(['a', 'b', 'c', 'd', 'e'], 4), ['e', 'a', 'b']);
});

test('las paradas están dentro de cada tira', () => {
  for (let i = 0; i < 500; i++) {
    drawStops(BASE_STRIPS).forEach((stop, reel) => assert.ok(stop >= 0 && stop < BASE_STRIPS[reel].length));
  }
});

test('la matriz de una tirada es la de sus paradas', () => {
  for (let i = 0; i < 200; i++) {
    const spin = spinBaseGame(BET);
    assert.deepEqual(spin.matrix, matrixAt(BASE_STRIPS, spin.stops));
  }
});

test('con la misma semilla se repite la tirada', () => {
  setRandomSource(seededRandom(7));
  const first = spinBaseGame(BET).stops;
  setRandomSource(seededRandom(7));
  assert.deepEqual(spinBaseGame(BET).stops, first);
});

test('el premio total suma líneas y Scatter', () => {
  const r = evaluateBaseGame(grid([['scatter', '4', 'A'], ['K', '4', 'Q'], ['scatter', '4', 'J'], ['Q', 'K', '10'], ['scatter', 'J', 'A']]), BET);
  assert.equal(r.lineTotal, 75);
  assert.equal(r.scatterTotal, 2 * BET);
  assert.equal(r.total, 75 + 18);
  assert.equal(r.freeSpins, true);
  assert.equal(r.bonus, null);
});

test('en las free spins se aplica el multiplicador y no se activa ningún bonus', () => {
  const matrix = grid([['bonus', '4', 'scatter'], ['K', '4', 'Q'], ['bonus', '4', 'scatter'], ['Q', 'K', '10'], ['bonus', 'J', 'scatter']]);
  const normal = evaluateBaseGame(matrix, BET);
  const free   = evaluateBaseGame(matrix, BET, { multiplier: 2, inFreeSpins: true });
  assert.equal(normal.bonus.count, 3);
  assert.equal(normal.freeSpins, true);
  assert.equal(free.total, normal.total * 2);
  assert.equal(free.bonus, null);
  assert.equal(free.freeSpins, false);
});

test('una tirada sin premio da total 0', () => {
  const r = evaluateBaseGame(middleRow(['4', 'K', 'Q', 'J', '10']), BET);
  assert.equal(r.total, 0);
  assert.deepEqual(r.wins, []);
});

test('una tirada del minijuego sale de sus propias tiras', () => {
  for (let i = 0; i < 200; i++) {
    const spin = spinBonusGame(1, 5);
    assert.deepEqual(spin.matrix, matrixAt(BONUS_STRIPS, spin.stops));
    assert.equal(spin.multiplier, 1 + spin.bonuses.length);
  }
});
