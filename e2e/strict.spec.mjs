import { test, expect } from './fixtures.mjs';

/** Pulsa SPIN sin parar durante 'ms' y devuelve cuándo empezó cada tirada (ms). */
async function hammerSpin(game, ms) {
  await game.page.evaluate(() => {
    window.__starts = [];
    let spins = 0;
    window.__poll = setInterval(() => {
      const s = slotDebug.state().session.spins;
      if (s > spins) { spins = s; window.__starts.push(performance.now()); }
    }, 10);
  });
  const end = Date.now() + ms;
  while (Date.now() < end) {
    await game.page.evaluate(() => slotDebug.scenario('l'));   // tiradas cortas, sin premio
    await game.click('spinContainer');
  }
  await game.waitIdle();
  return game.page.evaluate(() => { clearInterval(window.__poll); return window.__starts; });
}
const gaps = starts => starts.slice(1).map((t, i) => t - starts[i]);

test('modo estricto: sin AUTO y al menos 2,5 s entre tiradas', async ({ game }, testInfo) => {
  await game.open('?market=strict&debug');
  const state = await game.state();
  expect(state.market).toBe('strict');
  expect(await game.has('autoContainer')).toBe(false);
  expect(await game.has('spinsGroup')).toBe(false);
  await game.snap(testInfo, 'modo estricto');

  // Aquí una tirada sin premio ya dura más de 2,5 s, así que la espera mínima casi nunca
  // se nota: la prueba vigila que ninguna tirada empiece antes (la regla en sí la cubre
  // el test de canStartSpin en tests/markets.test.mjs)
  const starts = await hammerSpin(game, 8000);
  expect(starts.length).toBeGreaterThanOrEqual(2);
  for (const gap of gaps(starts)) expect(gap).toBeGreaterThanOrEqual(2500 - 20);   // margen del sondeo
});

test('modo normal: con AUTO y su selector de tiradas', async ({ game }) => {
  await game.open();
  expect((await game.state()).market).toBe('standard');
  expect(await game.has('autoContainer')).toBe(true);
  expect(await game.has('spinsGroup')).toBe(true);
});
