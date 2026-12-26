import type { Boulet, Defenseur, Ennemi, Monde } from './regles';

const adresses = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export type NomImage =
  | Defenseur
  | `${Defenseur}-agit`
  | Exclude<Ennemi, 'carottine'>
  | Boulet
  | 'taupe-oups'
  | 'tarte'
  | 'eclabousse'
  | 'bulle'
  | 'glace'
  | 'glacons'
  | 'terre'
  | 'loco'
  | 'wagon'
  | 'terrier'
  | 'ballon'
  | 'parachute'
  | 'cadeau'
  | 'renard-dore'
  | 'eclat'
  | 'rondin'
  | 'nenuphar'
  | 'champignon'
  | 'champignon-allume'
  | 'yeux'
  | 'neige'
  | 'geyser'
  | 'jet'
  | 'vapeur'
  | 'portail-bleu'
  | 'portail-orange'
  | 'pasteque'
  | 'pasteque-2'
  | 'pasteque-3'
  | 'pasteque-4'
  | 'tranche'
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

const paysages = import.meta.glob<string>('./images/mondes/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** Le tout premier paysage ne vient de nulle part : son bord gauche n'est pas mélangé. */
export const paysage = (monde: Monde, premier: boolean): string =>
  paysages[`./images/mondes/${premier ? 'depart' : monde}.webp`]!;

const terrains = import.meta.glob<string>('./images/terrains/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
const charges = new Map<Monde, HTMLImageElement>();
/**
 * Le champ de bataille d'un monde, demandé seulement quand on y arrive. Tant qu'il n'est pas là,
 * on joue sur le jardin ; `pret` prévient quand on peut le repeindre.
 */
export function terrain(monde: Monde, pret?: () => void): HTMLImageElement | null {
  const url = terrains[`./images/terrains/${monde}.webp`];
  if (!url) return null;
  let img = charges.get(monde);
  if (!img) {
    img = new Image();
    img.src = url;
    charges.set(monde, img);
    // Perdu en route : on le redemandera au prochain niveau.
    img.addEventListener('error', () => charges.delete(monde));
  }
  if (img.complete && img.naturalWidth) return img;
  if (pret) img.addEventListener('load', pret, { once: true });
  return null;
}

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
