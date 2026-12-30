import type { Heros, Monde, Multiple, Sorte } from './regles';
import { cestLaFete } from './jeu/fete';

const adresses = import.meta.glob<string>('./images/**/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export type NomImage =
  | `obus/${Sorte}`
  | `heros/${'' | 'grand-'}${Heros}-${'calme' | 'joie'}`
  | `renards/${'' | 'grand-'}${'fier' | 'ordre' | 'panique' | 'inquiet' | 'parapluie' | 'rit' | 'chef'}`
  | `mondes/${Monde}`
  | `mondes/matiere-${Monde}`
  | `blocs/grand-${string}`
  | `blocs/${string}`
  | `canons/${string}`
  | `boutique/${string}`
  | `decor/${string}`
  | `fete/${string}`
  | `portes/${Multiple}`
  | `socles/${'roues' | 'falaise'}`
  | `carte/${1 | 2 | 3 | 4}`
  | 'pages/logo'
  | 'pages/titre';
export type Images = (nom: NomImage) => HTMLImageElement;

export const adresse = (nom: NomImage): string => adresses[`./images/${nom}.webp`]!;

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

/** Tout tient en moins d'un mégaoctet : on charge tout d'un coup. */
export async function charger(avance: (part: number) => void): Promise<Images> {
  // Les habits de fête ne se chargent que pendant les fêtes.
  const fete = cestLaFete();
  const noms = Object.keys(adresses).filter((n) => fete || !n.startsWith('./images/fete/'));
  let faites = 0;
  const vues = new Map(
    await Promise.all(
      noms.map(async (n) => {
        const img = await prendre(adresses[n]!);
        avance(++faites / noms.length);
        return [n, img] as const;
      }),
    ),
  );
  return (nom) => vues.get(`./images/${nom}.webp`)!;
}
