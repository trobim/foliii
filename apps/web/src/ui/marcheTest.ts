import { creerFerme, type Cochon, type Ferme } from '@foliii/game-core';

/** Heure fixe des tests du marché (J3). */
export const T0 = 1_800_000_000_000;

/** Un bébé Américain né à la ferme (il peut partir avec un villageois). */
export function bebe(id = 'bebe-1', nom = 'Biscotte'): Cochon {
  return {
    id,
    nom,
    satiete: 80,
    hydratation: 80,
    bonheur: 80,
    dernierCalinLe: 0,
    type: 'americain',
    sexe: 'femelle',
    neLe: T0 - 1000,
    parents: ['popcorn', 'chocolat'],
  };
}

/** Une ferme neuve, avec un bébé, des pièces et Inès qui attend un bébé à la barrière. */
export function fermeDuMarche(changements: Partial<Ferme> = {}): Ferme {
  const f = creerFerme(T0);
  return {
    ...f,
    majLe: T0,
    cochons: [...f.cochons, bebe()],
    villageois: [{ id: 'ines', arriveLe: T0, commande: { type: 'bebe' } }],
    ...changements,
  };
}
