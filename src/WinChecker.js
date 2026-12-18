// src/WinChecker.js

export const PAYLINES = [
  [1, 1, 1, 1, 1],
  [0, 0, 0, 0, 0],
  [2, 2, 2, 2, 2],
  [0, 1, 2, 1, 0],
  [2, 1, 0, 1, 2],
  [0, 0, 1, 2, 2],
  [2, 2, 1, 0, 0],
  [1, 0, 0, 0, 1],
  [1, 2, 2, 2, 1],
];

// Scatter y Bonus solo pagan/activan por aparición en cualquier posición:
// no forman premios de línea y el Wild no los sustituye.
const SPECIAL_IDS = new Set(['scatter', 'bonus']);

export class WinChecker {
  /** @param {number[][]} paylines  fila de cada carrete, por línea (el minijuego usa las suyas) */
  constructor(paylines = PAYLINES) {
    this.paylines = paylines;
  }

  /**
   * Premios de línea. `bet` es la apuesta total de la tirada: se reparte
   * a partes iguales entre las líneas, y cada premio paga payout × apuesta por línea.
   */
  check(reelsSymbols, bet = 1) {
    const lineBet = bet / this.paylines.length;
    const results = [];
    for (let lineIndex = 0; lineIndex < this.paylines.length; lineIndex++) {
      const line = this.paylines[lineIndex];
      const lineSymbols = line.map((rowIndex, reelIndex) => reelsSymbols[reelIndex][rowIndex]);
      const winData = this._evaluateLine(lineSymbols, lineBet);
      if (winData) {
        results.push({ paylineIndex: lineIndex, payline: line, ...winData });
      }
    }
    return results;
  }

  /** Scatter: 3+ en cualquier posición, paga sobre la apuesta total y activa las free spins. */
  checkScatter(reelsSymbols, bet = 1) {
    const positions = this.findAll(reelsSymbols, 'scatter');
    const count = positions.length;
    if (count < 3) return null;
    const scatterSym = reelsSymbols[positions[0].reel][positions[0].row];
    const payout = (scatterSym.payout?.[Math.min(count, 5)] ?? 0) * bet;
    return { count, payout, positions };
  }

  /** Bonus: 3+ en cualquier posición activan las free spins. */
  checkBonus(reelsSymbols) {
    const positions = this.findAll(reelsSymbols, 'bonus');
    if (positions.length < 3) return null;
    return { count: positions.length, positions };
  }

  /** Posiciones de todos los símbolos con ese id. */
  findAll(reelsSymbols, id) {
    const positions = [];
    for (let reel = 0; reel < reelsSymbols.length; reel++) {
      for (let row = 0; row < reelsSymbols[reel].length; row++) {
        if (reelsSymbols[reel][row].id === id) positions.push({ reel, row });
      }
    }
    return positions;
  }

  _evaluateLine(symbols, lineBet) {
    // Racha de wilds desde la izquierda (pagan como wild si es la mejor opción)
    let wildRun = 0;
    while (wildRun < symbols.length && symbols[wildRun].id === 'wild') wildRun++;

    const wildSym    = symbols[0].id === 'wild' ? symbols[0] : null;
    const wildPayout = wildSym ? (wildSym.payout?.[wildRun] ?? 0) : 0;

    // Racha del primer símbolo normal, con wilds sustituyendo
    const baseSymbol = symbols[wildRun];
    let basePayout = 0, baseCount = 0;
    if (baseSymbol && !SPECIAL_IDS.has(baseSymbol.id)) {
      for (const sym of symbols) {
        if (sym.id === baseSymbol.id || sym.id === 'wild') baseCount++;
        else break;
      }
      basePayout = baseSymbol.payout?.[baseCount] ?? 0;
    }

    if (wildPayout === 0 && basePayout === 0) return null;
    if (wildPayout >= basePayout) {
      return { symbolId: 'wild', matchCount: wildRun, payout: wildPayout * lineBet };
    }
    return { symbolId: baseSymbol.id, matchCount: baseCount, payout: basePayout * lineBet };
  }
}
