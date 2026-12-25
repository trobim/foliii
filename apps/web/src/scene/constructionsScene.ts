/**
 * Les constructions de J6 (cachettes, tunnel, jouets, sol tout doux, aire de jeu) vues
 * par la scène. Module pur (pas de Three.js) : testé seul.
 *
 * Chaque construction est une brique de la grille (skill `style-foliii`) : son modèle Meshy est
 * mis à l'échelle pour remplir son emprise en cases (une case = 1 unité), moins une petite marge,
 * posé au sol (dessous à y = 0), centré sur son emprise, sans rien qui déborde. Ses cases sont des
 * obstacles pour les cochons d'Inde comme celles des autres objets posés (`casesOccupees`).
 */
import type { ObjetId } from '@foliii/content';
import type { NomModele } from './Modele';
import { tailleObjet } from './placementScene';

/**
 * Les constructions (ObjetId = AchatId), dans l'ordre de dessin : celles de J6 (modèles Meshy), puis
 * les grands objets du 25 décembre 2026 (formes en code, GrandsObjets3D.tsx).
 */
export const CONSTRUCTIONS = [
  'cachetteMaison',
  'cachetteFoin',
  'jouets',
  'tunnel',
  'solDoux',
  'aireJeu',
  'fontaine',
  'grandeRoue',
  'serre',
] as const satisfies readonly ObjetId[];

export type ConstructionId = (typeof CONSTRUCTIONS)[number];

/** Les grands objets, dessinés en code : pas de fichier à télécharger. */
export const GRANDS_OBJETS = ['fontaine', 'grandeRoue', 'serre'] as const;
export type GrandObjetId = (typeof GRANDS_OBJETS)[number];
export type ConstructionMeshyId = Exclude<ConstructionId, GrandObjetId>;

export const estGrandObjet = (id: ConstructionId): id is GrandObjetId =>
  (GRANDS_OBJETS as readonly ConstructionId[]).includes(id);

export function estConstruction(id: ObjetId): id is ConstructionId {
  return (CONSTRUCTIONS as readonly ObjetId[]).includes(id);
}

/** Comment un modèle remplit son emprise (voir `cadrerEmprise`). */
export interface ReglageCadre {
  /** Marge laissée de chaque côté de l'emprise (les cases voisines restent libres). */
  marge: number;
  /** Hauteur maximale du modèle posé (unités) : au-delà, il est tassé en hauteur. */
  hauteurMax: number;
  /**
   * Étirement permis sur x ou z par rapport à l'échelle commune (1 : jamais déformé). Le tunnel,
   * un peu court pour ses 2 cases, s'allonge ainsi jusqu'au bout de son emprise.
   */
  etirementMax: number;
}

export interface ReglageConstruction extends ReglageCadre {
  /** Modèle Meshy (`MODELES` de Modele.tsx). Tous regardent vers +z (porte, portillon), au besoin après `tourne`. */
  modele: NomModele;
  /** Opacité de l'ombre douce au sol (plus légère sous les briques plates). */
  ombre: number;
  /**
   * Quart de tour (radians, autour de y) qui remet le modèle face à +z, quand le modèle Meshy
   * regarde ailleurs : Meshy a mis la porte de la cachette maison sur son côté droit (+x).
   */
  tourne?: number;
}

/** Marge commune (comme la mangeoire et l'abreuvoir, `MARGE_EMPRISE` d'Achats3D). */
const MARGE = 0.06;

/**
 * Réglages de chaque construction (modèles « jeux-* », repensés à la taille des cochons d'Inde,
 * choix de Fabio du 15 décembre 2026) : un cochon d'Inde fait environ 1,6 × 0,9 × 0,8 unité, la
 * porte de la cachette et le tube du tunnel sont à sa taille. Les briques plates (sol tout doux,
 * aire de jeu) restent basses pour qu'on voie les cochons d'Inde derrière.
 */
export const REGLAGES: Readonly<Record<ConstructionMeshyId, ReglageConstruction>> = {
  cachetteMaison: {
    modele: 'cachetteMaison',
    marge: MARGE,
    hauteurMax: 1.6,
    etirementMax: 1,
    ombre: 0.4,
    tourne: -Math.PI / 2,
  },
  cachetteFoin: {
    modele: 'cachetteFoin',
    marge: MARGE,
    hauteurMax: 1.5,
    etirementMax: 1,
    ombre: 0.4,
  },
  jouets: { modele: 'jouets', marge: MARGE, hauteurMax: 0.95, etirementMax: 1, ombre: 0.4 },
  tunnel: { modele: 'tunnel', marge: MARGE, hauteurMax: 1, etirementMax: 1.3, ombre: 0.4 },
  solDoux: { modele: 'solDoux', marge: MARGE, hauteurMax: 0.8, etirementMax: 1, ombre: 0.3 },
  aireJeu: { modele: 'aireJeu', marge: MARGE, hauteurMax: 0.9, etirementMax: 1, ombre: 0.3 },
};

/**
 * Échelle (x, y, z) qui fait tenir un modèle de dimensions `dims` (x, y, z, dans son repère) dans
 * une emprise `largeur` × `profondeur` moins la marge, et sous `hauteurMax` : échelle commune
 * (la plus petite des deux qui tiennent), puis x et z étirés jusqu'à `etirementMax` fois si leur
 * côté a encore de la place, et y tassé si le modèle est trop haut. Jamais au-delà de l'emprise.
 */
export function cadrerEmprise(
  dims: readonly [number, number, number],
  largeur: number,
  profondeur: number,
  r: ReglageCadre,
): [number, number, number] {
  const [dx, dy, dz] = dims.map((d) => Math.max(d, 1e-6)) as [number, number, number];
  const sx = Math.max(0, largeur - 2 * r.marge) / dx;
  const sz = Math.max(0, profondeur - 2 * r.marge) / dz;
  const s = Math.min(sx, sz);
  const etire = Math.max(1, r.etirementMax);
  return [Math.min(sx, s * etire), Math.min(s, r.hauteurMax / dy), Math.min(sz, s * etire)];
}

/** Emprise d'une construction à la rotation 0 (largeur selon x, profondeur selon z), en unités. */
export function empriseConstruction(id: ConstructionId): { largeur: number; profondeur: number } {
  return tailleObjet(id);
}

/** Taille de l'ombre douce au sol (largeur x, profondeur z) : l'emprise, un peu en retrait. */
export function ombreConstruction(id: ConstructionId): [number, number] {
  const { largeur, profondeur } = empriseConstruction(id);
  return [largeur - 0.1, profondeur - 0.1];
}

/**
 * Modèles des constructions à précharger : seulement celles qui sont dans la ferme (achetées) ou
 * qu'on peut acheter maintenant (`achetables`). Les autres attendent (jeu léger).
 */
export function modelesAPrecharger(
  presents: readonly ObjetId[],
  achetables: readonly ObjetId[] = [],
): NomModele[] {
  const voulus = new Set<ObjetId>([...presents, ...achetables]);
  return CONSTRUCTIONS.flatMap((id) =>
    voulus.has(id) && !estGrandObjet(id) ? [REGLAGES[id].modele] : [],
  );
}
