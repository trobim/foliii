/**
 * Palettes de couleurs par monde. Aucun composant de la scène n'écrit de couleur en dur :
 * tout vient d'ici (sauf le pelage des héros, qui vient de @foliii/content).
 * Couleurs vives et saturées, rien de sombre ni d'effrayant.
 */

import type { MondeId } from '@foliii/content';
import type { CouleurMaison } from './maisonScene';
import type { TeintesTuiles } from './tuiles';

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
    /** Brume claire à l'horizon, puis sol pastel loin sous l'île (clair, puis plus soutenu). */
    horizon: string;
    solLoin: string;
    solLoinFonce: string;
    /** Ciel de nuit : des étoiles de cette couleur à la place des nuages. */
    etoiles?: string;
    cielNuit?: string;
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
    /** Jeu de tuiles du sol en mosaïque (tuiles.ts) : deux teintes proches par genre. */
    tuiles: TeintesTuiles;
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
  /**
   * Maison en modules (rendus CABMOD-FINAL, 19 décembre 2026) : bois feutré, toits plats en
   * feutrine au bord brun, sol coloré par sorte, tunnel lilas. Clés : `CouleurMaison`
   * (maisonScene.ts). `fantome*` : le module à poser (vert : possible, rouge doux : non).
   */
  maison: Record<CouleurMaison, string> & {
    fantomeOk: string;
    fantomeNon: string;
    place: string;
  };
  repas: {
    foin: string;
    foinClair: string;
    gamelle: string;
    gamelleBord: string;
    carotte: string;
    salade: string;
    /** Pomme rouge douce et tranche de concombre de la grande mangeoire. */
    pomme: string;
    concombre: string;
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
  /**
   * Nid douillet (naissances) : panier rond en feutre, coussin pastel, boudins de foin doux, et
   * remplissage de sa barre de progression (rose tendre, pour ne pas la confondre avec la santé).
   */
  nid: {
    panier: string;
    panierBord: string;
    coussin: string;
    coussinClair: string;
    foin: string;
    foinClair: string;
    barre: string;
    /** Nid doré (mini-défi réussi) : brins dorés, reflets et petite lueur douce. */
    dore: string;
    doreClair: string;
    lueur: string;
  };
  /** Porte magique des villageois (et des voyages) : arche menthe et crème. */
  porte: { cadre: string; creme: string };
  /**
   * Monde Neige (J7) : porte de glace (sur la ferme et au Mont Givre), décor de l'île (tranche de
   * glace, mare gelée, sapins, igloo, grotte, rochers), Givre et flocons. Mêmes couleurs dans
   * toutes les palettes : la porte de glace se pose aussi sur la ferme de la Prairie.
   */
  neige: PaletteNeige;
  /**
   * Cache-cache avec Chocolat : botte de paille temporaire (feutre doré, brins plus clairs, ficelle
   * corail en croix), traces de pattes, botte déjà fouillée (paille pâlie) et sa petite marque.
   */
  cacheCache: {
    paille: string;
    pailleClair: string;
    pailleFonce: string;
    ficelle: string;
    empreinte: string;
    fouillee: string;
    /** Croix de la pastille grise d'une cachette fouillée vide. */
    marque: string;
    /** Pastille grise d'une cachette fouillée vide. */
    pastilleVide: string;
    /** « ? » brun sur la pastille crème d'une cachette à fouiller. */
    question: string;
    /** Contour doré pulsant au sol autour d'une cachette à fouiller. */
    contour: string;
    /** Halo doux au sol qui suit Chocolat pendant la démo. */
    halo: string;
    /** Gant blanc du doigt de première partie (blanc cassé, jamais #fff) et son trait. */
    gant: string;
    gantTrait: string;
  };
  /**
   * Marché du village (J3) : portillon, parvis, visages et accessoires des villageois (peau,
   * cheveux et vêtements viennent de VILLAGEOIS[].visuel), bulles dessinées, emplacements
   * d'achat (contour pointillé en feutrine, panneau, cadenas), mangeoire et abreuvoir.
   */
  marche: {
    arche: string;
    fleurs: readonly string[];
    parvis: string;
    parvisBord: string;
    yeux: string;
    reflet: string;
    joues: string;
    paille: string;
    arrosoir: string;
    carnet: string;
    crayon: string;
    loupe: string;
    verre: string;
    sacoche: string;
    baguette: string;
    foulard: string;
    bulle: string;
    bulleBord: string;
    bulleOmbre: string;
    /** Trait brun chaud des petits dessins des bulles (jamais noir pur). */
    trait: string;
    coeur: string;
    etoile: string;
    etoileBord: string;
    lait: string;
    pointille: string;
    /** Tapis de feutrine sous le contour d'un emplacement à acheter, et son liseré. */
    tapis: string;
    /** Halo doré doux autour d'un emplacement qu'on peut acheter. */
    halo: string;
    panneau: string;
    piece: string;
    pieceBord: string;
    cadenas: string;
    cadenasAnse: string;
    auge: string;
    augeBord: string;
  };
  /**
   * Déplacer un objet (placement libre) : dalles de feutrine translucides sur les cases où il
   * peut aller (vert menthe doux), case visée acceptée (menthe plus franc) ou refusée (rouge doux,
   * jamais agressif).
   */
  /** `anneau` : anneau lumineux sous l'objet soulevé par un appui long (boutons au-dessus). */
  placement: { libre: string; visee: string; refus: string; anneau: string };
  /**
   * Terrains à acheter (extensions) : petits piquets en bois, corde lâche, et friche à défricher
   * (rendu B : sol de terre, tuiles du genre `friche` de `sol.tuiles`).
   */
  terrain: {
    piquet: string;
    corde: string;
    /** Plaques d'herbe sauvage posées à plat sur la terre. */
    plaques: readonly string[];
    /** Buissons ronds en feutrine. */
    buissons: readonly string[];
    /** Galets lisses. */
    cailloux: readonly string[];
    /** Petite pousse (tige et feuilles). */
    pousse: string;
    /** Souche : écorce et dessus coupé (cerne clair). */
    souche: { ecorce: string; coupe: string };
    /** Petite brouette en bois et sa pelle. */
    brouette: { caisse: string; bord: string; roue: string; moyeu: string; pelle: string };
  };
  /**
   * Jardin des copains acheté (rendu C) : ruisseau (eau, reflets, berge), petit pont en bois,
   * pas japonais, massifs de fleurs (bleues, roses, violettes) sur leur feuillage, buissons.
   */
  jardin: {
    eau: string;
    reflet: string;
    berge: string;
    pont: string;
    pontBord: string;
    pierre: readonly string[];
    fleurs: readonly string[];
    coeur: string;
    feuillage: string;
    buisson: string;
  };
  /**
   * Potager et verger achetés (rendus CULT et ARBRE de Fabio, 15 décembre 2026) : bacs en bois
   * surélevés pleins de terre, légumes (carotte, salade, pissenlit) à chaque étape, arbres ronds
   * en feutrine (pommier, poirier, cerisier) et leurs fruits, petit décor (arrosoir, caisse,
   * panneau, panier, échelle), scintillement doré quand c'est prêt.
   */
  cultures: {
    bac: string;
    bacBord: string;
    terre: string;
    terreClair: string;
    graine: string;
    etiquette: string;
    pousse: string;
    fane: string;
    carotte: string;
    salade: string;
    saladeCoeur: string;
    pissenlitFeuille: string;
    pissenlitFleur: string;
    trou: string;
    tuteur: string;
    lien: string;
    tronc: string;
    feuillage: { pommier: string; poirier: string; cerisier: string };
    /** Bosses plus claires du feuillage (relief doux). */
    feuillageClair: { pommier: string; poirier: string; cerisier: string };
    fleurCerisier: string;
    pomme: string;
    poire: string;
    cerise: string;
    queue: string;
    feuilleFruit: string;
    etincelle: string;
    arrosoir: string;
    arrosoirBord: string;
    caisse: string;
    caisseBord: string;
    panier: string;
    panierBord: string;
    echelle: string;
    /** Grand pot en terre cuite de chaque arbre du verger (rendu PLANT-1), et son bord roulé. */
    pot: string;
    potBord: string;
    /** Remplissage de la barre de pousse (petits pots, parcelles) : vert herbe. */
    barre: string;
    /**
     * Garde-manger (rendu PLANT-1, 19 décembre 2026) : buffet en bois miel, son bord, le fond
     * des étagères ; botte de foin, sac de granulés en toile, son lien, les granulés.
     */
    buffet: string;
    buffetBord: string;
    buffetFond: string;
    foin: string;
    foinClair: string;
    sac: string;
    sacLien: string;
    granule: string;
  };
  /**
   * Boîte aux lettres (J5, cadeaux des copains) : boîte dodue en feutrine sur un poteau en bois,
   * petite porte plus claire, drapeau rouge qui se lève quand une lettre attend, et la lettre
   * (enveloppe crème au cœur rose) qui dépasse de la fente.
   */
  boite: {
    corps: string;
    corpsClair: string;
    poteau: string;
    poteauBord: string;
    drapeau: string;
    tige: string;
    bouton: string;
    lettre: string;
    cachet: string;
  };
  /**
   * Mini-jeu « La course » : l'arche de départ de la ferme (poteaux, fanions, damier) et la piste
   * en feutrine (couloirs cousus, bottes de foin, tunnels, pissenlits).
   */
  /**
   * Place des cristaux (coin des aventures, 19 décembre 2026) : un cristal en feutre par monde
   * (corps, reflet clair, emblème), leurs socles carrés et la lumière de la dalle de départ.
   */
  cristaux: {
    /** Un cristal par monde, plus celui du retour à la ferme (Mont Givre, rose au cœur). */
    mondes: Readonly<Record<MondeId | 'ferme', { corps: string; clair: string; embleme: string }>>;
    endormi: number;
    socle: string;
    socleBord: string;
    lumiere: string;
  };
  course: {
    poteau: string;
    poteauBord: string;
    corde: string;
    fanions: readonly string[];
    damierClair: string;
    damierFonce: string;
    piste: string;
    pisteBord: string;
    couture: string;
    herbe: string;
    herbeClaire: string;
    foin: string;
    foinLien: string;
    tunnel: string;
    tunnelInterieur: string;
    pissenlit: string;
    pissenlitCoeur: string;
    tige: string;
  };
  /** Balai posé contre la cabane et étincelles quand elle est sale (« touche pour nettoyer »). */
  menage: { manche: string; brosse: string; lien: string; etincelle: string };
  /**
   * Grands objets (rendus OBJET-17, 20 et 23 choisis par Fabio, 25 décembre 2026) : fontaine
   * carotte, grande roue, serre à champignons.
   */
  grandsObjets: {
    pierre: string;
    pierreClaire: string;
    carotte: string;
    carotteFoncee: string;
    eau: string;
    eauClaire: string;
    bois: string;
    boisClair: string;
    boisFonce: string;
    piste: string;
    fanions: readonly [string, string, string];
    vitre: string;
    terreau: string;
    bouton: string;
    /** Chapeau des champignons exotiques, du sommet au bord. */
    chapeau: readonly [string, string];
    pied: string;
  };
  /** Allures améliorées du garde-manger, de l'abreuvoir et de la mangeoire (28 décembre 2026). */
  ameliorations: Record<
    | 'bois'
    | 'boisClair'
    | 'boisFonce'
    | 'creux'
    | 'creme'
    | 'tuile'
    | 'tuileFoncee'
    | 'vert'
    | 'orange'
    | 'bleu'
    | 'bleuClair'
    | 'eau'
    | 'pierre'
    | 'or'
    | 'metal'
    | 'foin'
    | 'foinClair'
    | 'foinFonce'
    | 'carotte'
    | 'feuille'
    | 'toile',
    string
  > & { granules: readonly string[] };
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
    /** Brume chaude et pastel qui adoucit le fond de l'île (effet maquette). */
    brume: string;
  };
}

