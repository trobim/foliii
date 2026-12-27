import type { JeuId } from '@foliii/content';
import {
  JEUX_GARDES,
  NIVEAUX_CHAMPIONS_MAX,
  NiveauMetalSchema,
  type JeuGarde,
} from '@foliii/protocol';
import type { Depot } from './depot.ts';

export type NiveauxGagnes = Record<JeuId | 'metalFacile' | 'metalDifficile', number>;

const borner = (n: number) =>
  Number.isFinite(n) ? Math.min(NIVEAUX_CHAMPIONS_MAX, Math.max(0, Math.floor(n))) : 0;

/** Les niveaux gagnés par ces joueurs dans tous les jeux (champions, administration). */
export async function lireNiveauxGagnes(
  depot: Depot,
  ids: string[],
): Promise<(id: string) => NiveauxGagnes> {
  const [ferme, metal, pop, machine, gardes] = await Promise.all([
    depot.classementDe(ids),
    depot.recordsMetalDe(ids),
    depot.niveauxPopDe(ids),
    depot.rangsMachineDe(ids),
    Promise.all(JEUX_GARDES.map(async (jeu) => [jeu, await depot.rangsJeuDe(jeu, ids)] as const)),
  ]);
  return (id) => {
    const finis = metal.filter(
      (r) => r.joueurId === id && NiveauMetalSchema.safeParse(r.niveau).success,
    );
    return {
      // Sauf dans Metal, on commence au niveau 1 : ce niveau-là n'est pas encore gagné.
      farm: borner((ferme.get(id)?.niveau ?? 1) - 1),
      // Un record par niveau fini avec au moins un point ; le plus dur rapporte plus.
      metal: finis.length,
      metalFacile: finis.filter((r) => r.difficulte === 'facile').length,
      metalDifficile: finis.filter((r) => r.difficulte === 'difficile').length,
      pop: borner((pop.get(id) ?? 1) - 1),
      machine: borner(machine.get(id)?.finis ?? 0),
      ...(Object.fromEntries(
        gardes.map(([jeu, rangs]) => [jeu, borner(rangs.get(id)?.gagnes ?? 0)]),
      ) as Record<JeuGarde, number>),
    };
  };
}
