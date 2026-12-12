/**
 * Charge packages/content pour les simulateurs lancés avec `node fichier.ts`.
 * Le contenu importe ses modules sans extension (`export * from './marche'`), comme le veut
 * TypeScript en mode « Bundler » ; Node, lui, exige l'extension. Ce petit crochet de
 * résolution ajoute `.ts` aux imports relatifs introuvables, puis charge le contenu.
 */
import { registerHooks } from 'node:module';

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (erreur) {
      const relatif = specifier.startsWith('./') || specifier.startsWith('../');
      if (relatif && !/\.[cm]?[jt]s$/.test(specifier))
        return nextResolve(`${specifier}.ts`, context);
      throw erreur;
    }
  },
});

export const contenu = await import('../../packages/content/src/index.ts');
