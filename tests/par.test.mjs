import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lineStats, countDistribution, scatterStats, bonusGameStats, parSheet } from '../tools/par.mjs';
import { matrixAt, evaluateBaseGame } from '../src/SpinEngine.js';
import { resolveBonusSpin } from '../src/BonusGameRules.js';
import { grid, bonusGrid } from './helpers.mjs';

// Tiras pequeñas, con Wild, Scatter y Bonus, para poder recorrer todas sus paradas
const SMALL = grid([
  ['wild', 'A', 'scatter', 'K'],
  ['A', 'bonus', 'wild', 'Q', 'scatter'],
  ['A', 'K', 'scatter', 'wild'],
  ['Q', 'A', 'bonus', 'K', 'wild'],
  ['A', 'scatter', 'K', '10'],
]);

/** Media de f sobre todas las combinaciones de paradas de unas tiras. */
function overAllStops(strips, f) {
  let sum = 0, n = 0;
  (function walk(stops) {
    if (stops.length === strips.length) { sum += f(stops); n++; return; }
    for (let s = 0; s < strips[stops.length].length; s++) walk([...stops, s]);
  })([]);
  return sum / n;
}

const BET = 9;

test('las líneas exactas coinciden con recorrer todas las paradas (9 líneas)', () => {
  const brute = overAllStops(SMALL, stops => evaluateBaseGame(matrixAt(SMALL, stops), BET).lineTotal / BET);
  assert.ok(Math.abs(lineStats(SMALL).rtp - brute) < 1e-12);
});

test('el número de Scatter por pantalla coincide con recorrer todas las paradas', () => {
  const dist = countDistribution(SMALL, 'scatter');
  dist.forEach((p, n) => {
    const brute = overAllStops(SMALL, stops =>
      matrixAt(SMALL, stops).flat().filter(sym => sym.id === 'scatter').length === n ? 1 : 0);
    assert.ok(Math.abs(p - brute) < 1e-12, `${n} Scatter`);
  });
  assert.ok(Math.abs(dist.reduce((a, p) => a + p, 0) - 1) < 1e-12);
});

test('el Scatter exacto coincide con recorrer todas las paradas', () => {
  const brute = overAllStops(SMALL, stops => evaluateBaseGame(matrixAt(SMALL, stops), BET).scatterTotal / BET);
  assert.ok(Math.abs(scatterStats(SMALL).rtp - brute) < 1e-12);
});

test('el minijuego exacto coincide con jugar todas las combinaciones de 2 tiradas', () => {
  const strips = bonusGrid([['bonus', '2', 'wild'], ['2', 'bonus', '2', 'wild'], ['wild', '3', 'bonus']]);
  const bet = 5;
  const brute = overAllStops([...strips, ...strips], stops => {
    const first  = resolveBonusSpin(matrixAt(strips, stops.slice(0, 3)), 1, bet);
    const second = resolveBonusSpin(matrixAt(strips, stops.slice(3)), first.multiplier, bet);
    return (first.total + second.total) / bet;
  });
  assert.ok(Math.abs(bonusGameStats(strips, 2).award - brute) < 1e-9);
});

test('el RTP exacto del juego está entre el 95,5% y el 96,5%', () => {
  const { total } = parSheet().rtp;
  assert.ok(total >= 0.955 && total <= 0.965, `RTP ${(100 * total).toFixed(3)}%`);
});

test('docs/PAR.md está al día con las tiras y los premios', async () => {
  const { readFileSync } = await import('node:fs');
  const { renderPar, PAR_PATH } = await import('../tools/par-sheet.mjs');
  assert.equal(readFileSync(PAR_PATH, 'utf8'), renderPar(), 'regenerar con: npm run par');
});