/** Couleurs du monde Neige (voir `Palette.neige`). */
export interface PaletteNeige {
  /** Neige feutrée : clair (dessus) et ombré (bleuté). */
  neige: string;
  neigeOmbre: string;
  /** Glace de la porte et de la grotte : clair, moyen, et le creux sombre de l'entrée. */
  glace: string;
  /** Glace plus soutenue des blocs de la porte de glace (elle reste bleue à l'ombre). */
  glaceVive: string;
  glaceClair: string;
  creux: string;
  /** Tranche de glace sous l'île du Mont Givre (dessus, puis plus soutenu), et ses glaçons. */
  tranche: string;
  trancheFoncee: string;
  /** Mare gelée : glace lisse, reflets, et voile givré du mur de glace de la grotte. */
  mare: string;
  mareReflet: string;
  givre: string;
  /** Sapin rond : feutre vert sapin (deux teintes) et tronc. */
  sapin: string;
  sapinClair: string;
  tronc: string;
  /** Joints bleutés de l'igloo. */
  joint: string;
  /** Rochers gris-lilas. */
  rocher: string;
  rocherClair: string;
  /** Tourbillon de la porte ouverte (cœur, bras, bord) et brume froide. */
  tourbillon: readonly [string, string, string];
  brume: string;
  /** Flocons qui tombent (jamais blanc pur). */
  flocon: string;
  /** Jauge de confiance au-dessus d'un Givre ou de Poupi : flocon gagné, flocon à gagner. */
  jauge: string;
  jaugeVide: string;
}

