import { defineConfig } from 'vite';

/** Popcorn Machine est un jeu à part, servi sous /machine/ : il se construit DANS le dossier de la ferme. */
export default defineConfig({
  base: '/machine/',
  build: { outDir: '../web/dist/machine', emptyOutDir: true },
});
