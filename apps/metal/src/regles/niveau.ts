import type { NiveauMetal } from '@foliii/protocol';
import type { TypeEnnemi } from './reglages';
import { SOL } from './reglages';

export interface Apparition {
  type: TypeEnnemi;
  /** Position dans le niveau : l'ennemi arrive quand elle entre dans l'écran. */
  x: number;
  /** Hauteur des pieds (sur une plateforme) ; le sol par défaut. */
  y?: number;
}
export interface Renfort {
  type: TypeEnnemi;
  cote: 'gauche' | 'droite' | 'ciel' | 'terre';
  /** Attente, en pas, depuis le début de la vague. */
  apres: number;
  /** Pour « ciel » et « terre » : position dans l'écran, de 0 à 1. */
  place?: number;
}
export interface Arene {
  /** La caméra se bloque ici jusqu'à la fin des vagues. */
  x: number;
  vagues: Renfort[][];
}
export interface Wagon {
  de: number;
  a: number;
  periode: number;
  /** Hauteur au-dessus du sol et largeur ; celles d'un wagonnet par défaut. */
  h?: number;
  l?: number;
}
export interface Niveau {
  id: NiveauMetal;
  /** Légumes à écraser pour la troisième citrouille. */
  medaille: number;
  longueur: number;
  plateformes: { x: number; y: number; l: number; verre?: boolean }[];
  /** Jets de flammes ; `decalage` (en pas) les désaccorde. */
  flammes?: { x: number; decalage: number }[];
  wagons?: Wagon[];
  /** Positions des stalactites qui guettent au plafond. */
  stalactites?: number[];
  /** Sol gelé : on y glisse. */
  glace?: { x: number; l: number }[];
  /** Là où souffle le blizzard ; `force` en pixels par pas, négative contre la marche. */
  rafales?: { x: number; l: number; force: number }[];
  boue: { x: number; l: number }[];
  /** Les flaques sont de la lave, ou de la soupe bouillante : elles brûlent et font rebondir. */
  lave?: true | 'soupe';
  /** Tapis roulants : `v` pixels par pas, négatif contre la marche. Ils emportent tout. */
  tapis?: { x: number; l: number; v: number }[];
  /** Presses du plafond ; `decalage` (en pas) les désaccorde. */
  presses?: { x: number; decalage: number }[];
  /**
   * Les flaques sont des trous : entre deux wagons on se cogne aux tampons, entre deux navires on
   * boit la tasse, dans le ciel les nuages nous renvoient,
   * dans l'espace un champ de force, au fond d'une faille un courant de bulles. On y laisse une vie, et on rebondit toujours.
   */
  trou?: 'wagons' | 'mer' | 'ciel' | 'espace' | 'faille';
  /** Tout se passe sous l'eau : on nage, une brasse par appui. */
  nage?: true;
  /** Ce que pèsent le héros et les légumes, comparé à la Terre (1 par défaut). */
  gravite?: number;
  /** Barrières d'énergie, du sol au plafond ; `decalage` (en pas) les désaccorde. */
  barrieres?: { x: number; decalage: number }[];
  /** Boules à pics au bout d'une chaîne ; `decalage` (en pas) les désaccorde. */
  balanciers?: { x: number; decalage: number }[];
  /** Le vent des rafales pousse surtout les sauts. */
  ventEnLair?: boolean;
  /** Positions des bouches d'air qui soulèvent. */
  souffles?: number[];
  /** De `de` à `a`, le héros pilote l'avion (ou le sous-marin) et l'écran avance tout seul. */
  vol?: { de: number; a: number; engin?: 'avion' | 'sous-marin' };
  /** De `de` à `a`, un petit dinosaure (une moto, un tapis volant, un dragon, un wagonnet) nous porte et l'écran avance tout seul. */
  monture?: { de: number; a: number; engin?: 'moto' | 'tapis' | 'dragon' | 'rail' };
  /** Là où des poutres de signal balaient le toit : on ne saute pas. */
  poutres?: { x: number; l: number }[];
  /** Là où il pleut des pierres en feu (ou autre chose : `pluie`). */
  meteores?: { x: number; l: number }[];
  pluie?:
    | 'meteore'
    | 'boulet-fer'
    | 'meteorite'
    | 'grenade'
    | 'pousse'
    | 'caillou'
    | 'petit-chou'
    | 'petard';
  /** Positions des champignons ressorts. */
  ressorts?: number[];
  /** Là où des tonneaux dévalent vers le héros. */
  tonneaux?: { x: number; l: number }[];
  /** Le mur de lave (ou, sur le train, le bout qui se décroche) part quand le héros passe `de` et s'arrête en `a`. */
  coulee?: { de: number; a: number; vitesse: number };
  obstacles: { type: 'sacs' | 'caisse'; x: number; contenu?: 'carotte' | 'mais' }[];
  apparitions: Apparition[];
  arenes: Arene[];
  /** Points de reprise : on repart d'ici après une chute. */
  reprises: number[];
}

