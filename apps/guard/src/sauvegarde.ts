import { relire, type Progression } from './regles';

type Stockage = Pick<Storage, 'getItem' | 'setItem'>;

/** Stockage du navigateur ; en navigation privée stricte, la mémoire de la page. */
function ouvrir(): Stockage {
  try {
    window.localStorage.getItem('popcorn-guard');
    return window.localStorage;
  } catch {
    const memoire = new Map<string, string>();
    return { getItem: (c) => memoire.get(c) ?? null, setItem: (c, v) => void memoire.set(c, v) };
  }
}
export const stockage = ouvrir();

/** Le joueur connecté sur la page des jeux (même clé que la ferme et Popcorn Metal). */
export function joueurId(s: Stockage = stockage): string | null {
  try {
    const compte = JSON.parse(s.getItem('foliii.compte.v1') ?? 'null') as {
      joueur?: { id?: unknown };
    } | null;
    return typeof compte?.joueur?.id === 'string' ? compte.joueur.id : null;
  } catch {
    return null;
  }
}

/** Une clé par joueur : deux enfants sur la même tablette ne se mélangent pas. */
const cle = `popcorn-guard.progression.${joueurId() ?? 'appareil'}`;

export const lireProgression = (): Progression => relire(stockage.getItem(cle));
export function garder(p: Progression): void {
  try {
    stockage.setItem(cle, JSON.stringify(p));
  } catch {
    // Plus de place sur l'appareil : la partie continue, sans sauvegarde.
  }
}
