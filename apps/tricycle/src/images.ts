import type { Qui } from './regles';

const adresses = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const MAISONS = [
  'maison-paille',
  'maison-ronde',
  'maison-bleue',
  'etal-rose',
  'etal-jaune',
  'kiosque',
] as const;
export const ARBRES = ['arbre-clair', 'arbre-fonce', 'arbre-pointu'] as const;
export const PETITS = [
  'buisson',
  'buisson-large',
  'buisson-fleuri',
  'fleurs-jaunes',
  'fleurs-blanches',
  'fleurs-bleues',
  'champignons',
  'pierres',
  'herbes',
  'barriere',
  'choux',
  'carottes',
  'panier',
  'banc',
  'pancarte',
] as const;
export type NomImage =
  | Qui
  | `${Qui}-content`
  | 'avant'
  | 'avant-surpris'
  | 'carriole'
  | 'chute'
  | (typeof MAISONS)[number]
  | (typeof ARBRES)[number]
  | (typeof PETITS)[number]
  | 'popcorn-1'
  | 'popcorn-2'
  | 'popcorn-3'
  | 'popcorn-4'
  | 'flaque-1'
  | 'flaque-2'
  | 'pigeon'
  | 'pigeon-vole'
  | 'sac'
  | 'coeur'
  | 'etoile'
  | 'etoile-vide'
  | 'cornet'
  | 'arrivee'
  | 'buche'
  | 'herbe'
  | 'route';

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;
export class Planche {
  constructor(private readonly images: ReadonlyMap<string, HTMLImageElement>) {}
  prendre(nom: NomImage): HTMLImageElement {
    return this.images.get(nom)!;
  }
}

/** Toutes les images du jeu, prêtes à dessiner. `avance` reçoit la part déjà chargée, de 0 à 1. */
export async function charger(avance: (part: number) => void): Promise<Planche> {
  const toutes = Object.entries(adresses);
  let faites = 0;
  const paires = await Promise.all(
    toutes.map(async ([chemin, url]) => {
      const img = new Image();
      img.src = url;
      // Une image ratée se redemande une fois ; ensuite, l'écran propose de réessayer.
      await img.decode().catch(() => {
        img.src = `${url}?encore`;
        return img.decode();
      });
      avance(++faites / toutes.length);
      return [chemin.slice('./images/'.length, -'.webp'.length), img] as const;
    }),
  );
  return new Planche(new Map(paires));
}
