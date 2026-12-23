// tools/par.mjs — Cálculo exacto del RTP a partir de las tiras de carrete (sin azar).
// Lo usan tools/par-sheet.mjs (genera docs/PAR.md) y los tests.
//
// Cada parada de una tira es igual de probable, así que el símbolo que se ve en
// cualquier fila de un carrete sale con la frecuencia que tiene en su tira, y los
// carretes son independientes entre sí. Con eso basta recorrer las 12^5
// combinaciones de símbolos de una línea, en lugar de las ~751M paradas posibles.
import { BASE_STRIPS, BONUS_STRIPS } from '../src/ReelStrips.js';
import { matrixAt, FREE_SPINS, FREE_SPINS_MULTIPLIER } from '../src/SpinEngine.js';
import { resolveBonusSpin, BONUS_ROWS, BONUS_SPINS, BONUS_PAYLINES } from '../src/BonusGameRules.js';
import { SYMBOLS } from '../src/SymbolMap.js';
import { WinChecker } from '../src/WinChecker.js';

/** Frecuencia de cada símbolo en cada tira: [{ id: probabilidad }] por carrete. */
export function symbolFrequencies(strips) {
  return strips.map(strip => {
    const freq = {};
    for (const sym of strip) freq[sym.id] = (freq[sym.id] ?? 0) + 1 / strip.length;
    return freq;
  });
}

/**
 * Premios de una línea, exactos. Devuelve el RTP de las líneas (en múltiplos de la
 * apuesta total: las 9 líneas suman 9 × lineBet = apuesta, así que coincide con el
 * valor esperado de una línea en múltiplos de la apuesta por línea), la probabilidad
 * de que una línea pague y el desglose por símbolo y longitud.
 */
export function lineStats(strips = BASE_STRIPS, symbols = SYMBOLS) {
  const freqs   = symbolFrequencies(strips);
  const checker = new WinChecker([strips.map(() => 0)]);   // una línea, lineBet = apuesta
  const byWin   = {};                                       // 'id×n' → { prob, rtp }
  let rtp = 0, hit = 0;

  const line = [];
  (function walk(reel, prob) {
    if (prob === 0) return;
    if (reel === strips.length) {
      const [win] = checker.check(line.map(sym => [sym]), 1);
      if (!win) return;
      const key = `${win.symbolId}×${win.matchCount}`;
      byWin[key] ??= { symbolId: win.symbolId, count: win.matchCount, prob: 0, rtp: 0 };
      byWin[key].prob += prob;
      byWin[key].rtp  += prob * win.payout;
      rtp += prob * win.payout;
      hit += prob;
      return;
    }
    for (const sym of symbols) {
      line[reel] = sym;
      walk(reel + 1, prob * (freqs[reel][sym.id] ?? 0));
    }
  })(0, 1);

  return { rtp, hit, byWin };
}

/**
 * Cuántos símbolos 'id' se ven en toda la pantalla: probabilidad de 0, 1, 2…
 * Se cuenta por carrete (recorriendo sus paradas) y se combinan los carretes por convolución.
 */
export function countDistribution(strips, id, rows = 3) {
  let total = [1];
  for (const strip of strips) {
    const reel = [];
    for (let stop = 0; stop < strip.length; stop++) {
      let n = 0;
      for (let row = 0; row < rows; row++) if (strip[(stop + row) % strip.length].id === id) n++;
      reel[n] = (reel[n] ?? 0) + 1 / strip.length;
    }
    const next = Array(total.length + reel.length - 1).fill(0);
    total.forEach((p, a) => reel.forEach((q = 0, b) => { next[a + b] += p * q; }));
    total = next;
  }
  return total;
}

/** Scatter: probabilidad de cada número de Scatter, RTP que paga y probabilidad de free spins. */
export function scatterStats(strips = BASE_STRIPS) {
  const dist    = countDistribution(strips, 'scatter');
  const payout  = SYMBOLS.find(s => s.id === 'scatter').payout;
  let rtp = 0, trigger = 0;
  dist.forEach((p, n) => {
    if (n < 3) return;
    trigger += p;
    rtp     += p * payout[Math.min(n, 5)];
  });
  return { dist, rtp, trigger };
}

/** Bonus: probabilidad de cada número de Bonus y de abrir el minijuego (3 o más). */
export function bonusTriggerStats(strips = BASE_STRIPS) {
  const dist = countDistribution(strips, 'bonus');
  return { dist, trigger: dist.slice(3).reduce((a, p) => a + p, 0) };
}

export { FREE_SPINS, FREE_SPINS_MULTIPLIER };

/**
 * Free spins: 10 tiradas ×2 sin minijuego ni retrigger, así que cada una vale
 * 2 × (líneas + Scatter) de una tirada normal.
 */
export function freeSpinsStats(lines = lineStats(), scatter = scatterStats()) {
  const perSpin = FREE_SPINS_MULTIPLIER * (lines.rtp + scatter.rtp);
  const award   = FREE_SPINS * perSpin;              // premio medio, × apuesta
  return { award, rtp: scatter.trigger * award };
}

/**
 * Minijuego, exacto: se recorren las 39^3 paradas de una tirada. Cada tirada s paga
 * W_s × M_s, con M_s = 1 + B_1 + … + B_s (los Bonus de esa tirada ya cuentan).
 * Como las tiradas son independientes, E[W_s × M_s] = E[W]·(1 + (s−1)·E[B]) + E[W·B].
 */
export function bonusGameStats(strips = BONUS_STRIPS, spins = BONUS_SPINS) {
  const bet = BONUS_PAYLINES.length;              // apuesta por línea = 1: premios enteros
  const [a, b, c] = strips.map(strip => strip.length);
  const p = 1 / (a * b * c);
  let eW = 0, eB = 0, eWB = 0, hit = 0;
  for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) for (let k = 0; k < c; k++) {
    const { multiplier, total } = resolveBonusSpin(matrixAt(strips, [i, j, k], BONUS_ROWS), 1, bet);
    const B = multiplier - 1, W = total / multiplier / bet;   // W en múltiplos de la apuesta
    eW += p * W; eB += p * B; eWB += p * W * B;
    if (W > 0) hit += p;
  }
  let award = 0;
  for (let s = 1; s <= spins; s++) award += eW * (1 + (s - 1) * eB) + eWB;
  return { eW, eB, eWB, hit, award, finalMultiplier: 1 + spins * eB };
}

/** Todo junto: el RTP de cada parte y el total, en tanto por uno. */
export function parSheet() {
  const lines   = lineStats();
  const scatter = scatterStats();
  const bonus   = bonusTriggerStats();
  const free    = freeSpinsStats(lines, scatter);
  const game    = bonusGameStats();
  const rtp = {
    lines:     lines.rtp,
    scatter:   scatter.rtp,
    freeSpins: free.rtp,
    bonusGame: bonus.trigger * game.award,
  };
  rtp.total = rtp.lines + rtp.scatter + rtp.freeSpins + rtp.bonusGame;
  return { lines, scatter, bonus, free, game, rtp };
}
