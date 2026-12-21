// tools/make-strips.mjs — Genera src/ReelStrips.js: la tira de símbolos de cada carrete.
// Uso: node tools/make-strips.mjs [semilla]
// En cada tira, cada símbolo aparece tantas veces como su peso en ese carrete (así las
// probabilidades de cada casilla son las mismas que con los pesos) y nunca se repite
// a menos de MIN_GAP posiciones, contando la vuelta del final al principio.
import fs from 'node:fs';
import { SYMBOLS, weightOnReel } from '../src/SymbolMap.js';
import { BONUS_SYMBOLS, BONUS_REELS } from '../src/BonusGameRules.js';
import { seededRandom } from '../src/Rng.js';

const MIN_GAP = 3;   // = filas visibles: ningún símbolo sale dos veces en la misma columna
const random  = seededRandom(Number(process.argv[2]) || 2026);

// Coloca los símbolos uno a uno, sorteando entre los que no han salido en las últimas
// MIN_GAP - 1 posiciones. Si se llega a un callejón sin salida, vuelve a empezar.
function buildStrip(symbols, reel) {
  for (let attempt = 0; attempt < 1000; attempt++) {
    const left = new Map(symbols.map(s => [s.id, weightOnReel(s, reel)]));
    const strip = [];
    const total = [...left.values()].reduce((sum, n) => sum + n, 0);
    while (strip.length < total) {
      const recent  = strip.slice(-(MIN_GAP - 1));
      // en las últimas posiciones también cuenta el principio de la tira (da la vuelta)
      const wrap    = strip.length >= total - (MIN_GAP - 1) ? strip.slice(0, strip.length - (total - MIN_GAP)) : [];
      const options = [...left].filter(([id, n]) => n > 0 && !recent.includes(id) && !wrap.includes(id));
      if (options.length === 0) break;
      // sorteo proporcional a lo que queda de cada uno: se reparten por toda la tira
      let pick      = random() * options.reduce((sum, [, n]) => sum + n, 0);
      const [id]    = options.find(([, n]) => (pick -= n) < 0) ?? options.at(-1);
      strip.push(id);
      left.set(id, left.get(id) - 1);
    }
    if (strip.length === total) return strip;
  }
  throw new Error('No se ha podido generar la tira');
}

const format = (name, strips, comment) =>
  `// ${comment}\nexport const ${name} = [\n` +
  strips.map(strip => `  [\n${strip.map(id => `'${id}'`).reduce((lines, id, i) => {
    if (i % 12 === 0) lines.push([]);
    lines.at(-1).push(id);
    return lines;
  }, []).map(line => `    ${line.join(', ')},`).join('\n')}\n  ],`).join('\n') + '\n];\n';

const base  = Array.from({ length: 5 }, (_, reel) => buildStrip(SYMBOLS, reel));
const bonus = Array.from({ length: BONUS_REELS }, (_, reel) => buildStrip(BONUS_SYMBOLS, reel));

fs.writeFileSync(new URL('../src/ReelStrips.js', import.meta.url), `// src/ReelStrips.js
// Tiras de los carretes: la secuencia fija de símbolos de cada uno, de arriba abajo
// y en bucle. Una tirada elige al azar dónde para cada tira; se ven 3 posiciones seguidas.
// Generado con tools/make-strips.mjs a partir de los pesos: no editar a mano.
import { SYMBOLS } from './SymbolMap.js';
import { BONUS_SYMBOLS } from './BonusGameRules.js';

${format('BASE_STRIP_IDS', base, 'Juego base: 5 carretes')}
${format('BONUS_STRIP_IDS', bonus, 'Minijuego de bonus: 3 carretes')}
const toSymbols = list => strip => strip.map(id => list.find(s => s.id === id));

/** Tiras con los datos de cada símbolo (imagen y premios), listas para el juego. */
export const BASE_STRIPS  = BASE_STRIP_IDS.map(toSymbols(SYMBOLS));
export const BONUS_STRIPS = BONUS_STRIP_IDS.map(toSymbols(BONUS_SYMBOLS));
`);
console.log(`Tiras generadas: base ${base.map(s => s.length).join('/')} posiciones, minijuego ${bonus.map(s => s.length).join('/')}`);
