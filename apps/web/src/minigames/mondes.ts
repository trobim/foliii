/**
 * Les jeux de chaque monde d'après la Neige : l'aventure (gagner la confiance d'un sauvage) et le
 * défi du héros. Un nouveau monde = une ligne de plus dans JEUX_MONDES.
 */
import type { JSX } from 'react';
import type { MondeAventureId } from '@foliii/content';
import { AventureEspace } from './espace/Espace';
import { VolPopcorn } from './espace/Vol';
import { DefiGrandArbre } from './jungle/Arbre';
import { AventureJungle } from './jungle/Jungle';
import { GrimpeMimou } from './volcan/Grimpe';
import { AventureVolcan } from './volcan/Volcan';

export interface PropsAventureMonde {
  graine: number;
  /** Le sauvage touché : son id (la graine de sa robe) et sa confiance. */
  sauvage: { id: string; confiance: number };
  /** Nombre de sauvages déjà adoptés : chacun rend le suivant plus difficile. */
  niveau: number;
  /** Champignons exotiques en stock (l'aide qui vaut plusieurs moments). */
  champignons: number;
  /** Un moment réussi : rend la nouvelle confiance, selon game-core (`null` : refusé). */
  onMoment: () => number | null;
  onChampignon: () => number | null;
  /** Jauge pleine, la petite fête est finie. */
  onGagne: () => void;
  onFermer: () => void;
  mouvementReduit?: boolean | undefined;
}

export interface PropsDefiHeros {
  graine: number;
  /** Battu : appelé tout de suite, avant la petite fête. */
  onGagne: () => void;
  /** L'écran se ferme (fin de la fête, ou « Quitter »). */
  onFermer: () => void;
  mouvementReduit?: boolean | undefined;
}

export const JEUX_MONDES: Record<
  MondeAventureId,
  {
    Aventure: (p: PropsAventureMonde) => JSX.Element;
    DefiHeros: (p: PropsDefiHeros) => JSX.Element;
  }
> = {
  volcan: { Aventure: AventureVolcan, DefiHeros: GrimpeMimou },
  jungle: { Aventure: AventureJungle, DefiHeros: DefiGrandArbre },
  espace: { Aventure: AventureEspace, DefiHeros: VolPopcorn },
};
