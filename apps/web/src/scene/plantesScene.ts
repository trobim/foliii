/**
 * Les petites plantes du décor (fleurs, buissons ronds, familles de champignons) vues par la scène.
 * Ce sont des objets déplaçables comme les autres (« tout se déplace », Fabio, 19 décembre 2026 ;
 * PlanteId de @foliii/content) : game-core donne leur case, la scène les dessine un peu décalées
 * dans leur case (`plante.decalage`, comme le décor d'avant). Module pur (pas de Three.js) : testé
 * seul.
 */
import { OBJETS_DEPLACABLES, estPlante, type GenrePlante, type Plante } from '@foliii/content';
import { hasardFixe } from './plan';
import {
  angleRotation,
  centreObjet,
  type DeplacementEnScene,
  type ObjetId,
  type PlacementEnScene,
} from './placementScene';

/** Une petite plante à dessiner : centre de son dessin (x, z), angle autour de y. */
export interface DessinPlante {
  id: ObjetId;
  genre: GenrePlante;
  x: number;
  z: number;
  angle: number;
  taille: number;
  graine: number;
}

/** La fiche « plante » d'un objet déplaçable (`undefined` : ce n'est pas une plante). */
export function planteDe(id: ObjetId): Plante | undefined {
  return OBJETS_DEPLACABLES.find((o) => o.id === id)?.plante;
}

/**
 * Le décalage (x, z) du dessin d'une plante tournée de `angle` (rotation.y de Three.js) : le
 * décalage de la rotation 0 tourne avec la plante autour du centre de sa case.
 */
export function decalageTourne(
  decalage: { x: number; z: number },
  angle: number,
): readonly [number, number] {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return [decalage.x * c + decalage.z * s, -decalage.x * s + decalage.z * c];
}

/**
 * Les plantes posées (présentes, à leur case), sauf `sauf` (celle qu'on déplace : elle est dessinée
 * à part, soulevée). Ordre de OBJETS_DEPLACABLES.
 */
export function dessinsPlantes(
  placement: PlacementEnScene,
  taille: number,
  sauf: ObjetId | null = null,
): DessinPlante[] {
  const res: DessinPlante[] = [];
  for (const id of placement.presents) {
    if (id === sauf || !estPlante(id)) continue;
    const plante = planteDe(id);
    const pose = placement.disposition[id];
    if (!plante || !pose) continue;
    const [cx, cz] = centreObjet(id, pose, taille);
    const angle = angleRotation(pose.rotation);
    const [dx, dz] = decalageTourne(plante.decalage, angle);
    res.push({
      id,
      genre: plante.genre,
      x: cx + dx,
      z: cz + dz,
      angle,
      taille: plante.taille,
      graine: plante.graine,
    });
  }
  return res;
}

/** La plante en train d'être déplacée, s'il y en a une. */
export function planteSoulevee(deplacement: DeplacementEnScene | null | undefined): ObjetId | null {
  const id = deplacement?.objet;
  return id !== undefined && estPlante(id) ? id : null;
}

/** Un champignon d'une famille, autour du centre de la famille (x, z) : taille et teinte. */
export interface Champignon {
  x: number;
  z: number;
  angle: number;
  taille: number;
  teinte: number;
  /** Petite inclinaison du pied (radians). */
  penche: number;
}

/** Les champignons d'une famille autour de son centre : trois voisins au plus. */
const VOISINS: ReadonlyArray<readonly [number, number, number]> = [
  [0, 0, 1],
  [0.16, 0.1, 0.65],
  [-0.08, 0.17, 0.5],
];

/**
 * Les champignons d'une famille dessinée en (x, z), tournée de `angle` : 3 pour une graine paire,
 * 2 pour une impaire (comme le décor d'avant), mêmes tailles, teintes et angles à chaque fois.
 */
export function champignonsDe(d: Pick<DessinPlante, 'x' | 'z' | 'angle' | 'graine'>): Champignon[] {
  const k = d.graine;
  return VOISINS.slice(0, k % 2 === 0 ? 3 : 2).map(([dx, dz, t], n) => {
    const [ox, oz] = decalageTourne({ x: dx, z: dz }, d.angle);
    return {
      x: d.x + ox,
      z: d.z + oz,
      angle: hasardFixe(k, n) * Math.PI * 2 + d.angle,
      taille: t,
      teinte: (k + n) % 2,
      penche: (hasardFixe(k + n, 4) - 0.5) * 0.3,
    };
  });
}
