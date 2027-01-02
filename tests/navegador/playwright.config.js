const { defineConfig, devices } = require('@playwright/test');

const PORTA = 4173;

module.exports = defineConfig({
  testDir: __dirname,
  outputDir: 'resultados',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0, // um teste que só passa na segunda vez precisa aparecer
  reporter: [['list'], ['html', { outputFolder: 'relatorio', open: 'never' }], ['./resumo.js']],
  use: {
    baseURL: `http://127.0.0.1:${PORTA}`,
    locale: 'pt-BR',
    timezoneId: 'America/Recife',
    screenshot: 'only-on-failure',
  },
  webServer: { command: `node servidor.js ${PORTA}`, cwd: __dirname, port: PORTA, reuseExistingServer: !process.env.CI },
  projects: [
    { name: 'computador', use: { ...devices['Desktop Chrome'] } },
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    // Usados no GitHub: precisam de "npx playwright install webkit firefox".
    { name: 'iphone', use: { ...devices['iPhone 14'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
