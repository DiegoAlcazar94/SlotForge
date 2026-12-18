// src/BonusGameRules.js
// Reglas del minijuego de bonus (3 carretes), sin nada de PixiJS: las usan tanto
// la pantalla (BonusGame.js) como el simulador (tools/rtp-sim.mjs).
import { SYMBOLS, buildWeightedPool } from './SymbolMap.js';
import { WinChecker } from './WinChecker.js';
import { roundCredits } from './Credits.js';

export const BONUS_REELS = 3;
export const BONUS_ROWS  = 3;
export const BONUS_SPINS = 8;

// Fila de cada carrete: 3 horizontales y 2 diagonales
export const BONUS_PAYLINES = [
  [1, 1, 1],
  [0, 0, 0],
  [2, 2, 2],
  [0, 1, 2],
  [2, 1, 0],
];

// Sin cartas ni Scatter. Premios en múltiplos de la apuesta por línea (apuesta / 5).
// Al tocar pesos o premios, volver a medir el RTP con tools/rtp-sim.mjs.
export const BONUS_SYMBOLS = [
  { id: 'wild',  weight: 3,  payout: { 3: 50 } },
  { id: 'bonus', weight: 2 },                      // cada uno suma 1 al multiplicador
  { id: '4',     weight: 6,  payout: { 3: 12 } },
  { id: '1',     weight: 8,  payout: { 3: 6 } },
  { id: '2',     weight: 10, payout: { 3: 3 } },
  { id: '3',     weight: 10, payout: { 3: 3 } },
].map(s => ({ path: SYMBOLS.find(base => base.id === s.id).path, ...s }));

export const bonusPool = buildWeightedPool(BONUS_SYMBOLS);

const checker = new WinChecker(BONUS_PAYLINES);

/**
 * Resuelve una tirada del minijuego. Los Bonus que caen suben el multiplicador
 * antes de pagar, así que ya cuentan para los premios de esa misma tirada.
 * @param {object[][]} matrix      símbolos por carrete, de arriba abajo
 * @param {number}     multiplier  multiplicador acumulado hasta ahora
 * @param {number}     bet         apuesta total de la tirada que activó el bonus
 */
export function resolveBonusSpin(matrix, multiplier, bet) {
  const bonuses = checker.findAll(matrix, 'bonus');
  const wins    = checker.check(matrix, bet);
  const next    = multiplier + bonuses.length;
  const total   = roundCredits(wins.reduce((sum, w) => sum + w.payout, 0) * next);
  return { wins, bonuses, multiplier: next, total };
}
