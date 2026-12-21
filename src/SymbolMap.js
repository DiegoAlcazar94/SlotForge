// src/SymbolMap.js

// Retorno medido con tools/rtp-sim.mjs; se muestra en la pantalla de información.
export const RTP_PERCENT = 96;

// Premios de línea en múltiplos de la apuesta por línea (apuesta / 9): conviene que el
// menor pase de 9, para que todo premio devuelva más de lo apostado.
// Al tocar pesos o premios, volver a medir el RTP con tools/rtp-sim.mjs.
export const SYMBOLS = [
  // Especiales
  { id: 'wild',    path: 'src/Assets/Symbols/Wild.png',    weight: 3,  payout: { 3: 100, 4: 500, 5: 5000 } },
  { id: 'scatter', path: 'src/Assets/Symbols/Scatter.png', weight: 1,  reelWeights: [1, 1, 2, 1, 1], payout: { 3: 2, 4: 10, 5: 50 } }, // × apuesta total; 3+ activan free spins
  { id: 'bonus',   path: 'src/Assets/Symbols/Bonus.png',   weight: 2,  reelWeights: [2, 3, 2, 3, 2] },     // 3+ abren el minijuego (BonusGame.js)
  // Dinosaurios
  { id: '4',       path: 'src/Assets/Symbols/4.png',       weight: 3,  payout: { 3: 75,  4: 200, 5: 1200 } },
  { id: '1',       path: 'src/Assets/Symbols/1.png',       weight: 4,  payout: { 3: 42,  4: 120, 5: 700  } },
  { id: '2',       path: 'src/Assets/Symbols/2.png',       weight: 5,  payout: { 3: 25,  4: 75,  5: 300  } },
  { id: '3',       path: 'src/Assets/Symbols/3.png',       weight: 5,  payout: { 3: 25,  4: 75,  5: 300  } },
  // Cartas
  { id: 'A',       path: 'src/Assets/Symbols/A.png',       weight: 6,  payout: { 3: 13,  4: 30,  5: 150  } },
  { id: 'K',       path: 'src/Assets/Symbols/K.png',       weight: 6,  payout: { 3: 13,  4: 30,  5: 150  } },
  { id: 'Q',       path: 'src/Assets/Symbols/Q.png',       weight: 8,  payout: { 3: 11,  4: 18,  5: 75   } },
  { id: 'J',       path: 'src/Assets/Symbols/J.png',       weight: 8,  payout: { 3: 11,  4: 18,  5: 75   } },
  { id: '10',      path: 'src/Assets/Symbols/10.png',      weight: 8,  payout: { 3: 11,  4: 18,  5: 75   } },
];

/**
 * Copias de un símbolo en la tira de un carrete. reelWeights, si existe, da un peso
 * por carrete: con tiras, cada símbolo sale una vez como mucho por columna, y así se
 * ajusta la frecuencia de los que cuentan en cualquier posición (Scatter y Bonus).
 */
export function weightOnReel(symbol, reel) {
  return symbol.reelWeights?.[reel] ?? symbol.weight;
}

export function buildWeightedPool(symbols = SYMBOLS) {
  const pool = [];
  for (const sym of symbols) {
    for (let i = 0; i < sym.weight; i++) {
      pool.push(sym);
    }
  }
  return pool;
}

export function getRandomSymbol(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}