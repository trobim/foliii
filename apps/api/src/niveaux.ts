import type { JeuId } from '@foliii/content';
import { NIVEAUX_CHAMPIONS_MAX, NiveauMetalSchema } from '@foliii/protocol';
import type { Depot } from './depot.ts';

export type NiveauxGagnes = Record<JeuId | 'metalFacile' | 'metalDifficile', number>;

const borner = (n: number) =>
  Number.isFinite(n) ? Math.min(NIVEAUX_CHAMPIONS_MAX, Math.max(0, Math.floor(n))) : 0;

/** Les niveaux gagnés par ces joueurs dans tous les jeux (champions, administration). */
export async function lireNiveauxGagnes(
  depot: Depot,
  ids: string[],
): Promise<(id: string) => NiveauxGagnes> {
  const [ferme, metal, pop, guard, tricycle, machine, steam, cannon] = await Promise.all([
    depot.classementDe(ids),
    depot.recordsMetalDe(ids),
    depot.niveauxPopDe(ids),
    depot.rangsJeuDe('guard', ids),
    depot.rangsJeuDe('tricycle', ids),
    depot.rangsMachineDe(ids),
    depot.rangsJeuDe('steam', ids),
    depot.rangsJeuDe('cannon', ids),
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
      guard: borner(guard.get(id)?.gagnes ?? 0),
      tricycle: borner(tricycle.get(id)?.gagnes ?? 0),
      machine: borner(machine.get(id)?.finis ?? 0),
      steam: borner(steam.get(id)?.gagnes ?? 0),
      cannon: borner(cannon.get(id)?.gagnes ?? 0),
    };
  };
}
