import { readFileSync } from 'node:fs';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * La règle de sécurité du vrai site (CSP de vercel.json) : sans elle, les parcours passent en local
 * alors que des choses sont cachées en ligne.
 */
const CSP = 'Content-Security-Policy';
const vercel = JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
  headers: { headers: { key: string; value: string }[] }[];
};
const regle = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === CSP);
if (!regle) throw new Error('Pas de Content-Security-Policy dans vercel.json');

export default defineConfig({
  plugins: [react()],
  // Deux pages : la page des jeux Foliii (/) et la ferme (/farm/), chacune avec ses fichiers.
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: { input: ['index.html', 'farm/index.html'] },
  },
  preview: { headers: { [CSP]: regle.value } },
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
