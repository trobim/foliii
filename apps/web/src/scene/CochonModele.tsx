import type { JSX } from 'react';
import type { Heros } from '@foliii/content';
import { CochonLowPoly } from './CochonLowPoly';
import { HAUT_MODELE_COCHON, Modele } from './Modele';
import type { Palette } from './palettes';

/**
 * Un cochon d'Inde : le modèle Meshy (duvet de Popcorn) aux couleurs du héros, et le modèle
 * construit en code pendant le chargement ou si le fichier ne se charge pas.
 */
export function CochonModele({
  heros,
  palette,
  graine = heros.id,
}: {
  heros: Heros;
  palette: Palette;
  /** Graine de la variation unique (taches, proportions, épi) : l'identifiant du cochon d'Inde. */
  graine?: string;
}): JSX.Element {
  return (
    <Modele
      nom="cochon"
      taille={HAUT_MODELE_COCHON}
      axe="y"
      cochon={{ ...heros.couleurs, graine }}
      secours={<CochonLowPoly heros={heros} palette={palette} />}
    />
  );
}
