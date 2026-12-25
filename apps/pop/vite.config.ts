import { defineConfig } from 'vite';

/**
 * Popcorn Pop est un jeu à part, servi sous /pop/ par le même site que la ferme : il se construit
 * DANS le dossier de la ferme (`pnpm build` construit la ferme d'abord), comme Popcorn Metal.
 */
export default defineConfig({
  base: '/pop/',
  build: { outDir: '../web/dist/pop', emptyOutDir: true },
});
