import type { Defenseur, Ennemi } from './regles';

const adresses = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export type NomImage =
  | Defenseur
  | `${Defenseur}-agit`
  | Exclude<Ennemi, 'carottine'>
  | 'robot-battu'
  | 'traineau-battu'
  | 'renard-battu'
  | 'renard-bond'
  | 'carotte-nature'
  | 'pot-casse'
  | 'flamme'
  | 'botte'
  | 'grain'
  | 'seau'
  | 'lianes'
  | 'poussiere'
  | 'popcorn-joie'
  | 'popcorn-assis'
  | 'medaille'
  | 'rocher'
  | 'nuage'
  | 'jardin'
  | 'logo';

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;
export type Planche = ReadonlyMap<NomImage, HTMLImageElement>;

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
      return [chemin.slice('./images/'.length, -'.webp'.length) as NomImage, img] as const;
    }),
  );
  return new Map(paires);
}
