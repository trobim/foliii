const fichiers = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});
export const NOMS = [
  'nuit',
  'jour',
  'loupe',
  'seau',
  'rampe',
  'ressort',
  'miroir',
  'porte',
  'grain',
  'glace',
  'mais1',
  'mais2',
  'mais3',
] as const;
export type NomImage = (typeof NOMS)[number];
export type Images = Readonly<Record<NomImage, HTMLImageElement>>;
export const adresse = (nom: NomImage): string => fichiers[`./images/${nom}.webp`]!;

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
