// src/GameHistory.js
// Historial de jugadas (game recall): las últimas rondas, con lo necesario para
// volver a calcularlas. Una ronda es una tirada pagada más todo lo que active
// (minijuego y free spins). No usa PixiJS: lo comparten el juego y los tests.
import { SYMBOLS } from './SymbolMap.js';
import { BASE_STRIPS, BONUS_STRIPS } from './ReelStrips.js';
import { matrixAt, evaluateBaseGame, FREE_SPINS, FREE_SPINS_MULTIPLIER } from './SpinEngine.js';
import { BONUS_SYMBOLS, BONUS_ROWS, BONUS_SPINS, resolveBonusSpin } from './BonusGameRules.js';
import { roundCredits } from './Credits.js';

export const HISTORY_LIMIT = 50;

const ids = matrix => matrix.map(col => col.map(sym => sym.id));

/** Lo que se guarda de una tirada: dónde pararon las tiras, qué se vio y qué pagó. */
function spinRecord(result) {
  const record = { stops: result.stops ?? null, matrix: ids(result.matrix), win: result.total };
  if (result.multiplier !== undefined) record.multiplier = result.multiplier;
  return record;
}

export class GameHistory {
  /** @param {object[]} rounds  rondas guardadas, de la más reciente a la más antigua */
  constructor(rounds = [], limit = HISTORY_LIMIT) {
    this.limit   = limit;
    this.rounds  = rounds.filter(r => r.balanceAfter !== null).slice(0, limit);
    this.current = null;   // ronda en juego, hasta que termina
  }

  /** Empieza una ronda con la tirada pagada, ya decidida por el motor. */
  startRound({ bet, balanceBefore, result, time = Date.now() }) {
    this.current = {
      id: (this.rounds[0]?.id ?? 0) + 1,
      time, bet, balanceBefore, balanceAfter: null, totalWin: 0,
      base: { ...spinRecord(result), bonus: !!result.bonus, freeSpins: !!result.freeSpins },
      bonusGame: [],
      freeSpins: [],
    };
    this.current.totalWin = result.total;
    return this.current;
  }

  /** Cada tirada del minijuego, con el multiplicador que tenía al pagar. */
  addBonusSpin(result) {
    this._add('bonusGame', result);
  }

  addFreeSpin(result) {
    this._add('freeSpins', result);
  }

  /** Cierra la ronda con el saldo final y la pasa al historial. */
  finishRound(balanceAfter) {
    if (!this.current) return null;
    const round = this.current;
    round.balanceAfter = balanceAfter;
    this.current = null;
    this.rounds.unshift(round);
    this.rounds.length = Math.min(this.rounds.length, this.limit);
    return round;
  }

  toJSON() { return this.rounds; }

  _add(part, result) {
    if (!this.current) return;
    this.current[part].push(spinRecord(result));
    this.current.totalWin = roundCredits(this.current.totalWin + result.total);
  }
}

// ── VERIFICACIÓN ────────────────────────────────────────────
// Vuelve a calcular la ronda desde las paradas guardadas con el mismo motor del
// juego. Si algo no cuadra (símbolos, premios, saldo), la ronda no es válida.

const byId = list => id => list.find(s => s.id === id);
const toSymbols = (matrix, list) => matrix.map(col => col.map(byId(list)));
const sameIds = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/** Matriz de una tirada: la de las tiras si hay paradas; la guardada si fue forzada (debug). */
function matrixOf(spin, strips, rows, list, problems, label) {
  if (spin.stops === null) return toSymbols(spin.matrix, list);
  const matrix = matrixAt(strips, spin.stops, rows);
  if (!sameIds(ids(matrix), spin.matrix)) problems.push(`${label}: the symbols do not match the reel stops`);
  return matrix;
}

/**
 * @returns {{ ok: boolean, forced: boolean, problems: string[] }}
 *   forced: alguna tirada se forzó en modo debug (sin paradas que comprobar)
 */
