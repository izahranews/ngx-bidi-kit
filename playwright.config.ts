import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { baseURL: 'http://localhost:4321', ...devices['Desktop Chrome'] },
  webServer: { command: 'node e2e/serve.mjs 4321', url: 'http://localhost:4321', reuseExistingServer: false },
});
