import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  // La scène 3D tourne en WebGL logiciel sur les machines de CI : on leur laisse plus de temps.
  timeout: process.env.CI ? 60_000 : 30_000,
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
