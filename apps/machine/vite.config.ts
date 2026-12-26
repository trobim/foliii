import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';

/** Les mêmes règles de sécurité qu'en ligne, pour que `vite preview` montre ce que verra le joueur. */
const { headers } = JSON.parse(
  readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8'),
) as { headers: { source: string; headers: { key: string; value: string }[] }[] };
const partout = headers.find((h) => h.source === '/(.*)')?.headers ?? [];

/** Popcorn Machine est un jeu à part, servi sous /machine/ : il se construit DANS le dossier de la ferme. */
export default defineConfig({
  base: '/machine/',
  build: { outDir: '../web/dist/machine', emptyOutDir: true },
  preview: { headers: Object.fromEntries(partout.map((h) => [h.key, h.value])) },
});
