import {
  MONDES,
  type GenreBonus,
  type GenreMachine,
  type GenreZombie,
  type NomTerrain,
} from './regles';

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
/** Les neuf dessins de niveau, et ce qui les prolonge. */
const terrains = import.meta.glob<string>('./images/terrains/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const paysage = (monde: number, large: boolean): string =>
  paysages[`./images/carte/${MONDES[monde]!}${large ? '-large' : ''}.webp`]!;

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
  | `bonus-${GenreBonus}`
  | 'fete';

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;
export type Planche = ReadonlyMap<string, HTMLImageElement>;

async function prendre(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = url;
  // Une image ratée se redemande une fois ; ensuite, l'écran propose de réessayer.
  await img.decode().catch(() => {
    img.src = `${url}?encore`;
    return img.decode();
  });
  return img;
}

/** Ce qui prolonge un paysage (tools/steam/bords.py). `fondu` : ce qui recouvre le dessin du niveau. */
export const DEBOUT = { large: 1536, haut: 440, bas: 400, fondu: 60 } as const;
export const COUCHE = { cote: 416, large: 1276 } as const;
/** Un dessin de niveau, et ses deux prolongements : écran debout (haut, bas), couché (gauche, droite). */
export interface Paysage {
  readonly base: HTMLImageElement;
  readonly debout: HTMLImageElement;
  readonly couche: HTMLImageElement;
}
let terrain: { nom: NomTerrain; image: Promise<Paysage> } | null = null;
/** Le paysage d'un niveau. Un seul à la fois : les neuf rempliraient la mémoire du téléphone ; raté, il se redemande. */
export function chargerTerrain(nom: NomTerrain): Promise<Paysage> {
  if (terrain?.nom === nom) return terrain.image;
  const image = Promise.all(
    ['', '-debout', '-couche'].map((bord) =>
      prendre(terrains[`./images/terrains/${nom}${bord}.webp`]!),
    ),
  ).then(([base, debout, couche]) => ({ base: base!, debout: debout!, couche: couche! }));
  const celui = (terrain = { nom, image });
  image.catch(() => {
    if (terrain === celui) terrain = null;
  });
  return image;
}

/** Toutes les images du jeu, prêtes à dessiner. `avance` reçoit la part déjà chargée, de 0 à 1. */
export async function charger(avance: (part: number) => void): Promise<Planche> {
  const toutes = Object.entries(adresses);
  let faites = 0;
  const paires = await Promise.all(
    toutes.map(async ([chemin, url]) => {
      const img = await prendre(url);
      avance(++faites / toutes.length);
      return [chemin.slice('./images/'.length, -'.webp'.length), img] as const;
    }),
  );
  return new Map(paires);
}
