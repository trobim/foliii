import { defineConfig, devices } from '@playwright/test';

/**
 * Essai à deux joueurs sur un VRAI aperçu Vercel (base test), lancé par le workflow
 * « Essai de l'aperçu ». Jamais en local ni dans la suite e2e normale (fichiers *.apercu.ts).
 */
export default defineConfig({
  testDir: '.',
  testMatch: '*.apercu.ts',
  timeout: 240_000,
  expect: { timeout: 20_000 },
  retries: 0,
  workers: 1,
  outputDir: '../../test-results/apercu',
  use: {
    baseURL: process.env.E2E_BASE_URL,
    ...devices['Pixel 7'],
    locale: 'fr-FR',
    extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
      ? { 'x-vercel-protection-bypass': process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
      : {},
  },
});
