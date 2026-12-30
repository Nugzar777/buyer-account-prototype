import { defineConfig, devices } from '@playwright/test';

// PAGE_URL проверяет уже опубликованную страницу, без неё собирается и запускается локальная.
const published = process.env['PAGE_URL'];
const local = 'http://127.0.0.1:4173/';

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  timeout: 60_000,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: published ?? local, locale: 'ru-RU', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: devices['Desktop Chrome'], testIgnore: 'scene.spec.ts' },
    // На сервере проверок нет видеокарты: сцену рисует процессор, поэтому медленно и по одной странице.
    {
      name: 'scene',
      use: { ...devices['Desktop Chrome'], launchOptions: { args: ['--enable-unsafe-swiftshader'] } },
      testMatch: 'scene.spec.ts',
      timeout: 180_000,
    },
    { name: 'webkit', use: devices['Desktop Safari'], testMatch: 'journey.spec.ts' },
    { name: 'iphone', use: devices['iPhone 15'], testMatch: 'journey.spec.ts' },
  ],
  ...(published
    ? {}
    : { webServer: { command: 'npm run build && npm run preview -- --port 4173 --host 127.0.0.1', url: local } }),
});
