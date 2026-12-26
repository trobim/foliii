import { defineConfig } from 'vite';

/**
 * Popcorn Tricycle est un jeu à part, servi sous /tricycle/ par le même site que la ferme : il se
 * construit DANS le dossier de la ferme (`pnpm build` construit la ferme d'abord).
 */
export default defineConfig({
  base: '/tricycle/',
  build: { outDir: '../web/dist/tricycle', emptyOutDir: true },
});
