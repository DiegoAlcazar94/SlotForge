// Utilidades para los tests: construyen matrices a partir de ids de símbolo.
import { SYMBOLS } from '../src/SymbolMap.js';
import { BONUS_SYMBOLS } from '../src/BonusGameRules.js';

const byId = list => id => {
  const sym = list.find(s => s.id === id);
  if (!sym) throw new Error(`Símbolo desconocido: ${id}`);
  return sym;
};

/** Matriz del juego base: un array de columnas (carretes) con ids de arriba abajo. */
export const grid      = columns => columns.map(col => col.map(byId(SYMBOLS)));
/** Matriz del minijuego, con los premios del minijuego. */
export const bonusGrid = columns => columns.map(col => col.map(byId(BONUS_SYMBOLS)));

/** Matriz del juego base con una fila central concreta y relleno sin premio. */
export function middleRow(ids) {
  const top = ['A', 'K', 'Q', 'J', '10'], bottom = ['10', 'J', 'K', 'A', 'Q'];
  return grid(ids.map((id, i) => [top[i], id, bottom[i]]));
}
