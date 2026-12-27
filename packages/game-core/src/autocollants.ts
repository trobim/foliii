import { TYPES } from '@foliii/content';
import { niveauDe } from './niveaux';
import type { Ferme } from './types';

/** Les sortes qui n'arrivent qu'en bébé : nés ici, ou offerts par un copain (le carnet ne dit pas lequel). */
const NAISSANCES = new Set(TYPES.filter((t) => t.source === 'naissance').map((t) => t.id));

/**
 * Ce que la ferme dit pour l'album d'autocollants : des nombres qui ne redescendent jamais. Le
 * carnet compte tous les cochons d'Inde accueillis, même vendus depuis.
 */
export function mesuresFerme(ferme: Pick<Ferme, 'xp' | 'carnet' | 'neige'>) {
  const vus = Object.entries(ferme.carnet.types).filter(([, n]) => n > 0);
  const total = (lignes: typeof vus) => lignes.reduce((somme, [, n]) => somme + n, 0);
  return {
    niveau: niveauDe(ferme.xp).niveau,
    bebes: total(vus.filter(([type]) => NAISSANCES.has(type as (typeof TYPES)[number]['id']))),
    cochons: total(vus),
    sortes: vus.length,
    givres: ferme.neige.givreAdoptes,
  };
}
