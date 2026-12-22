// tools/par.mjs — Cálculo exacto del RTP a partir de las tiras de carrete (sin azar).
// Lo usan tools/par-sheet.mjs (genera docs/PAR.md) y los tests.
//
// Cada parada de una tira es igual de probable, así que el símbolo que se ve en
// cualquier fila de un carrete sale con la frecuencia que tiene en su tira, y los
// carretes son independientes entre sí. Con eso basta recorrer las 12^5
// combinaciones de símbolos de una línea, en lugar de las ~751M paradas posibles.
import { BASE_STRIPS } from '../src/ReelStrips.js';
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
