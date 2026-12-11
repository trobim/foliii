import type { JSX } from 'react';
import type { Heros } from '@foliii/content';
import { CochonLowPoly } from './CochonLowPoly';
import { HAUT_MODELE_COCHON, Modele } from './Modele';
import type { Palette } from './palettes';

/**
 * Un cochon d'Inde : le modèle Meshy (duvet de Popcorn) aux couleurs du héros, et le modèle
 * construit en code pendant le chargement ou si le fichier ne se charge pas.
 */
export function CochonModele({ heros, palette }: { heros: Heros; palette: Palette }): JSX.Element {
  return (
    <Modele
      nom="cochon"
      taille={HAUT_MODELE_COCHON}
      axe="y"
      teinte={heros.id === 'popcorn' ? undefined : heros.couleurs}
      secours={<CochonLowPoly heros={heros} palette={palette} />}
    />
  );
}
