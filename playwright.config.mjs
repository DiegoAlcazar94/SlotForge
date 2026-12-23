// Pruebas de navegador (e2e/): el juego real en Chromium, en horizontal y en vertical.
// Uso: npm run test:e2e   (la primera vez: npx playwright install chromium)
import { defineConfig } from '@playwright/test';

const PORT = 8123;

export default defineConfig({
  testDir: 'e2e',
  // Las animaciones van a tiempo real: una ronda con minijuego y free spins dura más de un minuto
  timeout: 240_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    browserName: 'chromium',
    screenshot: 'only-on-failure',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'landscape', use: { viewport: { width: 1392, height: 768 } } },
    { name: 'portrait',  use: { viewport: { width: 416, height: 900 }, hasTouch: true } },
  ],
  webServer: {
    command: `node tools/serve.mjs ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
  },
});
