// Point d'entrée Vercel Functions : vercel.json réécrit /api/* vers ce fichier.
// Vercel compile ce fichier en ESM : les imports relatifs doivent finir par « .js »
// (le fichier .ts correspondant est compilé en .js au déploiement).
import app from '../apps/api/src/app.js';

export default app;