export const BAS = SOL - 56;
export const HAUT = SOL - 112;
/** Hors d'atteinte d'un saut : il faut un champignon ressort. */
export const CIME = SOL - 168;

/** Niveau 1 : le jardin hanté. */
export const JARDIN: Niveau = {
  id: 'potager',
  // Il en compte 38.
  medaille: 30,
  longueur: 6800,
  plateformes: [
    { x: 960, y: BAS, l: 150 },
    { x: 1130, y: HAUT, l: 150 },
    { x: 2090, y: BAS, l: 150 },
    { x: 2260, y: HAUT, l: 150 },
    { x: 2430, y: BAS, l: 150 },
    { x: 3130, y: BAS, l: 150 },
    { x: 4090, y: BAS, l: 150 },
    { x: 4250, y: HAUT, l: 150 },
    { x: 4410, y: HAUT, l: 150 },
    { x: 4980, y: BAS, l: 150 },
    { x: 6080, y: BAS, l: 150 },
  ],
  boue: [
    { x: 2110, l: 420 },
    { x: 3560, l: 130 },
    { x: 4110, l: 440 },
    { x: 5230, l: 120 },
  ],
  obstacles: [
    { type: 'caisse', x: 560, contenu: 'carotte' },
    { type: 'sacs', x: 1290 },
    { type: 'caisse', x: 1960, contenu: 'mais' },
    { type: 'sacs', x: 2760 },
    { type: 'caisse', x: 2920, contenu: 'carotte' },
    { type: 'caisse', x: 3780, contenu: 'mais' },
    { type: 'sacs', x: 3960 },
    { type: 'sacs', x: 4720 },
    { type: 'caisse', x: 4860, contenu: 'carotte' },
    { type: 'sacs', x: 5450 },
    { type: 'caisse', x: 5620, contenu: 'carotte' },
    { type: 'caisse', x: 5680, contenu: 'mais' },
  ],
  apparitions: [
    { type: 'patate', x: 640 },
    { type: 'patate', x: 820 },
    { type: 'patate', x: 870 },
    { type: 'pois', x: 1200, y: HAUT },
    { type: 'pois', x: 1350 },
    { type: 'tomate', x: 1850 },
    { type: 'patate', x: 2020 },
    { type: 'pois', x: 2330, y: HAUT },
    { type: 'tomate', x: 2620 },
    { type: 'pois', x: 2830 },
    { type: 'patate', x: 3480 },
    { type: 'tomate', x: 3700 },
    { type: 'tomate', x: 3860 },
    { type: 'pois', x: 4030 },
    { type: 'pois', x: 4300, y: HAUT },
    { type: 'patate', x: 4600 },
    { type: 'patate', x: 4640 },
    { type: 'pois', x: 4790 },
    { type: 'pois', x: 5040, y: BAS },
    { type: 'tomate', x: 5160 },
    { type: 'patate', x: 5380 },
    { type: 'pois', x: 5520 },
    { type: 'tomate', x: 5700 },
  ],
  arenes: [
    {
      x: 1420,
      vagues: [
        [
          { type: 'patate', cote: 'droite', apres: 10 },
          { type: 'patate', cote: 'droite', apres: 50 },
          { type: 'patate', cote: 'gauche', apres: 110 },
        ],
        [
          { type: 'tomate', cote: 'droite', apres: 20 },
          { type: 'patate', cote: 'ciel', apres: 60, place: 0.7 },
          { type: 'patate', cote: 'ciel', apres: 90, place: 0.3 },
          { type: 'tomate', cote: 'droite', apres: 150 },
        ],
      ],
    },
    {
      x: 2960,
      vagues: [
        [
          { type: 'tomate', cote: 'gauche', apres: 10 },
          { type: 'tomate', cote: 'droite', apres: 60 },
          { type: 'pois', cote: 'ciel', apres: 80, place: 0.85 },
        ],
        [
          { type: 'patate', cote: 'ciel', apres: 20, place: 0.2 },
          { type: 'patate', cote: 'ciel', apres: 40, place: 0.5 },
          { type: 'patate', cote: 'ciel', apres: 60, place: 0.8 },
          { type: 'pois', cote: 'ciel', apres: 140, place: 0.9 },
          { type: 'tomate', cote: 'droite', apres: 200 },
        ],
      ],
    },
    { x: 5900, vagues: [[{ type: 'tank', cote: 'droite', apres: 50 }]] },
  ],
  reprises: [60, 1480, 3020, 4900, 5740],
};
