import { defineConfig } from 'vite';

/**
 * Popcorn Metal est un jeu à part, servi sous /metal/ par le même site que la ferme : il se
 * construit DANS le dossier de la ferme (`pnpm build` construit la ferme d'abord).
 */
export default defineConfig({
  base: '/metal/',
  build: { outDir: '../web/dist/metal', emptyOutDir: true },
});
