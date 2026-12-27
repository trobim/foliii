import { defineConfig, devices } from '@playwright/test';

const BASE = process.env.E2E_BASE_URL ?? 'http://localhost:4173';

/**
 * Le compte est obligatoire pour jouer (accueil puis connexion). Les parcours du jeu commencent
 * directement à la ferme : cette clé (apps/web/src/ui/compte.ts, `CLE_ESSAI_SANS_COMPTE`) saute
 * l'accueil et la connexion. Le parcours `connexion.spec.ts` la retire pour les vérifier.
 * La seconde coupe le tutoriel (carte de bienvenue ou de proposition, bandeau, cartes « Nouveau ! »).
 */
export const ESSAI_SANS_COMPTE = {
  cookies: [],
  origins: [
    {
      origin: new URL(BASE).origin,
      localStorage: [
        { name: 'foliii.essai.sans-compte', value: '1' },
        // Coupe le tutoriel (apps/web/src/ui/compte.ts, `CLE_ESSAI_SANS_TUTO`) : seul `tuto.spec.ts`
        // le garde allumé.
        { name: 'foliii.essai.sans-tuto', value: '1' },
      ],
    },
  ],
};

export default defineConfig({
  testDir: 'e2e',
  retries: process.env.CI ? 1 : 0,
  // Une ligne par parcours, avec sa durée : le journal de la CI dit lesquels sont lents.
  reporter: 'list',
  // La scène 3D tourne en WebGL logiciel sur les machines de CI : on leur laisse plus de temps.
  timeout: process.env.CI ? 120_000 : 30_000,
  // La même chose pour chaque attente : la ferme met parfois plus de 5 s à charger sur ces machines.
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  // Les parcours lisent les textes français ; les autres langues : `e2e/langues.spec.ts`.
  use: { baseURL: BASE, locale: 'fr-FR', storageState: ESSAI_SANS_COMPTE },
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
