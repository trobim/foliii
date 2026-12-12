import { migrerFerme } from '@foliii/game-core';
import { FERME_MAX_OCTETS, FermeSchema, type FermeSauvegardee } from '@foliii/protocol';

/** Les deux héros sont toujours à la ferme. */
const HEROS_TOUJOURS_LA = ['popcorn', 'chocolat'];

/**
 * Le serveur ne croit pas la ferme envoyée : il la relit avec `migrerFerme` (toute version,
 * types existants), la revérifie avec `FermeSchema`, exige Popcorn et Chocolat et limite sa
 * taille. Rend la ferme v5 à enregistrer, ou null (`fermeInvalide`).
 */
export function validerFerme(brute: unknown): FermeSauvegardee | null {
  const migree = migrerFerme(brute);
  if (!migree) return null;
  const lue = FermeSchema.safeParse(migree);
  if (!lue.success) return null;
  const ferme = lue.data;
  if (!HEROS_TOUJOURS_LA.every((id) => ferme.cochons.some((c) => c.id === id))) return null;
  if (new TextEncoder().encode(JSON.stringify(ferme)).length > FERME_MAX_OCTETS) return null;
  return ferme;
}
