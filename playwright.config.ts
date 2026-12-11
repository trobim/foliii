import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:4173' },
  projects: [
    { name: 'tablette', use: { ...devices['iPad (gen 7)'], browserName: 'chromium' } },
    { name: 'telephone', use: { ...devices['Pixel 7'] } },
  ],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        command: 'pnpm --filter @foliii/web preview',
        url: 'http://localhost:4173',
        reuseExistingServer: !process.env.CI,
      },
});
