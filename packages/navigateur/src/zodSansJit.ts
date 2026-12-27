/**
 * Zod 4 sans compilation à la volée (`z.config({ jitless: true })`) : sinon, à la création des
 * schémas, Zod essaie `new Function("")` pour accélérer ses vérifications, ce que la
 * Content-Security-Policy refuse (pas de `unsafe-eval`) et signale comme une violation.
 *
 * Zod lit sa configuration globale dans `globalThis.__zod_globalConfig` au moment où chaque
 * schéma est créé. Ce module est donc importé par les fichiers de départ (`depart.ts`), qui ont
 * fini de s'exécuter avant de charger le jeu. Dans `main.tsx`, ce serait trop tard : selon le
 * découpage du paquet, @foliii/protocol peut y passer devant, même importé après.
 * Écrit sans importer `zod`, pour ne pas le charger au départ.
 */
const g = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
g.__zod_globalConfig = { ...g.__zod_globalConfig, jitless: true };

export {};
