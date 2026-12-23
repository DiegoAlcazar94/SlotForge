import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

test('aviso de tiempo: para antes de la siguiente tirada pagada hasta que el jugador elige', async ({ game }, testInfo) => {
  await game.page.evaluate(() => slotDebug.skipMinutes(31));
  await game.click('spinContainer');
  expect((await game.state()).rg.open).toBe(true);
  expect(await game.has('rg:KEEP PLAYING')).toBe(true);
  expect((await game.state()).session.spins).toBe(0);
  await game.snap(testInfo, 'aviso de tiempo');

  await game.click('rg:KEEP PLAYING');
  expect((await game.state()).rg.open).toBe(false);
  await game.spin({ scenario: 'l' });
  expect((await game.state()).session.spins).toBe(1);
});

test('aviso de tiempo con el AUTO en marcha: espera y sigue al continuar', async ({ game, page }) => {
  await game.click('autoContainer');
  await page.waitForFunction(() => slotDebug.state().session.spins >= 1, null, { timeout: 60_000 });
  await page.evaluate(() => slotDebug.skipMinutes(31));
  await page.waitForFunction(() => slotDebug.state().rg.open, null, { timeout: 120_000 });
  const paused = (await game.state()).session.spins;
  await page.waitForTimeout(3000);
  expect((await game.state()).session.spins).toBe(paused);

  await game.click('rg:KEEP PLAYING');
  await page.waitForFunction(n => slotDebug.state().session.spins > n, paused, { timeout: 60_000 });
  await game.click('autoContainer');
  await game.waitIdle();
});

test('límite de pérdidas: ninguna tirada puede pasarlo y durante la sesión no se puede subir', async ({ game }, testInfo) => {
  await game.click('sessionBar');
  await game.click('rg:lossLimit-next');   // sin límite → 100
  expect((await game.state()).rg.lossLimit).toBe(100);
  await game.click('rgClose');
  await game.click('addContainer');
  await game.click('addContainer');
  expect((await game.state()).bet).toBe(50);

  await game.spin({ scenario: 'l' });
  await game.spin({ scenario: 'l' });     // -100: justo en el límite
  await game.click('spinContainer');      // la siguiente lo pasaría
  let state = await game.state();
  expect(state.rg.open).toBe(true);
  expect(state.session).toMatchObject({ spins: 2, net: -100 });
  await game.snap(testInfo, 'límite de pérdidas');
  await game.click('rg:OK');

  // Ya en el límite, ni con la apuesta mínima
  for (let i = 0; i < 4; i++) await game.click('lessContainer');
  await game.click('spinContainer');
  expect((await game.state()).rg.open).toBe(true);
  await game.click('rg:OK');

  // Con tiradas en la sesión, el límite solo se puede bajar
  await game.click('sessionBar');
  await game.click('rg:lossLimit-next');
  expect((await game.state()).rg.lossLimit).toBe(100);
  await game.click('rgClose');
});

test('terminar la sesión pone los contadores a cero y los ajustes se guardan entre visitas', async ({ game }) => {
  await game.click('sessionBar');
  await game.click('rg:realityCheckMinutes-next');   // 30 → 60 minutos
  await game.click('rgClose');
  await game.spin({ scenario: 'l' });

  await game.click('sessionBar');
  await game.click('rg:END SESSION');
  expect(await game.has('rg:START NEW SESSION')).toBe(true);
  await game.click('rg:START NEW SESSION');
  expect((await game.state()).session).toMatchObject({ spins: 0, staked: 0, won: 0, net: 0 });

  await game.reload();
  expect((await game.state()).rg.realityCheckMinutes).toBe(60);
});
