import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, buildWeightedPool, getRandomSymbol } from '../src/SymbolMap.js';
import { PAYLINES } from '../src/WinChecker.js';
import { WIN_TIERS } from '../src/BigWinScreen.js';

const lineSymbols = SYMBOLS.filter(s => s.payout && s.id !== 'scatter');

test('todo premio de línea paga más de lo apostado en la tirada', () => {
  // payout × (apuesta / 9) > apuesta  ⇔  payout > 9: nunca se celebra como premio una pérdida
  for (const sym of lineSymbols) {
    for (const [count, payout] of Object.entries(sym.payout)) {
      assert.ok(payout > PAYLINES.length, `${sym.id} ×${count} paga ${payout}, que no supera las ${PAYLINES.length} líneas`);
    }
  }
});

test('cuantos más símbolos en línea, mayor premio', () => {
  for (const sym of [...lineSymbols, SYMBOLS.find(s => s.id === 'scatter')]) {
    assert.ok(sym.payout[3] < sym.payout[4] && sym.payout[4] < sym.payout[5], sym.id);
  }
});

test('los símbolos más raros no pagan menos que los más frecuentes', () => {
  const sorted = [...lineSymbols].filter(s => s.id !== 'wild').sort((a, b) => a.weight - b.weight);
  for (let i = 1; i < sorted.length; i++) {
    assert.ok(sorted[i - 1].payout[3] >= sorted[i].payout[3], `${sorted[i - 1].id} frente a ${sorted[i].id}`);
  }
});

test('la bolsa de símbolos respeta los pesos', () => {
  const pool = buildWeightedPool();
  assert.equal(pool.length, SYMBOLS.reduce((sum, s) => sum + s.weight, 0));
  for (const sym of SYMBOLS) assert.equal(pool.filter(s => s === sym).length, sym.weight, sym.id);
  assert.ok(pool.includes(getRandomSymbol(pool)));
});

test('las 9 líneas tienen una fila válida en cada uno de los 5 carretes', () => {
  assert.equal(PAYLINES.length, 9);
  assert.equal(new Set(PAYLINES.map(String)).size, 9, 'líneas repetidas');
  for (const line of PAYLINES) {
    assert.equal(line.length, 5);
    assert.ok(line.every(row => [0, 1, 2].includes(row)));
  }
});

test('los umbrales de Big Win van de mayor a menor', () => {
  const thresholds = WIN_TIERS.map(t => t.threshold);
  assert.deepEqual(thresholds, [...thresholds].sort((a, b) => b - a));
});