/** Le même hiver partout (porte de glace sur la ferme, décor du Mont Givre). */
const HIVER: PaletteNeige = {
  neige: '#f6f8fc',
  neigeOmbre: '#dfe9f4',
  glace: '#a9d9f2',
  glaceVive: '#7fc0ec',
  glaceClair: '#d6effb',
  creux: '#5b86b3',
  tranche: '#c4e2f4',
  trancheFoncee: '#a7cdea',
  mare: '#b4ddf3',
  mareReflet: '#eaf7fd',
  givre: '#dcf1fb',
  sapin: '#5fa597',
  sapinClair: '#86c3b3',
  tronc: '#9a6a4a',
  joint: '#bcd8ef',
  rocher: '#a99db4',
  rocherClair: '#c7bccd',
  tourbillon: ['#f4fbff', '#8fcdf3', '#b9a9ee'],
  brume: '#eef7fd',
  flocon: '#fbfdff',
  jauge: '#5aaee6',
  jaugeVide: '#d3e3f0',
};

/** La prairie de la ferme de départ (cabane de Mimou et Poupi). */
const PRAIRIE: Palette = {
  lumiere: {
    // Pastel « bonbon » des rendus Gemini (retour de Fabio : trop lumineux) : lumière plus
    // douce et plus chaude, ciel bleu poudré qui fond vers une pêche claire à l'horizon.
    ciel: '#a9c8f0',
    sol: '#c8906a',
    soleil: '#ffd2ae',
    ombre: '#4a4030',
    // Fond (retours de Fabio du 12 décembre 2026) : bleu pastel en haut, pêche claire à
    // l'horizon ; en dessous, la brume pastel où s'efface le pré sans fin (25 décembre 2026).
    cielHaut: '#9ccbf0',
    cielMilieu: '#cfe4f4',
    cielBas: '#fbe6d4',
    horizon: '#f1ecd6',
    solLoin: '#f6e3cf',
    solLoinFonce: '#ecdff0',
  },
  sol: {
    herbe: ['#b6de7c', '#a7d36b'],
    chemin: ['#efd5ad', '#e8cca0'],
    pierre: ['#e2dbd2', '#d6cec3'],
    terre: '#b07a58',
    terreFoncee: '#946348',
    joint: '#93c45e',
    herbeBord: '#9fca68',
    velours: '#f4f8d8',
    tuiles: {
      herbe: ['#b6de7c', '#a9d46d'],
      chemin: ['#f8e4bf', '#f1d9b0'],
      terre: ['#b98462', '#ae7957'],
      sable: ['#f6dfb2', '#efd5a2'],
      eau: ['#a3d8f2', '#96cfee'],
      paille: ['#f2d97f', '#eacf72'],
      plancher: ['#e2c29a', '#d9b88e'],
      neige: ['#f8fafd', '#eef3f9'],
      glace: ['#d2ecf9', '#c4e4f5'],
      roche: ['#857282', '#7a6878'],
      mousse: ['#86c46e', '#7bba63'],
      // Terrain à acheter (extensions) : la terre douce de la friche à défricher (rendu B).
      friche: ['#c9a27a', '#c29a71'],
      // Place des cristaux (coin des aventures) : dalles de pierre claire.
      dalle: ['#e6e3ee', '#dad6e6'],
      // Piste de la course : sable chaud, bien distinct de la route.
      piste: ['#f2c287', '#eab77a'],
    },
  },
  deco: { fleurs: ['#ff7eb6', '#ffd23f', '#ffffff', '#b38bff'], touffe: '#8cba62' },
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
  maison: {
    bois: '#dcae8f',
    boisClair: '#e9c49a',
    poteau: '#c98f68',
    cheville: '#b4784f',
    toit: '#ecd2bd',
    toitBord: '#a56b48',
    porte: '#a8643a',
    vitre: '#bfe6f7',
    solCabane: '#ead2b0',
    solDormir: '#c9b3e6',
    solManger: '#f6e3a1',
    solJouer: '#a8e0c8',
    panneauCabane: '#f0dcc0',
    panneauDormir: '#ddd0f0',
    panneauManger: '#f9eec4',
    panneauJouer: '#c9eedd',
    paille: '#eccb6a',
    coussin: '#b79ee0',
    biberon: '#7fb6f5',
    gamelle: '#d9734a',
    carotte: '#f08a3a',
    balleA: '#f08a7a',
    balleB: '#f6c445',
    balleC: '#7fb6f5',
    buche: '#9a6a3c',
    tunnel: '#c3a8e0',
    couture: '#faf0d8',
    creux: '#6f5a86',
    fantomeOk: '#6fe0ac',
    fantomeNon: '#f28a80',
    place: '#fff4b0',
  },
  repas: {
    foin: '#e9c75a',
    foinClair: '#ffe68a',
    gamelle: '#4aa8ff',
    gamelleBord: '#2f8ae6',
    carotte: '#ff8a1f',
    salade: '#5ed65e',
    pomme: '#ff6b5e',
    concombre: '#9fe07a',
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
  nid: {
    panier: '#e9bb8a',
    panierBord: '#d9a26c',
    coussin: '#f6c3d2',
    coussinClair: '#fde4ec',
    foin: '#f0d273',
    foinClair: '#fbe7a4',
    barre: '#ff8fb8',
    dore: '#f2b93b',
    doreClair: '#fff1b8',
    lueur: '#ffe9a6',
  },
  porte: { cadre: '#8fd6bd', creme: '#f6efd9' },
  neige: HIVER,
  cacheCache: {
    paille: '#e2bd5c',
    pailleClair: '#f6dc8e',
    pailleFonce: '#c99a3f',
    ficelle: '#ee8a6c',
    empreinte: '#8a5a3a',
    fouillee: '#e6d8b4',
    marque: '#8c8378',
    pastilleVide: '#d8d2c8',
    question: '#7a4a26',
    contour: '#ffb52e',
    halo: '#ffd84a',
    gant: '#faf5ee',
    gantTrait: '#8a6a4a',
  },
  marche: {
    arche: '#e9c48f',
    fleurs: ['#ff7eb6', '#ffd23f', '#b38bff'],
    parvis: '#efd5ad',
    parvisBord: '#b07a58',
    yeux: '#2b2140',
    reflet: '#ffffff',
    joues: '#ffa8bf',
    paille: '#f3d98a',
    arrosoir: '#7fb6f5',
    carnet: '#ff9fc4',
    crayon: '#e27a24',
    loupe: '#4a5a7a',
    verre: '#cdeeff',
    sacoche: '#a8744a',
    baguette: '#e2a85c',
    foulard: '#d35b45',
    bulle: '#fdf0d5',
    bulleBord: '#ffffff',
    bulleOmbre: 'rgba(74,59,44,0.28)',
    trait: '#4a3b2c',
    coeur: '#ff5f8f',
    etoile: '#ffd23f',
    etoileBord: '#f2a93b',
    lait: '#faf5ee',
    pointille: '#e8a92e',
    tapis: '#fdf0d5',
    halo: '#ffd23f',
    panneau: '#d19c60',
    piece: '#ffd23f',
    pieceBord: '#e8a92e',
    cadenas: '#b9c3cf',
    cadenasAnse: '#8f9aa8',
    auge: '#d19c60',
    augeBord: '#b07a48',
  },
  placement: { libre: '#6fe0ac', visee: '#3fcf8e', refus: '#f28a80', anneau: '#fff3cf' },
  terrain: {
    piquet: '#c98f55',
    corde: '#efdcb4',
    plaques: ['#a9c86c', '#9dbf60', '#b3d077'],
    buissons: ['#7fae4c', '#8cba58', '#73a345'],
    cailloux: ['#c9c4bd', '#b9b4ae', '#d6d1c9'],
    pousse: '#86bf4f',
    souche: { ecorce: '#a9764a', coupe: '#e8c897' },
    brouette: {
      caisse: '#d19c60',
      bord: '#b07a45',
      roue: '#8a5a35',
      moyeu: '#e9c48f',
      pelle: '#c9cfd8',
    },
  },
  jardin: {
    eau: '#7fc4f2',
    reflet: '#d4eeff',
    berge: '#7fb04f',
    pont: '#d19c60',
    pontBord: '#b07a45',
    pierre: ['#d9d3c7', '#c9c2b5'],
    fleurs: ['#7fa8f5', '#ff8fbf', '#b38bff', '#a9d0ff', '#ffb3d1', '#9a7bea'],
    coeur: '#ffe08a',
    feuillage: '#79b04b',
    buisson: '#86bd57',
  },
  cultures: {
    bac: '#d19c60',
    bacBord: '#b07a45',
    terre: '#7d5232',
    terreClair: '#946540',
    graine: '#e0b676',
    etiquette: '#fdf0d5',
    pousse: '#8fcf55',
    fane: '#7cc04f',
    carotte: '#f08a2c',
    salade: '#9ccf55',
    saladeCoeur: '#c4e47a',
    pissenlitFeuille: '#78b548',
    pissenlitFleur: '#ffd23f',
    trou: '#5e3c24',
    tuteur: '#e9c48f',
    lien: '#ff8fbf',
    tronc: '#a8744a',
    feuillage: { pommier: '#6fae45', poirier: '#a3c75a', cerisier: '#f5b3cb' },
    feuillageClair: { pommier: '#86c25a', poirier: '#b8d872', cerisier: '#fbcadb' },
    fleurCerisier: '#fff0f5',
    pomme: '#e8463c',
    poire: '#cfdc5e',
    cerise: '#d9304a',
    queue: '#7a5232',
    feuilleFruit: '#6fb04a',
    etincelle: '#ffe27a',
    arrosoir: '#9cc3e0',
    arrosoirBord: '#7aa3c4',
    caisse: '#d19c60',
    caisseBord: '#b07a45',
    panier: '#c98f55',
    panierBord: '#a8743f',
    echelle: '#d19c60',
    pot: '#c9683f',
    potBord: '#dd8455',
    barre: '#8ab933',
    buffet: '#dba566',
    buffetBord: '#c08448',
    buffetFond: '#a8713f',
    foin: '#f0c955',
    foinClair: '#f8dd86',
    sac: '#ead3a8',
    sacLien: '#b07a45',
    granule: '#9a6a3c',
  },
  boite: {
    corps: '#8cc4f5',
    corpsClair: '#fdf0d5',
    poteau: '#e9c48f',
    poteauBord: '#d19c60',
    drapeau: '#e94b3c',
    tige: '#faf5ee',
    bouton: '#ffd23f',
    lettre: '#fdf0d5',
    cachet: '#ff5f8f',
  },
  cristaux: {
    mondes: {
      neige: { corps: '#5fb8ec', clair: '#bfe9ff', embleme: '#ffffff' },
      volcan: { corps: '#ec6a3c', clair: '#ffb37c', embleme: '#ffd36a' },
      espace: { corps: '#6447c4', clair: '#a991ee', embleme: '#ffe08a' },
      jungle: { corps: '#5fae45', clair: '#a8dc86', embleme: '#eaffd6' },
      ferme: { corps: '#e8507c', clair: '#ff9fbb', embleme: '#fff4f7' },
    },
    // Un monde encore fermé : son cristal est terne (mélangé à ce gris doux).
    endormi: 0.15,
    socle: '#f4f0f8',
    socleBord: '#cbc4d8',
    lumiere: '#bfe8ff',
  },
  course: {
    poteau: '#e9c48f',
    poteauBord: '#d19c60',
    corde: '#fdf0d5',
    fanions: ['#ff8fb1', '#ffd23f', '#8cc4f5', '#b9a3f0', '#9be08a'],
    damierClair: '#fdf6ea',
    damierFonce: '#5b4a42',
    piste: '#8fa79a',
    pisteBord: '#7d9688',
    couture: '#fdf0d5',
    herbe: '#8fcf6a',
    herbeClaire: '#a8dc84',
    foin: '#e8c66a',
    foinLien: '#b98a4a',
    tunnel: '#c3a6ee',
    tunnelInterieur: '#9a7fd0',
    pissenlit: '#ffd23f',
    pissenlitCoeur: '#ffb020',
    tige: '#6fb54e',
  },
  menage: { manche: '#4aa8ff', brosse: '#ffd23f', lien: '#ff6fa8', etincelle: '#fff27a' },
  grandsObjets: {
    pierre: '#ead9c4',
    pierreClaire: '#f6ead9',
    carotte: '#cbbca8',
    carotteFoncee: '#9c8d7b',
    eau: '#62d2cb',
    eauClaire: '#b4efe9',
    bois: '#e3ac60',
    boisClair: '#f0c580',
    boisFonce: '#c98d47',
    piste: '#e6bfa0',
    fanions: ['#e0566a', '#f2cf4a', '#6fb7ea'],
    vitre: '#fbf6ee',
    terreau: '#5b3b2e',
    bouton: '#f0a9a0',
    chapeau: ['#f0646a', '#8a5fd0'],
    pied: '#f7e3d0',
  },
  ameliorations: {
    bois: '#d99f5c',
    boisClair: '#ecc083',
    boisFonce: '#b97a40',
    creux: '#8a5a34',
    creme: '#fbf1dc',
    tuile: '#e0805a',
    tuileFoncee: '#c4643f',
    vert: '#8fc09a',
    orange: '#f5a566',
    bleu: '#7cc3ea',
    bleuClair: '#b5e0f7',
    eau: '#4fa9e2',
    pierre: '#f3e3cb',
    or: '#f6bf3c',
    metal: '#cfd4da',
    foin: '#dcbc52',
    foinClair: '#f0d980',
    foinFonce: '#c4a03c',
    carotte: '#f08a3c',
    feuille: '#8bc34a',
    toile: '#e9d3b4',
    granules: ['#c98a5a', '#e39a5c', '#a9b45c', '#d9795a'],
  },
  ambiance: {
    nuage: '#fffaf2',
    nuageOmbre: '#ffe9d2',
    caillou: ['#d8d0c4', '#c7bdae', '#e4dccf'],
    champignon: { pied: '#faf5ee', chapeau: ['#e8564a', '#f08a3c'], points: '#faf5ee' },
    papillons: ['#ff8fc0', '#ffc93d', '#a98bff', '#6fd0ff'],
    corpsPapillon: '#5a4636',
    pollen: '#ffe7a0',
    herbeHaute: ['#9fcb66', '#b0d67a', '#93c25c'],
    brume: '#f6e3cf',
  },
};

/**
 * Le Mont Givre (J7, rendu NEIGE-B1 choisi par Fabio) : même look que la ferme, sous un ciel
 * lavande et rose pastel ; lumière plus froide, ombres bleutées. Le reste (cochons d'Inde,
 * barres, bulles) garde les couleurs de la Prairie.
 */
const MONT_GIVRE: Palette = {
  ...PRAIRIE,
  lumiere: {
    ciel: '#c9cdf4',
    sol: '#dcbcd0',
    soleil: '#ffe4d6',
    ombre: '#4a4766',
    cielHaut: '#bfb3ea',
    cielMilieu: '#dccbee',
    cielBas: '#f6d6e4',
    horizon: '#f5dfea',
    solLoin: '#e9d2ea',
    solLoinFonce: '#dbc2e3',
  },
  sol: {
    ...PRAIRIE.sol,
    terre: HIVER.tranche,
    terreFoncee: HIVER.trancheFoncee,
    joint: HIVER.neigeOmbre,
    herbeBord: HIVER.neigeOmbre,
    velours: '#fbfdff',
  },
  ambiance: {
    ...PRAIRIE.ambiance,
    nuage: '#fcf7fc',
    nuageOmbre: '#e8d8ee',
    brume: '#eadcf0',
  },
};

/** Couleurs propres au monde Volcan (rendu VOLCAN-0 validé par Fabio, 25 décembre 2026). */
export const TEINTES_VOLCAN = {
  /** Joints lumineux entre les cases, comme de fines coulées de lave. */
  joint: '#ff7a2e',
  /** Lave : cœur, clair, creux, et la mousse des bulles. */
  lave: '#ff8324',
  laveClaire: '#ffc163',
  laveSombre: '#f0702c',
  mousse: '#ffd99a',
  /** Rebord caramel de la mare. */
  caramel: '#a5603c',
  caramelClair: '#c98352',
  /** Arbres de braise et arbres de charbon. */
  braises: ['#d0675a', '#df7d52', '#e59254', '#eab263', '#c56058'],
  charbons: ['#6b6570', '#79717c', '#5f5964'],
  /** Basalte des rochers et des petits volcans. */
  basalte: '#6f6470',
  basalteClair: '#8d808c',
  volcan: '#96706c',
  volcanClair: '#b98f86',
  /** Pierres de la rivière : grise, son anneau de feutre crème, et l'orange qui coule vite. */
  pierre: '#8fa0b4',
  pierreClaire: '#b7c4d2',
  anneau: '#f3dfbd',
  braise: '#ff9a3d',
  fumee: '#f3e6e6',
  creux: '#3a2430',
  etincelle: '#ffcf6b',
} as const;

/** Le Mont Braise : cases prune et chocolat, brume pêche, lumière de fin de journée. */
const MONT_BRAISE: Palette = {
  ...PRAIRIE,
  lumiere: {
    ciel: '#e9b6b4',
    sol: '#c2664a',
    soleil: '#ffd0a4',
    ombre: '#2a1a24',
    cielHaut: '#e59a86',
    cielMilieu: '#f1b79d',
    cielBas: '#f8d3b8',
    horizon: '#f3c3a8',
    solLoin: '#e8b09c',
    solLoinFonce: '#d99c96',
  },
  sol: {
    ...PRAIRIE.sol,
    terre: '#6b4054',
    terreFoncee: '#4a2f3c',
    joint: TEINTES_VOLCAN.joint,
    herbeBord: '#6b4054',
    velours: '#e8b0a8',
    tuiles: { ...PRAIRIE.sol.tuiles, roche: ['#8a6580', '#66505f'] },
  },
  ambiance: {
    ...PRAIRIE.ambiance,
    nuage: '#fbe3d8',
    nuageOmbre: '#efc3b4',
    caillou: ['#6f6470', '#857a86', '#5a505c'],
    brume: '#fbd0b6',
  },
};

/** Couleurs propres au monde Jungle (rendu JUNGLE-0 validé par Fabio, 25 décembre 2026). */
export const TEINTES_JUNGLE = {
  eau: '#3fc4c9',
  eauClaire: '#a8f0e6',
  eauSombre: '#2aa3b4',
  ecume: '#f2fffb',
  /** Mousse des rebords et des cases. */
  mousse: '#6fa84f',
  mousseClaire: '#b4dc84',
  /** Lumière sur les feuilles. */
  reflet: '#d8f0a0',
  palmes: ['#74b84a', '#5da24a', '#8cc653'],
  fougeres: ['#6cb04c', '#4f9a52', '#8ac25a'],
  feuilles: ['#3f8f5a', '#58a558', '#2f7f5c', '#7ab850'],
  houppiers: ['#6fa552', '#7fb45c', '#5f9850'],
  tronc: '#8a5a3c',
  troncClair: '#a06a45',
  ecorce: '#c99568',
  noix: '#7a4a30',
  pierre: '#9a9c94',
  pierreClaire: '#cfd3c6',
  roses: ['#f07fa8', '#f4a0bc'],
  jaune: '#f6b04c',
  coeur: '#ffd257',
  lueur: '#ffe89a',
  creux: '#3a2a1e',
  /** Fond d'un canal à sec. */
  creuxCanal: '#4a5a34',
  papillons: [
    ['#ff7a5c', '#4fc3e8'],
    ['#ffc93d', '#ff8fc0'],
    ['#6fd0ff', '#a98bff'],
  ],
  pollen: '#fff0a8',
} as const;

/** Le Val Liane : cases de mousse émeraude et sarcelle, brume menthe, soleil doux. */
const VAL_LIANE: Palette = {
  ...PRAIRIE,
  lumiere: {
    ciel: '#c4ecd8',
    sol: '#7fae6a',
    soleil: '#fff0c4',
    ombre: '#17362c',
    cielHaut: '#8fd3c0',
    cielMilieu: '#b4e4d0',
    cielBas: '#d8f2de',
    horizon: '#c4ead4',
    solLoin: '#a9dcc2',
    solLoinFonce: '#97cfb8',
  },
  sol: {
    ...PRAIRIE.sol,
    terre: '#6d4a34',
    terreFoncee: '#523626',
    joint: '#3f8a5a',
    herbeBord: '#4f9a5a',
    velours: '#c8e8b4',
    tuiles: { ...PRAIRIE.sol.tuiles, herbe: ['#78b65a', '#459478'] },
  },
  ambiance: {
    ...PRAIRIE.ambiance,
    nuage: '#ecf9ee',
    nuageOmbre: '#c4e6d2',
    caillou: ['#9a9c94', '#b4b8a8', '#868a80'],
    brume: '#c0ead2',
  },
};

/** Couleurs propres au monde Espace (rendus ESPACE-* validés par Fabio, 25 décembre 2026). */
export const TEINTES_ESPACE = {
  /** Poussière d'étoiles du cratère. */
  poussiere: '#6f6fc4',
  poussiereClaire: '#a8f0e0',
  poussiereSombre: '#3f3a86',
  etincelle: '#ffe9a8',
  /** Rebord des cratères, cailloux et mousse de lune. */
  lune: '#8f7fbe',
  luneClaire: '#cbbcec',
  luneSombre: '#5f5296',
  /** Arbres en boules empilées. */
  arbres: ['#9a70b4', '#e08496', '#f0c274', '#5a8e92', '#b7709f', '#efa88c', '#ab9bd0', '#d98bab'],
  boules: ['#5fcf9f', '#f08a9c', '#7ec4ea', '#f3a86a', '#b08ae0'],
  tronc: '#7a4f5c',
  cristal: '#f6dcf6',
  cristaux: ['#7fd8e8', '#c79af0', '#f7a8d0'],
  reflet: '#ffe6f6',
  etoile: '#ffd766',
  etoiles: ['#ffd766', '#f49a7c', '#7fd6a8', '#b99bf0'],
  /** La lune de la Comète, en mousse jaune. */
  fromage: '#f5dc72',
  fromageOmbre: '#d9b64e',
  /** Planètes à bandes : trois teintes, puis l'anneau. */
  planetes: [
    ['#f07fa8', '#f8a8c0', '#d9608f', '#f6a0c0'],
    ['#f2b45e', '#fbd78e', '#e08f56', '#f7d08a'],
    ['#6fb4e6', '#a6dcf2', '#5b8fd0', '#f4a6cc'],
    ['#6fd0b0', '#a9ecd0', '#4aa99a', '#f6d27e'],
    ['#a883e0', '#cdb2f4', '#8a62c8', '#8fd8ea'],
  ],
  fusee: '#f7f1f4',
  fuseeBout: '#f2829c',
  fuseeAiles: '#f0a24e',
  hublot: '#5fc4e0',
  flamme: '#ffb347',
  or: '#ffc94a',
  orClair: '#ffe48c',
  cape: '#e8505c',
  verre: '#dff2ff',
  caillou: '#9a86a8',
  caillouClair: '#d3c2d8',
  terre: '#6fa85a',
  terreFoncee: '#8a7a5c',
} as const;

/** La Baie des Comètes : cases lavande et bleu nuit, brume lilas, ciel étoilé. */
const BAIE_COMETES: Palette = {
  ...PRAIRIE,
  lumiere: {
    ciel: '#cfc4f8',
    sol: '#8d6fb8',
    soleil: '#ffe2ee',
    ombre: '#1d1646',
    cielHaut: '#2c2168',
    cielNuit: '#543a96',
    cielMilieu: '#8558b4',
    cielBas: '#c68fd2',
    horizon: '#c6b3e6',
    solLoin: '#b9a6de',
    solLoinFonce: '#a693d2',
    etoiles: '#fff6dc',
  },
  sol: {
    ...PRAIRIE.sol,
    terre: '#4b3f78',
    terreFoncee: '#372d60',
    joint: '#5b4c94',
    herbeBord: '#6f5fae',
    velours: '#dccff8',
    tuiles: { ...PRAIRIE.sol.tuiles, herbe: ['#b9a2d6', '#6d6aa6'] },
  },
  ambiance: {
    ...PRAIRIE.ambiance,
    nuage: '#d9c8f0',
    nuageOmbre: '#a98fd0',
    caillou: ['#8f7fbe', '#a798d2', '#7a6cae'],
    brume: '#c3a9e6',
  },
};

export const PALETTES = {
  prairie: PRAIRIE,
  neige: MONT_GIVRE,
  volcan: MONT_BRAISE,
  jungle: VAL_LIANE,
  espace: BAIE_COMETES,
} as const satisfies Record<string, Palette>;

export type MondeScene = keyof typeof PALETTES;
