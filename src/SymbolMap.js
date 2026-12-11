// src/SymbolMap.js

export const SYMBOLS = [
  // Especiales
  { id: 'wild',    path: 'src/Assets/Symbols/Wild.png',    weight: 1,  payout: { 3: 500, 4: 1500, 5: 5000 } },
  { id: 'scatter', path: 'src/Assets/Symbols/Scatter.png', weight: 2,  payout: { 3: 2,   4: 10,  5: 50   } }, // × apuesta total
  { id: 'bonus',   path: 'src/Assets/Symbols/Bonus.png',   weight: 1 },                                     // 3+ activan free spins
  // Dinosaurios
  { id: '4',       path: 'src/Assets/Symbols/4.png',       weight: 3,  payout: { 3: 170, 4: 400,  5: 1500 } },
  { id: '1',       path: 'src/Assets/Symbols/1.png',       weight: 4,  payout: { 3: 115, 4: 300,  5: 1000 } },
  { id: '2',       path: 'src/Assets/Symbols/2.png',       weight: 5,  payout: { 3: 70,  4: 200,  5: 600  } },
  { id: '3',       path: 'src/Assets/Symbols/3.png',       weight: 5,  payout: { 3: 70,  4: 200,  5: 600  } },
  // Cartas
  { id: 'A',       path: 'src/Assets/Symbols/A.png',       weight: 7,  payout: { 3: 35,  4: 100,  5: 300  } },
  { id: 'K',       path: 'src/Assets/Symbols/K.png',       weight: 7,  payout: { 3: 35,  4: 100,  5: 300  } },
  { id: 'Q',       path: 'src/Assets/Symbols/Q.png',       weight: 8,  payout: { 3: 24,  4: 50,   5: 150  } },
  { id: 'J',       path: 'src/Assets/Symbols/J.png',       weight: 8,  payout: { 3: 24,  4: 50,   5: 150  } },
  { id: '10',      path: 'src/Assets/Symbols/10.png',      weight: 8,  payout: { 3: 24,  4: 50,   5: 150  } },
];

export function buildWeightedPool() {
  const pool = [];
  for (const sym of SYMBOLS) {
    for (let i = 0; i < sym.weight; i++) {
      pool.push(sym);
    }
  }
  return pool;
}

export function getRandomSymbol(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}