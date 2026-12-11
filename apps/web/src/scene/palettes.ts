/**
 * Palettes de couleurs par monde. Aucun composant de la scène n'écrit de couleur en dur :
 * tout vient d'ici (sauf le pelage des héros, qui vient de @foliii/content).
 * Couleurs vives et saturées, rien de sombre ni d'effrayant.
 */

export interface Palette {
  /** `ombre` : teinte des ombres douces posées au sol sous les objets. */
  lumiere: { ciel: string; sol: string; soleil: string; ombre: string };
  /** `joint` : la fente entre deux dalles d'herbe ; `herbeBord` : le bord de l'île. */
  sol: {
    herbe: readonly string[];
    chemin: readonly string[];
    terre: string;
    terreFoncee: string;
    joint: string;
    herbeBord: string;
  };
  deco: { fleurs: readonly string[]; touffe: string };
  cabane: {
    murs: string;
    planches: string;
    toit: string;
    toitBord: string;
    porte: string;
    vitre: string;
    cadre: string;
  };
  cloture: { poteau: string; latte: string };
  repas: {
    foin: string;
    foinClair: string;
    gamelle: string;
    gamelleBord: string;
    carotte: string;
    salade: string;
    granule: string;
    bouteille: string;
    eau: string;
    bouchon: string;
    tetine: string;
  };
  cactus: {
    corps: string;
    corpsClair: string;
    pot: string;
    potBord: string;
    yeux: string;
    reflet: string;
    joues: string;
    bouche: string;
    petale: string;
    coeurFleur: string;
  };
  cochon: {
    yeux: string;
    reflet: string;
    nez: string;
    joues: string;
    pattes: string;
    oreillesInterieur: string;
  };
  selection: string;
  /** Barre de santé au-dessus de chaque cochon d'Inde : vert, jaune, orange (jamais rouge). */
  sante: { fond: string; bien: string; moyen: string; faible: string };
  salete: { crotte: string; brin: string };
  /** Balai posé contre la cabane et étincelles quand elle est sale (« touche pour nettoyer »). */
  menage: { manche: string; brosse: string; lien: string; etincelle: string };
}

/** La prairie de la ferme de départ (cabane de Mimou et Poupi). */
const PRAIRIE: Palette = {
  lumiere: { ciel: '#e6f6ff', sol: '#8fcf5a', soleil: '#fff3dc', ombre: '#2f5a1e' },
  sol: {
    herbe: ['#7fd34e', '#74c845', '#8bdc58', '#6fc243'],
    chemin: ['#f3cf8a', '#ebc27a'],
    terre: '#a8673a',
    terreFoncee: '#8b5530',
    joint: '#5fae3a',
    herbeBord: '#62b83c',
  },
  deco: { fleurs: ['#ff7eb6', '#ffd23f', '#ffffff', '#b38bff'], touffe: '#5fb83a' },
  cabane: {
    murs: '#e0a15e',
    planches: '#c98446',
    toit: '#ff5d5d',
    toitBord: '#e04848',
    porte: '#9c5b2e',
    vitre: '#9fe3ff',
    cadre: '#fff4e0',
  },
  cloture: { poteau: '#fff1d6', latte: '#ffe0a8' },
  repas: {
    foin: '#f7d154',
    foinClair: '#ffe68a',
    gamelle: '#4aa8ff',
    gamelleBord: '#2f8ae6',
    carotte: '#ff8a1f',
    salade: '#5ed65e',
    granule: '#c98a4b',
    bouteille: '#bfe9ff',
    eau: '#47b8ff',
    bouchon: '#ff6fa8',
    tetine: '#d6dde6',
  },
  cactus: {
    corps: '#3fc46a',
    corpsClair: '#5ad882',
    pot: '#ff8f5a',
    potBord: '#ffb27a',
    yeux: '#2b2140',
    reflet: '#ffffff',
    joues: '#ff9fc4',
    bouche: '#2b2140',
    petale: '#ff74b4',
    coeurFleur: '#ffe14d',
  },
  cochon: {
    yeux: '#2b2140',
    reflet: '#ffffff',
    nez: '#ff8fae',
    joues: '#ffb3c8',
    pattes: '#ffc2a8',
    oreillesInterieur: '#ffb3b3',
  },
  selection: '#ffde3b',
  sante: { fond: '#2b2140b8', bien: '#5ee04a', moyen: '#ffd23f', faible: '#ff9a2e' },
  salete: { crotte: '#7a4a2a', brin: '#e8c45a' },
  menage: { manche: '#4aa8ff', brosse: '#ffd23f', lien: '#ff6fa8', etincelle: '#fff27a' },
};

export const PALETTES = { prairie: PRAIRIE } as const satisfies Record<string, Palette>;

export type MondeScene = keyof typeof PALETTES;
