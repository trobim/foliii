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
  | 'nuage'
  | 'nuages'
  | 'papillon-jaune'
  | 'papillon-bleu'
  | 'flocon'
  | 'etincelle'
  | 'feuille'
  | 'etoile-filante'
  | 'pasteque'
  | 'tas'
  | 'liane'
  | 'erable'
  | 'coccinelle'
  | 'aigrette';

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

/** Le paysage peint de chaque monde : lourd, il ne se charge que quand on le voit. */
const paysages = import.meta.glob<string>('./images/mondes/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const paysage = (monde: Monde | `${Monde}-large`): string =>
  paysages[`./images/mondes/${monde}.webp`]!;

/** Ce qui flotte au-dessus de chaque monde. */
export const VOLANTS: Readonly<Record<Monde, readonly NomImage[]>> = {
  jardin: ['papillon-jaune', 'papillon-bleu', 'papillon-jaune', 'nuage'],
  ete: ['coccinelle', 'aigrette', 'papillon-jaune', 'aigrette'],
  automne: ['erable', 'aigrette', 'erable', 'erable'],
  neige: ['flocon', 'flocon', 'nuage', 'flocon'],
  volcan: ['etincelle', 'popcorn-grain', 'etincelle', 'popcorn-grain'],
  jungle: ['feuille', 'papillon-bleu', 'feuille', 'papillon-jaune'],
  espace: ['etoile-filante', 'nuage', 'etoile-filante', 'etincelle'],
};
