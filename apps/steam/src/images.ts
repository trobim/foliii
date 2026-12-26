import { TERRAINS, type GenreMachine, type GenreZombie, type NomTerrain } from './regles';

const adresses = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** Les mondes de la carte, dans l'ordre du voyage. Ils ne servent pas pendant un niveau. */
const paysages = import.meta.glob<string>('./images/carte/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const paysage = (monde: number, large: boolean): string =>
  paysages[`./images/carte/${TERRAINS[monde]!.nom}${large ? '-large' : ''}.webp`]!;

export type NomImage =
  | GenreZombie
  | `${GenreMachine}-${1 | 2 | 3}`
  | `popcorn-${'face' | 'cote' | 'dos'}-${1 | 2}`
  | `mais-${1 | 2 | 3}`
  | `soupe-${'orange' | 'verte'}`
  | 'rouage'
  | 'rouage-penche'
  | 'cle'
  | 'prix'
  | 'prix-vide'
  | 'usine'
  | NomTerrain
  | 'fete';

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;
export type Planche = ReadonlyMap<string, HTMLImageElement>;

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
  return new Map(paires);
}
