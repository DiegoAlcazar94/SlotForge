import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { randomInt, setRandomSource, seededRandom } from '../src/Rng.js';

afterEach(() => setRandomSource(null));

test('randomInt da enteros entre 0 y max - 1', () => {
  for (const max of [1, 2, 3, 59, 1000]) {
    for (let i = 0; i < 2000; i++) {
      const n = randomInt(max);
      assert.ok(Number.isInteger(n) && n >= 0 && n < max, `${n} con max ${max}`);
    }
  }
});

test('randomInt reparte por igual entre todos los valores', () => {
  const N = 59, DRAWS = 590_000, counts = new Array(N).fill(0);
  for (let i = 0; i < DRAWS; i++) counts[randomInt(N)]++;
  // chi cuadrado con 58 grados de libertad: por encima de 100 es casi imposible si es uniforme
  const expected = DRAWS / N;
  const chi2 = counts.reduce((sum, c) => sum + (c - expected) ** 2 / expected, 0);
  assert.ok(chi2 < 100, `chi² = ${chi2.toFixed(1)}`);
});

test('randomInt rechaza máximos no válidos', () => {
  for (const max of [0, -1, 2.5, NaN, 2 ** 33]) assert.throws(() => randomInt(max), RangeError);
});

test('con la misma semilla sale la misma secuencia', () => {
  const draw = () => { setRandomSource(seededRandom(42)); return Array.from({ length: 20 }, () => randomInt(1000)); };
  assert.deepEqual(draw(), draw());
  setRandomSource(seededRandom(43));
  assert.notDeepEqual(Array.from({ length: 20 }, () => randomInt(1000)), draw());
});
