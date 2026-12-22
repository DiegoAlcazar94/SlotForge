import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RG_OPTIONS, DEFAULT_RG, normalizeSettings, canSetLossLimit, wouldExceedLossLimit,
  realityCheckDue, shouldStopAutoOnWin } from '../src/ResponsibleGaming.js';

const MIN = 60_000;

test('los valores por defecto están entre las opciones', () => {
  for (const key of Object.keys(RG_OPTIONS)) assert.ok(RG_OPTIONS[key].includes(DEFAULT_RG[key]), key);
});

test('normalizeSettings ignora valores no válidos y claves desconocidas', () => {
  assert.deepEqual(normalizeSettings(null), DEFAULT_RG);
  assert.deepEqual(normalizeSettings({ lossLimit: 250, realityCheckMinutes: 7, x: 1 }), { ...DEFAULT_RG, lossLimit: 250 });
});

test('límite de pérdidas: antes de jugar se puede poner cualquiera', () => {
  assert.ok(canSetLossLimit(100, 1000, false));
  assert.ok(canSetLossLimit(100, 0, false));
});

test('límite de pérdidas: con la sesión en marcha solo se puede bajar', () => {
  assert.ok(canSetLossLimit(500, 250, true));
  assert.ok(canSetLossLimit(500, 500, true));
  assert.ok(!canSetLossLimit(500, 1000, true));
  assert.ok(!canSetLossLimit(500, 0, true), 'quitarlo es como subirlo');
  assert.ok(canSetLossLimit(0, 100, true), 'sin límite, poner uno es bajarlo');
});

test('el límite impide apostar si la pérdida pasaría de él', () => {
  const s = { lossLimit: 100 };
  assert.ok(!wouldExceedLossLimit(s, -90, 10), 'llegar justo al límite se permite');
  assert.ok(wouldExceedLossLimit(s, -95, 10));
  assert.ok(!wouldExceedLossLimit(s, 500, 10), 'ganando, se puede seguir');
  assert.ok(!wouldExceedLossLimit({ lossLimit: 0 }, -10_000, 500), 'sin límite');
});

test('aviso de tiempo cada X minutos de sesión', () => {
  const s = { realityCheckMinutes: 30 };
  assert.ok(!realityCheckDue(s, 29 * MIN, 0));
  assert.ok(realityCheckDue(s, 30 * MIN, 0));
  assert.ok(!realityCheckDue(s, 45 * MIN, 30 * MIN), 'cuenta desde el último aviso');
  assert.ok(realityCheckDue(s, 60 * MIN, 30 * MIN));
  assert.ok(!realityCheckDue({ realityCheckMinutes: 0 }, 600 * MIN, 0), 'desactivado');
});

test('el AUTO se para con un premio de X veces la apuesta o más', () => {
  const s = { autoStopWin: 25 };
  assert.ok(!shouldStopAutoOnWin(s, 249, 10));
  assert.ok(shouldStopAutoOnWin(s, 250, 10));
  assert.ok(!shouldStopAutoOnWin({ autoStopWin: 0 }, 1e6, 10), 'desactivado');
});
