import type { Aliment, Cochon, Monde } from './regles';

const adresses = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export type NomImage =
  | Aliment
  | Cochon
  | `${Cochon}-saute`
  | 'botte'
  | 'arc'
  | 'mais'
  | 'pot'
  | 'popcorn-grain'
  | 'graine'
  | 'grain-ferme'
  | 'grain-pop'
  | 'grain-or'
  | 'etoile'
  | 'pousse'
  | 'fleur-rose'
  | 'fleur-blanche'
  | 'cadeau'
  | 'marmite'
  | 'marmite-pleine'
  | 'calendrier'
  | 'podium'
  | 'gouter'
  | 'cageot'
  | 'banc'
  | 'jardin'
  | 'logo'
  | 'buisson'
  | 'potager'
  | 'sapin'
  | 'igloo'
  | 'volcan'
  | 'palmier'
  | 'planete'
  | 'fusee';

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;
export type Planche = ReadonlyMap<string, HTMLImageElement>;

/** Toutes les images du jeu, prêtes à dessiner. */
export async function charger(): Promise<Planche> {
  const paires = await Promise.all(
    Object.entries(adresses).map(async ([chemin, url]) => {
      const img = new Image();
      img.src = url;
      // Une image ratée se redemande une fois ; ensuite, l'écran propose de réessayer.
      await img.decode().catch(() => {
        img.src = `${url}?encore`;
        return img.decode();
      });
      return [chemin.slice('./images/'.length, -'.webp'.length), img] as const;
    }),
  );
  return new Map(paires);
}

/** Les décors qui bordent le chemin, monde par monde. */
export const DECORS: Readonly<Record<Monde, readonly NomImage[]>> = {
  jardin: ['buisson', 'potager', 'carotte', 'pissenlit'],
  neige: ['sapin', 'igloo', 'sapin', 'myrtille'],
  volcan: ['volcan', 'poivron', 'volcan', 'popcorn-grain'],
  jungle: ['palmier', 'buisson', 'champignon', 'palmier'],
  espace: ['planete', 'fusee', 'arc', 'planete'],
};
