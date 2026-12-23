// Ayudantes de las pruebas de navegador. El juego se maneja como un jugador (toques en
// el canvas) y se lee con window.slotDebug, que solo existe con ?debug en la URL.
import { test as base, expect } from '@playwright/test';

export { expect };

class Game {
  constructor(page) {
    this.page = page;
  }

  /** Abre el juego y pulsa PLAY NOW. */
  async open(query = '?debug') {
    await this.page.goto('/' + query);
    await this.page.waitForFunction(() => window.slotDebug?.screen() === 'start', null, { timeout: 30_000 });
    await this.click('playNow');
    await this.page.waitForFunction(() => slotDebug.screen() === 'game');
  }

  /** Vuelve a cargar la página (localStorage se conserva) y entra otra vez en el juego. */
  async reload() {
    await this.page.reload();
    await this.page.waitForFunction(() => window.slotDebug?.screen() === 'start', null, { timeout: 30_000 });
    await this.click('playNow');
    await this.page.waitForFunction(() => slotDebug.screen() === 'game');
  }

  state()      { return this.page.evaluate(() => slotDebug.state()); }
  bounds()     { return this.page.evaluate(() => slotDebug.bounds()); }
  history()    { return this.page.evaluate(() => slotDebug.history()); }
  lastResult() { return this.page.evaluate(() => slotDebug.lastResult()); }
  grid()       { return this.page.evaluate(() => slotDebug.grid()); }
  layout()     { return this.page.evaluate(() => slotDebug.layout()); }

  /** Toca el centro de un elemento de slotDebug.bounds(), p. ej. 'spinContainer' o 'rg:OK'. */
  async click(name) {
    const point = await this.page.evaluate(name => {
      const box = slotDebug.bounds()[name];
      if (!box) return null;
      const canvas = document.querySelector('canvas').getBoundingClientRect();
      const scale  = canvas.width / slotDebug.layout().width;
      return { x: canvas.left + (box.x + box.w / 2) * scale, y: canvas.top + (box.y + box.h / 2) * scale };
    }, name);
    expect(point, `"${name}" tiene que estar a la vista`).not.toBeNull();
    await this.page.mouse.click(point.x, point.y);
    await this.page.waitForTimeout(150);
  }

  /** ¿Está a la vista? */
  async has(name) {
    return name in await this.bounds();
  }

  /** Espera a que no haya nada en marcha: ni tirada, ni bonus, ni Big Win, ni AUTO. */
  async waitIdle(timeout = 200_000) {
    await this.page.waitForFunction(() => {
      const s = slotDebug.state();
      return !s.isSpinning && !s.inFreeSpins && !s.inBonusGame && !s.bigWinVisible && !s.freeSpinsOverlay && !s.autoPlaying;
    }, null, { timeout, polling: 200 });
  }

  /**
   * Una ronda completa con SPIN. scenario: tecla del modo debug (b, n, f, m, w, l)
   * para forzar la tirada; bonusGame: matrices para forzar el minijuego.
   */
  async spin({ scenario, bonusGame } = {}) {
    const before = (await this.state()).resolveCount;
    await this.page.evaluate(({ scenario, bonusGame }) => {
      if (scenario)  slotDebug.scenario(scenario);
      if (bonusGame) slotDebug.forceBonusGame(bonusGame);
    }, { scenario, bonusGame });
    await this.click('spinContainer');
    await this.page.waitForFunction(n => slotDebug.state().resolveCount > n, before, { timeout: 30_000 });
    await this.waitIdle();
  }

  /**
   * Vigila desde dentro de la página, cada 50 ms, que los carretes parados muestran
   * lo que decidió el motor (juego base y minijuego). Devuelve una función que da
   * las discrepancias vistas.
   */
  async watchReels() {
    await this.page.evaluate(() => {
      window.__mismatches = [];
      window.__watch = setInterval(() => {
        const s = slotDebug.state(), last = slotDebug.lastResult();
        if (!s.isSpinning && !s.inBonusGame && last && JSON.stringify(slotDebug.grid()) !== JSON.stringify(last.matrix)) {
          window.__mismatches.push({ grid: slotDebug.grid(), engine: last.matrix });
        }
        if (s.bonusGameShowsResult === false) window.__mismatches.push('bonus game');
      }, 50);
    });
    return () => this.page.evaluate(() => { clearInterval(window.__watch); return window.__mismatches; });
  }

  /** Captura para el informe de Playwright. */
  async snap(testInfo, name) {
    await testInfo.attach(name, { body: await this.page.screenshot(), contentType: 'image/png' });
  }
}

export const test = base.extend({
  // Cada prueba falla si la página da algún error (salvo el favicon, que el juego no tiene)
  game: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', error => errors.push(String(error)));
    page.on('console', msg => {
      if (msg.type() === 'error' && !msg.location().url.endsWith('favicon.ico')) errors.push(msg.text());
    });
    await use(new Game(page));
    expect(errors, 'errores en la consola').toEqual([]);
  },
});
