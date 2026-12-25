import { defineConfig } from 'vite';

/**
 * Popcorn Guard est un jeu à part, servi sous /guard/ par le même site que la ferme : il se construit
 * DANS le dossier de la ferme (`pnpm build` construit la ferme d'abord), comme Popcorn Metal.
 */
export default defineConfig({
  base: '/guard/',
  build: { outDir: '../web/dist/guard', emptyOutDir: true },
});
