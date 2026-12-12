import { useMemo, type JSX } from 'react';
import type { TypeId } from '@foliii/content';
import { CochonLowPoly } from './CochonLowPoly';
import { HAUT_MODELE_COCHON, Modele } from './Modele';
import type { Palette } from './palettes';
import { variationCochon } from './variation';

/**
 * Un cochon d'Inde : le modèle Meshy (duvet de Popcorn) recoloré par le shader avec la robe
 * propre à ce cochon (graine = son identifiant) et le pelage de sa race, et le modèle construit
 * en code pendant le chargement ou si le fichier ne se charge pas.
 */
export function CochonModele({
  graine,
  type,
  nom = graine,
  palette,
}: {
  /** Graine de la variation unique (robe, proportions) : l'identifiant du cochon d'Inde. */
  graine: string;
  /** Race (page du carnet) : robes, teintes et pelage du contenu. */
  type?: TypeId | undefined;
  /** Nom de l'objet dans la scène (pour s'y retrouver dans les outils). */
  nom?: string;
  palette: Palette;
}): JSX.Element {
  // Couleurs du modèle de secours : celles de la robe tirée pour ce cochon d'Inde.
  const secours = useMemo(() => {
    const [pelage, taches] = variationCochon(graine, type).robe.couleurs;
    return { id: graine, nom, couleurs: { pelage, taches } };
  }, [graine, type, nom]);
  return (
    <Modele
      nom="cochon"
      taille={HAUT_MODELE_COCHON}
      axe="y"
      cochon={{ graine, type }}
      secours={<CochonLowPoly heros={secours} palette={palette} />}
    />
  );
}
