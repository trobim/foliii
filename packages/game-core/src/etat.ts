import { SOINS, TYPES, type TypeCochon, type TypeId } from '@foliii/content';
import type { Cochon, Ferme } from './types';

export const SECONDE = 1000;
export const MINUTE = 60 * SECONDE;
export const HEURE = 60 * MINUTE;
export const MAX = 100;

export const borne = (v: number) => Math.min(MAX, Math.max(0, v));

/** Ce type peut-il naître d'un duo de la ferme (race de la Prairie ou hybride) ? */
export const naitALaFerme = (t: TypeCochon): boolean =>
  t.source === 'naissance' || t.source === 'hybride';

export function typeDe(id: TypeId): TypeCochon {
  const t = TYPES.find((x) => x.id === id);
  if (!t) throw new Error(`Type inconnu : ${id}`);
  return t;
}

export function trouverCochon(ferme: Ferme, cochonId: string): Cochon {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) throw new Error(`Cochon d'Inde inconnu : ${cochonId}`);
  return c;
}

export function modifierCochon(
  ferme: Ferme,
  cochonId: string,
  change: (c: Cochon) => Cochon,
): Ferme {
  return { ...ferme, cochons: ferme.cochons.map((c) => (c.id === cochonId ? change(c) : c)) };
}

/** Satisfaction globale d'un cochon d'Inde : entier de 0 à 100. */
export function satisfaction(cochon: Cochon, ferme: Ferme): number {
  const { poids } = SOINS;
  return Math.round(
    borne(
      cochon.satiete * poids.satiete +
        cochon.hydratation * poids.hydratation +
        cochon.bonheur * poids.bonheur +
        ferme.proprete * poids.proprete,
    ),
  );
}
