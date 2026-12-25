const fichiers = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
/** Celles du plateau, à charger avant de jouer ; les autres sont dans la page. */
const NOMS = [
  'torche',
  'miroir',
  'miroir2',
  'prisme',
  'rouge',
  'bleu',
  'loupe',
  'glace',
  'flaque',
  'caisse',
  'caisse2',
  'marmite',
  'marmite2',
  'jaune',
  'grain-rouge',
  'grain-bleu',
  'popcorn',
  'trou1',
  'trou2',
  'etoile',
] as const;
export type NomImage = (typeof NOMS)[number];
export type Images = Readonly<Record<NomImage, HTMLImageElement>>;
export const adresse = (nom: string): string => fichiers[`./images/${nom}.webp`]!;

export async function charger(): Promise<Images> {
  const paires = await Promise.all(
    NOMS.map(async (nom) => {
      const im = new Image();
      im.src = adresse(nom);
      await im.decode();
      return [nom, im] as const;
    }),
  );
  return Object.fromEntries(paires) as Record<NomImage, HTMLImageElement>;
}
