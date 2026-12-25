import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Deux pages : la page des jeux Foliii (/) et la ferme (/farm/), chacune avec ses fichiers.
  build: {
    chunkSizeWarningLimit: 1500,
    rollupOptions: { input: ['index.html', 'farm/index.html'] },
  },
  server: { proxy: { '/api': 'http://localhost:8787' } },
});
