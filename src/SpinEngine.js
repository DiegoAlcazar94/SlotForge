// src/SpinEngine.js
// Motor de tiradas: decide el resultado completo antes de que se mueva nada en
// pantalla. Elige al azar dónde para cada tira de carrete, lee los símbolos visibles
// y calcula los premios. No usa PixiJS: lo comparten el juego, el simulador y los tests.
import { BASE_STRIPS, BONUS_STRIPS } from './ReelStrips.js';
import { WinChecker } from './WinChecker.js';
import { resolveBonusSpin, BONUS_ROWS } from './BonusGameRules.js';
import { roundCredits } from './Credits.js';
import { randomInt } from './Rng.js';

export const ROWS = 3;

// Free spins: 3+ Scatter dan estas tiradas, con este multiplicador, sin minijuego ni retrigger
export const FREE_SPINS = 10;
export const FREE_SPINS_MULTIPLIER = 2;

const checker = new WinChecker();

/** Posición de parada de cada tira: la que queda en la fila de arriba. */
export function drawStops(strips) {
  return strips.map(strip => randomInt(strip.length));
}

/** Símbolos visibles de una tira parada en 'stop', de arriba abajo (da la vuelta al final). */
export function windowAt(strip, stop, rows = ROWS) {
  return Array.from({ length: rows }, (_, row) => strip[(stop + row) % strip.length]);
}

/** Matriz visible: una columna por carrete. */
export function matrixAt(strips, stops, rows = ROWS) {
  return strips.map((strip, i) => windowAt(strip, stops[i], rows));
}

/**
 * Premios de una matriz del juego base.
 * @param {number}  bet          apuesta total
 * @param {number}  multiplier   el de las free spins (1 fuera de ellas)
 * @param {boolean} inFreeSpins  durante las free spins no se activa ningún bonus
 */
export function evaluateBaseGame(matrix, bet, { multiplier = 1, inFreeSpins = false } = {}) {
  const wins         = checker.check(matrix, bet);
  const scatter      = checker.checkScatter(matrix, bet);
  const lineTotal    = wins.reduce((sum, w) => sum + w.payout, 0) * multiplier;
  const scatterTotal = scatter ? scatter.payout * multiplier : 0;
  return {
    matrix, wins, scatter, multiplier, lineTotal, scatterTotal,
    total:     roundCredits(lineTotal + scatterTotal),
    bonus:     inFreeSpins ? null : checker.checkBonus(matrix),   // 3+ Bonus → minijuego
    freeSpins: !inFreeSpins && scatter !== null,                  // 3+ Scatter → free spins
  };
}

/** Una tirada del juego base: dónde paran las tiras y qué paga. */
export function spinBaseGame(bet, options = {}) {
  const stops = drawStops(BASE_STRIPS);
  return { stops, ...evaluateBaseGame(matrixAt(BASE_STRIPS, stops), bet, options) };
}

/** Una tirada del minijuego, con el multiplicador acumulado hasta ahora. */
export function spinBonusGame(multiplier, bet) {
  const stops  = drawStops(BONUS_STRIPS);
  const matrix = matrixAt(BONUS_STRIPS, stops, BONUS_ROWS);
  return { stops, matrix, ...resolveBonusSpin(matrix, multiplier, bet) };
}
