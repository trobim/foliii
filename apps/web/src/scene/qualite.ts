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
}

export const QUALITES: Readonly<Record<NiveauQualite, ReglagesQualite>> = {
  haute: {
    dpr: 2,
    msaa: 4,
    occlusion: 12,
    occlusionDemi: false,
    ombre: 2048,
    rayonOmbre: 6,
  },
  moyenne: {
    dpr: 1.5,
    msaa: 4,
    occlusion: 8,
    occlusionDemi: true,
    ombre: 2048,
    rayonOmbre: 6,
  },
  basse: {
    dpr: 1,
    msaa: 2,
    occlusion: 0,
    occlusionDemi: true,
    ombre: 1024,
    rayonOmbre: 3,
  },
};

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
