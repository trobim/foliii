/**
 * Palettes de couleurs par monde. Aucun composant de la scène n'écrit de couleur en dur :
 * tout vient d'ici (sauf le pelage des héros, qui vient de @foliii/content).
 * Couleurs vives et saturées, rien de sombre ni d'effrayant.
 */

export interface Palette {
  /** `ombre` : teinte des ombres douces posées au sol sous les objets. */
  /** `cielHaut` → `cielBas` : dégradé du fond, du haut de l'écran vers l'horizon. */
  lumiere: {
    ciel: string;
    sol: string;
    soleil: string;
    ombre: string;
    cielHaut: string;
    cielMilieu: string;
    cielBas: string;
  };
  /** `joint` : la fente entre deux dalles d'herbe ; `herbeBord` : le bord de l'île. */
  sol: {
    herbe: readonly string[];
    chemin: readonly string[];
    /** Pierres plates posées sur le chemin. */
    pierre: readonly string[];
    terre: string;
    terreFoncee: string;
    joint: string;
    herbeBord: string;
    /** Velours (sheen) de l'herbe en feutre : la lumière claire qui accroche le bord des dalles. */
    velours: string;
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
    /** Velours du pelage (feutrine) : la lumière claire qui accroche les bords des peluches. */
    velours: string;
  };
  selection: string;
  /**
   * Barre de santé au-dessus de chaque cochon d'Inde : remplissage vert, jaune, orange (jamais
   * rouge) ; pilule au `contour` blanc sur `fond` sombre doux, petit `coeur` à gauche, `reflet`
   * brillant et `ombre` portée très légère.
   */
  sante: {
    fond: string;
    contour: string;
    coeur: string;
    reflet: string;
    ombre: string;
    bien: string;
    moyen: string;
    faible: string;
  };
  salete: { crotte: string; brin: string };
  /** Balai posé contre la cabane et étincelles quand elle est sale (« touche pour nettoyer »). */
  menage: { manche: string; brosse: string; lien: string; etincelle: string };
  /**
   * Ambiance autour de la ferme : nuages, petits cailloux, champignons, papillons et grains de
   * pollen dorés qui flottent dans la lumière du soir.
   */
  ambiance: {
    nuage: string;
    nuageOmbre: string;
    caillou: readonly string[];
    champignon: { pied: string; chapeau: readonly string[]; points: string };
    papillons: readonly string[];
    corpsPapillon: string;
    pollen: string;
    herbeHaute: readonly string[];
  };
}

/** La prairie de la ferme de départ (cabane de Mimou et Poupi). */
const PRAIRIE: Palette = {
  lumiere: {
    // Style Foliii : hémisphérique #7fb6f5 / #c88647, soleil pêche #ffd9b3,
    // ciel en dégradé #a1cff5 → #fdf0d5 (lumière dorée de fin d'après-midi).
    ciel: '#7fb6f5',
    sol: '#c88647',
    soleil: '#ffd9b3',
    ombre: '#3a4a1c',
    cielHaut: '#a1cff5',
    cielMilieu: '#d9ecf2',
    cielBas: '#fdf0d5',
  },
  sol: {
    herbe: ['#9ad24d', '#84c23b'],
    chemin: ['#e6c08a', '#dcb57c'],
    pierre: ['#d9d2c6', '#cbc3b5'],
    terre: '#9c5a33',
    terreFoncee: '#7d4a2c',
    joint: '#73a92c',
    herbeBord: '#80b034',
    velours: '#eaf7b0',
  },
  deco: { fleurs: ['#ff7eb6', '#ffd23f', '#ffffff', '#b38bff'], touffe: '#6fa332' },
  cabane: {
    murs: '#e39a55',
    planches: '#c97f3e',
    toit: '#e94b3c',
    toitBord: '#c83b30',
    porte: '#9c5b2e',
    vitre: '#9fe3ff',
    cadre: '#fff4e0',
  },
  cloture: { poteau: '#e9c48f', latte: '#dfb47c' },
  repas: {
    foin: '#e9c75a',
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
    corps: '#4cb554',
    corpsClair: '#a8e59a',
    pot: '#d9794a',
    potBord: '#e8925e',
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
    velours: '#fff0dc',
  },
  selection: '#ffde3b',
  sante: {
    fond: '#4a3f5cd9',
    contour: '#ffffff',
    coeur: '#ff5f8f',
    reflet: '#ffffff',
    ombre: 'rgba(40,30,20,0.35)',
    bien: '#5fd94a',
    moyen: '#ffcf33',
    faible: '#ff9a2e',
  },
  salete: { crotte: '#7a4a2a', brin: '#e8c45a' },
  menage: { manche: '#4aa8ff', brosse: '#ffd23f', lien: '#ff6fa8', etincelle: '#fff27a' },
  ambiance: {
    nuage: '#fffaf2',
    nuageOmbre: '#ffe9d2',
    caillou: ['#d8d0c4', '#c7bdae', '#e4dccf'],
    champignon: { pied: '#faf5ee', chapeau: ['#e8564a', '#f08a3c'], points: '#faf5ee' },
    papillons: ['#ff8fc0', '#ffc93d', '#a98bff', '#6fd0ff'],
    corpsPapillon: '#5a4636',
    pollen: '#ffe7a0',
    herbeHaute: ['#8ec63f', '#a3d155', '#7cb636'],
  },
};

export const PALETTES = { prairie: PRAIRIE } as const satisfies Record<string, Palette>;

export type MondeScene = keyof typeof PALETTES;
