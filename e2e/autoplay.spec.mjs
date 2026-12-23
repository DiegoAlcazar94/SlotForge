import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

const spinsDone = game => game.state().then(s => s.session.spins);

test('AUTO juega las tiradas elegidas y se apaga solo', async ({ game }) => {
  test.slow();   // 10 tiradas, y alguna puede abrir un bonus
  expect((await game.state()).spinsText).toBe('10');
  await game.click('autoContainer');
  expect((await game.state()).autoPlaying).toBe(true);
  await game.waitIdle(400_000);
  const state = await game.state();
  expect(state.session.spins).toBe(10);
  expect(await game.history()).toHaveLength(10);
  expect(state.spinsText).toBe('10');   // vuelve a mostrar las tiradas elegidas
});

test('pulsar AUTO otra vez lo para', async ({ game, page }) => {
  await game.click('autoContainer');
  await page.waitForFunction(() => slotDebug.state().session.spins >= 2, null, { timeout: 60_000 });
  await game.click('autoContainer');
  await game.waitIdle();
  expect(await spinsDone(game)).toBeLessThan(10);
});

test('juego responsable: AUTO se para con un premio del tamaño elegido', async ({ game }) => {
  await game.click('sessionBar');
  await game.click('rg:autoStopWin-next');   // OFF → 10× la apuesta
  expect((await game.state()).rg.autoStopWin).toBe(10);
  await game.click('rgClose');

  await game.page.evaluate(() => slotDebug.scenario('w'));   // la primera tirada del AUTO es un Super Win
  await game.click('autoContainer');
  await game.waitIdle();
  expect(await spinsDone(game)).toBe(1);
});
