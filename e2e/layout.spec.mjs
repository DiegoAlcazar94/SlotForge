import { test, expect } from './fixtures.mjs';

test.beforeEach(async ({ game }) => game.open());

const CONTROLS = ['balanceGroup', 'betGroup', 'spinContainer', 'autoContainer', 'spinsGroup', 'musicToggle',
  'soundToggle', 'infoBtn', 'historyBtn', 'demoBadge', 'sessionBar'];

/** El elemento está entero dentro de la pantalla (unidades del juego, 1 px de margen). */
async function expectInside(game, name) {
  const [box, { width, height }] = [(await game.bounds())[name], await game.layout()];
  expect(box, `"${name}" a la vista`).toBeTruthy();
  expect(box.x, `${name}: borde izquierdo`).toBeGreaterThanOrEqual(-1);
  expect(box.y, `${name}: borde de arriba`).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.w, `${name}: borde derecho`).toBeLessThanOrEqual(width + 1);
  expect(box.y + box.h, `${name}: borde de abajo`).toBeLessThanOrEqual(height + 1);
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

test('los controles caben en la pantalla y no se pisan', async ({ game }, testInfo) => {
  for (const name of CONTROLS) await expectInside(game, name);
  const bounds = await game.bounds();
  for (const [i, a] of CONTROLS.entries()) {
    for (const b of CONTROLS.slice(i + 1)) expect(overlap(bounds[a], bounds[b]), `${a} y ${b} se pisan`).toBe(false);
  }
  await game.snap(testInfo, 'juego');
});

test('todas las páginas de información caben en la pantalla', async ({ game }) => {
  await game.click('infoBtn');
  for (let page = 0; page < 7; page++) {
    expect((await game.state()).infoPage).toBe(page);
    await expectInside(game, 'infoPanel');
    await game.click('infoNext');
  }
});

test('las ventanas de juego responsable y de historial caben en la pantalla', async ({ game }) => {
  await game.click('sessionBar');
  await expectInside(game, 'rgPanel');
  await game.click('rg:END SESSION');
  await expectInside(game, 'rgPanel');
  await game.click('rg:START NEW SESSION');

  await game.spin({ scenario: 'b' });   // Super Win con minijuego: el detalle más largo
  await game.click('historyBtn');
  await expectInside(game, 'historyPanel');
  await game.click('history:round-1');
  await expectInside(game, 'historyPanel');
});

test('al girar el dispositivo con una ventana abierta, se recoloca y sigue cabiendo', async ({ game, page }, testInfo) => {
  const portrait = (await game.layout()).portrait;
  await game.click('sessionBar');
  await page.setViewportSize(portrait ? { width: 1392, height: 768 } : { width: 416, height: 900 });
  await page.waitForFunction(was => slotDebug.layout().portrait !== was, portrait);
  await expectInside(game, 'rgPanel');
  for (const name of CONTROLS) await expectInside(game, name);
  await game.snap(testInfo, 'girado');
});
