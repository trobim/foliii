// Point d'entrée Vercel Functions : vercel.json réécrit /api/* vers ce fichier.
// On importe l'API EMPAQUETÉE par esbuild (`pnpm build:api` → apps/api/dist/app.js, ignoré par git) :
// les paquets du workspace exportent du .ts, que Vercel ne compile pas dans node_modules.
// Le fichier est généré à l'étape d'installation ET de build (voir vercel.json).
// Vercel compile ce fichier en ESM : les imports relatifs doivent finir par « .js ».
import app from '../apps/api/dist/app.js';

export default app;
