import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

/** El saldo final es el inicial menos la apuesta más todo lo ganado en la ronda. */
async function expectBalance(game, balance) {
  const [round] = await game.history();
  const state   = await game.state();
  expect(round.balanceBefore).toBe(balance);
  expect(state.balance).toBeCloseTo(balance - round.bet + round.totalWin, 2);
  expect(round.balanceAfter).toBe(state.balance);
}

test('minijuego: 8 tiradas con su multiplicador, siempre con lo que decidió el motor', async ({ game, page }, testInfo) => {
  test.slow();   // rondas largas: varias tiradas con sus animaciones
  const { balance } = await game.state();
  const reels = await game.watchReels();
  await game.spin({ scenario: 'n' });   // 3 Bonus: se juega el minijuego entero antes de volver
  expect(await reels()).toEqual([]);

  const [round] = await game.history();
  expect(round.bonusGame).toHaveLength(8);
  expect(round.freeSpins).toHaveLength(0);
  expect((await game.state()).bonusGameVisible).toBe(false);
  await expectBalance(game, balance);
  await game.snap(testInfo, 'después del minijuego');
});

test('free spins: 10 tiradas ×2 sin cobrar la apuesta', async ({ game }) => {
  test.slow();
  const { balance } = await game.state();
  const reels = await game.watchReels();
  await game.spin({ scenario: 'f' });
  expect(await reels()).toEqual([]);

  const [round] = await game.history();
  expect(round.freeSpins).toHaveLength(10);
  expect(round.freeSpins.every(spin => spin.multiplier === 2)).toBe(true);
  expect((await game.state()).session.staked).toBe(round.bet);   // solo la tirada que las activó
  await expectBalance(game, balance);
});

test('minijuego y free spins en la misma tirada: primero el minijuego', async ({ game, page }) => {
  test.slow();
  const { balance } = await game.state();
  let order = [];
  await page.exposeFunction('__phase', phase => { if (order.at(-1) !== phase) order.push(phase); });
  await page.evaluate(() => { window.__phases = setInterval(() => {
    const s = slotDebug.state();
    if (s.inBonusGame) window.__phase('bonus'); else if (s.inFreeSpins) window.__phase('free');
  }, 100); });
  await game.spin({ scenario: 'm' });
  expect(order).toEqual(['bonus', 'free']);
  const [round] = await game.history();
  expect([round.bonusGame.length, round.freeSpins.length]).toEqual([8, 10]);
  await expectBalance(game, balance);
});

test('Big Win: la pantalla de celebración aparece y se cierra sola', async ({ game, page }, testInfo) => {
  const { bet } = await game.state();
  await game.page.evaluate(() => slotDebug.scenario('w'));
  await game.click('spinContainer');
  await page.waitForFunction(() => slotDebug.state().bigWinVisible, null, { timeout: 30_000 });
  await game.snap(testInfo, 'Big Win');
  await game.waitIdle();
  expect((await game.lastResult()).total).toBeGreaterThanOrEqual(50 * bet);   // Super Win
});
