/**
 * Zod 4 sans compilation à la volée (`z.config({ jitless: true })`) : sinon, à la création des
 * schémas, Zod essaie `new Function("")` pour accélérer ses vérifications, ce que la
 * Content-Security-Policy refuse (pas de `unsafe-eval`) et signale comme une violation.
 *
 * Zod lit sa configuration globale dans `globalThis.__zod_globalConfig` au moment où chaque
 * schéma est créé : ce module doit donc être importé en tout premier (main.tsx), avant
 * @foliii/protocol. Écrit ici sans importer `zod` (le jeu n'en dépend pas directement : il passe
 * par @foliii/protocol) ; même effet que `z.config({ jitless: true })`.
 */
const g = globalThis as { __zod_globalConfig?: { jitless?: boolean } };
g.__zod_globalConfig = { ...g.__zod_globalConfig, jitless: true };

export {};