export function verifyRound(round) {
  const problems = [];
  const { bet, base } = round;
  const all = [base, ...round.bonusGame, ...round.freeSpins];

  // Tirada pagada
  const baseResult = evaluateBaseGame(matrixOf(base, BASE_STRIPS, 3, SYMBOLS, problems, 'Paid spin'), bet);
  if (baseResult.total !== base.win) problems.push(`Paid spin: pays ${baseResult.total}, recorded ${base.win}`);
  if (!!baseResult.bonus !== base.bonus) problems.push('Paid spin: Bonus Game trigger does not match');
  if (baseResult.freeSpins !== base.freeSpins) problems.push('Paid spin: free spins trigger does not match');

  // Minijuego: el multiplicador se arrastra de una tirada a la siguiente
  const bonusSpins = base.bonus ? BONUS_SPINS : 0;
  if (round.bonusGame.length !== bonusSpins) problems.push(`Bonus Game: ${round.bonusGame.length} spins, expected ${bonusSpins}`);
  let multiplier = 1;
  round.bonusGame.forEach((spin, i) => {
    const label  = `Bonus Game spin ${i + 1}`;
    const result = resolveBonusSpin(matrixOf(spin, BONUS_STRIPS, BONUS_ROWS, BONUS_SYMBOLS, problems, label), multiplier, bet);
    if (result.total !== spin.win) problems.push(`${label}: pays ${result.total}, recorded ${spin.win}`);
    if (result.multiplier !== spin.multiplier) problems.push(`${label}: multiplier ${result.multiplier}, recorded ${spin.multiplier}`);
    multiplier = result.multiplier;
  });

  // Free spins
  const freeSpins = base.freeSpins ? FREE_SPINS : 0;
  if (round.freeSpins.length !== freeSpins) problems.push(`Free spins: ${round.freeSpins.length} spins, expected ${freeSpins}`);
  round.freeSpins.forEach((spin, i) => {
    const label  = `Free spin ${i + 1}`;
    const matrix = matrixOf(spin, BASE_STRIPS, 3, SYMBOLS, problems, label);
    const result = evaluateBaseGame(matrix, bet, { multiplier: FREE_SPINS_MULTIPLIER, inFreeSpins: true });
    if (result.total !== spin.win) problems.push(`${label}: pays ${result.total}, recorded ${spin.win}`);
  });

  // Totales y saldo
  const totalWin = roundCredits(all.reduce((sum, spin) => sum + spin.win, 0));
  if (totalWin !== round.totalWin) problems.push(`Total win: ${totalWin}, recorded ${round.totalWin}`);
  const balanceAfter = roundCredits(round.balanceBefore - bet + totalWin);
  if (balanceAfter !== round.balanceAfter) problems.push(`Balance after: ${balanceAfter}, recorded ${round.balanceAfter}`);

  return { ok: problems.length === 0, forced: all.some(spin => spin.stops === null), problems };
}

// ── REPETICIÓN ──────────────────────────────────────────────

/**
 * Las tiradas de una ronda en orden, cada una calculada de nuevo con el motor a
 * partir de sus símbolos: premios de línea, Scatter, Bonus y multiplicador.
 * @returns {{ kind: 'base'|'bonus'|'free', number: number, of: number, spin: object, result: object }[]}
 */
export function roundSpins(round) {
  const { bet } = round;
  const spins = [{ kind: 'base', number: 1, of: 1, spin: round.base,
    result: evaluateBaseGame(toSymbols(round.base.matrix, SYMBOLS), bet) }];
  let multiplier = 1;
  round.bonusGame.forEach((spin, i) => {
    const result = resolveBonusSpin(toSymbols(spin.matrix, BONUS_SYMBOLS), multiplier, bet);
    spins.push({ kind: 'bonus', number: i + 1, of: round.bonusGame.length, spin, result });
    multiplier = result.multiplier;
  });
  round.freeSpins.forEach((spin, i) => spins.push({ kind: 'free', number: i + 1, of: round.freeSpins.length, spin,
    result: evaluateBaseGame(toSymbols(spin.matrix, SYMBOLS), bet, { multiplier: FREE_SPINS_MULTIPLIER, inFreeSpins: true }) }));
  return spins;
}
