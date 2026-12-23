import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

test('una tirada: los carretes muestran lo que decidió el motor y el saldo cuadra', async ({ game }, testInfo) => {
  const { balance, bet } = await game.state();
  const reels = await game.watchReels();
  await game.spin();

  const result = await game.lastResult();
  expect(await game.grid()).toEqual(result.matrix);
  expect(result.stops).toHaveLength(5);
  expect(await reels()).toEqual([]);

  const state = await game.state();
  expect(state.balance).toBeCloseTo(balance - bet + state.session.won, 2);   // won: también minijuego o free spins
  expect(state.session).toMatchObject({ spins: 1, staked: bet });
  expect(state.session.net).toBeCloseTo(state.balance - balance, 2);
  expect(await game.history()).toHaveLength(1);
  await game.snap(testInfo, 'tirada');
});

test('una tirada sin premio resta la apuesta y no celebra nada', async ({ game }) => {
  const { balance, bet } = await game.state();
  await game.spin({ scenario: 'l' });
  const state = await game.state();
  expect(state.balance).toBe(balance - bet);
  expect(state.session.net).toBe(-bet);
  expect((await game.lastResult()).total).toBe(0);
});

test('la apuesta sube y baja por escalones y no pasa del saldo', async ({ game }) => {
  expect((await game.state()).bet).toBe(10);
  await game.click('addContainer');
  expect((await game.state()).bet).toBe(20);
  await game.click('lessContainer');
  await game.click('lessContainer');
  expect((await game.state()).bet).toBe(5);
  for (let i = 0; i < 10; i++) await game.click('addContainer');
  expect((await game.state()).bet).toBe(500);   // el escalón más alto
});
