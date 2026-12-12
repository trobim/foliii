/**
 * Niveaux de qualité du rendu (douceur contre fluidité). Le jeu vise 60 images/s : il démarre à
 * un niveau choisi d'après l'appareil, puis baisse tout seul s'il ralentit (et remonte s'il a de
 * la marge). Rien ici ne touche à Three.js : de simples réglages, testés à part.
 */
export type NiveauQualite = 'haute' | 'moyenne' | 'basse';

export interface ReglagesQualite {
  /** Densité de pixels maximale du canvas. */
  dpr: number;
  /** Échantillons d'anticrénelage (MSAA) de la passe de rendu. */
  msaa: number;
  /** Occlusion ambiante : 0 = aucune, sinon nombre d'échantillons par pixel. */
  occlusion: number;
  /** Occlusion calculée en demi-résolution (moins chère, un peu plus floue). */
  occlusionDemi: boolean;
  /** Taille de la carte d'ombre (côté, en pixels). */
  ombre: number;
  /** Flou des bords d'ombre (rayon PCF, en pixels de la carte d'ombre). */
  rayonOmbre: number;
  /**
   * Part de la taille de l'écran à laquelle la 3D est calculée (1 = pleine netteté), étirée
   * ensuite à la taille de l'écran. Les boutons et textes, hors du canvas, restent nets.
   */
  echelle: number;
}

export const QUALITES: Readonly<Record<NiveauQualite, ReglagesQualite>> = {
  haute: {
    dpr: 2,
    msaa: 4,
    occlusion: 12,
    // Demi-résolution aussi en haute : l'occlusion est relue floue (niveau de mipmap 1,5, soit
    // déjà une demi-résolution), le calcul en pleine résolution ne se voyait pas et coûtait
    // quatre fois plus (mesuré sur un ordinateur à carte graphique Intel).
    occlusionDemi: true,
    ombre: 2048,
    rayonOmbre: 6,
    echelle: 1,
  },
  moyenne: {
    dpr: 1.5,
    msaa: 4,
    occlusion: 8,
    occlusionDemi: true,
    ombre: 2048,
    rayonOmbre: 6,
    echelle: 1,
  },
  basse: {
    dpr: 1,
    msaa: 2,
    occlusion: 0,
    occlusionDemi: true,
    ombre: 1024,
    rayonOmbre: 3,
    echelle: 1,
  },
};

/**
 * Réglages d'un niveau pour un appareil. Téléphones et tablettes : `QUALITES` tel quel.
 * Ordinateur (souris) : choix de Fabio du 12 décembre 2026, « un peu de netteté 3D » plutôt que
 * perdre des effets. Les crans plus bas gardent l'occlusion et les ombres douces ; ils passent
 * l'anticrénelage de 4 à 2 échantillons (sur une carte graphique d'ordinateur portable, le ×4
 * coûtait près de la moitié de l'image, alors qu'il est presque gratuit sur téléphone) et
 * calculent la 3D à 80 % puis 67 % de la taille de l'écran.
 */
export function reglagesPour(niveau: NiveauQualite, a: Appareil): ReglagesQualite {
  const r = QUALITES[niveau];
  if (a.tactile || niveau === 'haute') return r;
  const effets = { ...QUALITES.moyenne, msaa: 2 };
  return niveau === 'moyenne' ? { ...effets, echelle: 0.8 } : { ...effets, echelle: 0.67 };
}

/**
 * Seuils du réglage automatique (images/s, d'après la fréquence d'écran mesurée) : en dessous
 * du premier on baisse d'un cran, au-dessus du second on peut remonter. Téléphones et tablettes
 * gardent ceux de PerformanceMonitor. Sur un ordinateur à 60 Hz, son seuil bas (40) laissait le
 * jeu à 43 images/s en haute qualité sans jamais rien alléger.
 */
export function seuilsFluidite(frequence: number, a: Appareil): [number, number] {
  if (frequence > 100) return [60, 100];
  return a.tactile ? [40, 60] : [50, 58];
}

const ORDRE: readonly NiveauQualite[] = ['basse', 'moyenne', 'haute'];

export function baisser(n: NiveauQualite): NiveauQualite {
  return ORDRE[Math.max(0, ORDRE.indexOf(n) - 1)] ?? 'basse';
}

export function monter(n: NiveauQualite, plafond: NiveauQualite = 'haute'): NiveauQualite {
  const i = Math.min(ORDRE.indexOf(n) + 1, ORDRE.indexOf(plafond));
  return ORDRE[Math.max(i, ORDRE.indexOf(n))] ?? n;
}

export interface Appareil {
  /** Écran tactile sans souris (téléphone, tablette). */
  tactile: boolean;
  /** Plus petit côté de l'écran en px CSS. */
  petitCote: number;
}

/**
 * Niveau de départ : un ordinateur démarre en haute qualité, une tablette ou un téléphone en
 * qualité moyenne (le réglage automatique descend ensuite en basse s'il le faut).
 */
export function qualiteDeDepart(a: Appareil): NiveauQualite {
  return a.tactile ? 'moyenne' : 'haute';
}

/** Niveau le plus haut permis sur l'appareil (un téléphone ne monte jamais en haute). */
export function plafondQualite(a: Appareil): NiveauQualite {
  return a.tactile && a.petitCote < 600 ? 'moyenne' : 'haute';
}
