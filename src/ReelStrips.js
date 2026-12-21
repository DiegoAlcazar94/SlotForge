// src/ReelStrips.js
// Tiras de los carretes: la secuencia fija de símbolos de cada uno, de arriba abajo
// y en bucle. Una tirada elige al azar dónde para cada tira; se ven 3 posiciones seguidas.
// Generado con tools/make-strips.mjs a partir de los pesos: no editar a mano.
import { SYMBOLS } from './SymbolMap.js';
import { BONUS_SYMBOLS } from './BonusGameRules.js';

// Juego base: 5 carretes
export const BASE_STRIP_IDS = [
  [
    'Q', '1', 'wild', 'Q', '2', '1', '3', '10', 'Q', '3', '1', 'J',
    'K', '10', '4', 'K', 'A', '2', 'bonus', 'A', '10', '2', 'Q', 'scatter',
    'K', 'Q', 'wild', '1', 'Q', '10', 'A', 'J', 'Q', '10', '3', 'J',
    'A', '4', '3', '10', '2', 'A', '10', 'bonus', 'J', 'K', '10', 'J',
    'K', 'Q', 'J', 'wild', '4', 'J', '3', 'A', '2', 'K', 'J',
  ],
  [
    '2', 'J', 'A', '2', '3', 'wild', 'bonus', 'A', '2', '1', '3', 'K',
    'Q', 'J', 'wild', 'K', 'Q', '10', 'J', 'wild', 'A', '4', '10', '3',
    '4', '10', 'J', 'Q', '2', 'A', 'K', 'Q', '10', '3', 'Q', 'A',
    '10', 'K', 'Q', '2', '1', '10', 'A', 'J', 'K', '1', 'J', 'scatter',
    '10', 'J', 'Q', '1', 'K', '10', '4', 'J', 'Q', '3', 'bonus',
  ],
  [
    '10', '4', '1', '2', '10', '4', 'K', 'scatter', '2', 'A', 'Q', '3',
    'A', 'J', '3', 'bonus', 'J', '10', 'wild', 'J', 'K', '1', '3', 'A',
    'J', '10', 'Q', 'A', '1', 'J', 'wild', '10', 'Q', 'K', 'bonus', 'Q',
    '3', 'J', '2', 'K', '10', 'Q', 'K', '2', '10', 'Q', '4', '2',
    '1', 'Q', 'A', 'wild', '10', 'J', 'A', 'Q', 'J', 'K', '3',
  ],
  [
    '10', 'K', 'J', 'Q', '10', 'A', 'wild', 'Q', '1', '3', '10', 'scatter',
    'K', 'A', '1', 'K', '3', 'J', '2', 'wild', '4', '2', 'A', '10',
    'J', '3', 'Q', 'J', '4', '10', 'Q', 'bonus', '2', 'A', 'wild', 'J',
    '3', '10', 'K', 'Q', '2', 'A', '10', '1', '4', 'K', '10', 'Q',
    '1', 'bonus', 'J', 'Q', '2', 'J', 'K', 'Q', '3', 'A', 'J',
  ],
  [
    '1', 'Q', 'J', '3', 'K', '10', '2', 'Q', 'J', '4', '2', 'K',
    'A', '3', '10', 'wild', 'J', '2', 'K', '10', 'A', 'J', '2', '10',
    'Q', '1', '3', 'Q', 'J', '3', '10', '4', 'bonus', 'J', 'K', '1',
    'J', 'Q', 'A', '4', 'scatter', '3', 'A', '10', 'Q', 'bonus', '10', 'Q',
    'J', 'wild', 'Q', '2', '1', '10', 'K', 'A', 'wild', 'K', 'A',
  ],
];

// Minijuego de bonus: 3 carretes
export const BONUS_STRIP_IDS = [
  [
    '4', '2', '3', 'wild', '2', '3', 'wild', '2', '3', '1', '2', '3',
    '4', '2', '1', '4', 'bonus', 'wild', '3', '2', '1', '4', '3', '1',
    '4', '3', '2', 'bonus', '1', '2', '3', '1', '4', '2', '1', '3',
    '2', '1', '3',
  ],
  [
    '4', '2', '1', '3', '4', '1', '3', 'wild', '2', '1', '4', '3',
    '2', '1', '3', '2', '1', '3', '2', 'wild', '1', '4', '2', '3',
    'wild', '2', '1', '3', '4', '2', '3', 'bonus', '4', '2', 'bonus', '3',
    '1', '2', '3',
  ],
  [
    '3', '1', '2', 'bonus', '3', '2', '1', 'wild', '4', '1', '2', '3',
    '4', '1', '3', '2', '1', '3', '2', 'wild', '3', '1', '2', '4',
    '3', '2', '1', '3', '4', '1', '2', '4', '3', 'bonus', '2', '3',
    '4', 'wild', '2',
  ],
];

const toSymbols = list => strip => strip.map(id => list.find(s => s.id === id));

/** Tiras con los datos de cada símbolo (imagen y premios), listas para el juego. */
export const BASE_STRIPS  = BASE_STRIP_IDS.map(toSymbols(SYMBOLS));
export const BONUS_STRIPS = BONUS_STRIP_IDS.map(toSymbols(BONUS_SYMBOLS));
