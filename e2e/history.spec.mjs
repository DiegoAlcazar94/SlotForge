import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

const roundRows = async game => Object.keys(await game.bounds()).filter(k => k.startsWith('history:round-'));

test('historial: lista de rondas por páginas, de la más reciente a la más antigua', async ({ game }, testInfo) => {
  await game.click('historyBtn');
  expect(await roundRows(game)).toEqual([]);   // todavía sin rondas
  await game.click('history:✕');

  for (let i = 0; i < 7; i++) await game.spin({ scenario: 'l' });
  await game.click('historyBtn');
  expect(await roundRows(game)).toEqual([7, 6, 5, 4, 3, 2].map(n => `history:round-${n}`));
  await game.snap(testInfo, 'lista');
  await game.click('history:historyNext');
  expect(await roundRows(game)).toEqual(['history:round-1']);
  await game.click('history:✕');
  expect((await game.state()).historyOpen).toBe(false);
});

test('historial: una ronda con minijuego y free spins se repasa tirada a tirada y está verificada', async ({ game, page }, testInfo) => {
  test.slow();   // 19 tiradas con sus animaciones
  await game.spin({ scenario: 'm' });
  await game.click('historyBtn');
  await game.click('history:round-1');
  expect(await game.has('history:verified')).toBe(true);
  await game.snap(testInfo, 'tirada pagada');

  // 1 tirada pagada + 8 del minijuego + 10 free spins: ▶ se apaga en la última
  for (let i = 0; i < 18; i++) await game.click('history:spinNext');
  await game.snap(testInfo, 'última free spin');
  const before = await page.evaluate(() => slotDebug.bounds());
  await game.click('history:spinNext');
  expect(await page.evaluate(() => slotDebug.bounds())).toEqual(before);

  await game.click('history:historyBack');
  expect(await roundRows(game)).toEqual(['history:round-1']);
});

test('historial: se conserva al recargar y una ronda manipulada sale como no válida', async ({ game, page }, testInfo) => {
  await game.spin({ scenario: 'w' });
  await page.evaluate(() => {
    const rounds = JSON.parse(localStorage.getItem('slotforge.history'));
    rounds[0].base.win += 100;
    rounds[0].totalWin += 100;
    localStorage.setItem('slotforge.history', JSON.stringify(rounds));
  });
  await game.reload();
  await game.click('historyBtn');
  await game.click('history:round-1');
  expect(await game.has('history:mismatch')).toBe(true);
  await game.snap(testInfo, 'ronda manipulada');
});
