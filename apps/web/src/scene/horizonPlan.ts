/**
 * Le pré sans fin (choix de Fabio, 25 décembre 2026, rendu BRUME-A4) : plus d'île qui flotte ni
 * de murs de nuages. Le sol en cases continue jusqu'à l'horizon et s'efface au loin dans une brume
 * pastel (Horizon.tsx). Les portails en pierre (l'arche des villageois) sont tous à la
 * ferme (Fabio, 25 décembre 2026), le long de ses quatre côtés, tournés vers elle, sans chemin pour
 * y aller : tout passe par eux (villageois,
 * course, mondes). Module pur (pas de Three.js) : testé seul.
 */
import type { MondeId } from '@foliii/content';
import type { PosePorte } from './portePlan';
import type { Ile } from './plan';

/** Un côté de la ferme : `gauche` (−x) et `fond` (−z) au fond de l'écran de départ. */
export type BordIle = 'gauche' | 'fond' | 'droite' | 'devant';

/**
 * Un portail de monde ou de jeu (celui des villageois est dans marchePlan.ts) ; `ferme` : le
 * portail de retour, dans les mondes.
 */
export type IdPortail = 'course' | 'ferme' | MondeId;

export interface PortailMonde extends PosePorte {
  id: IdPortail;
  bord: BordIle;
}

/** Distance entre le bord de l'île carrée et le centre d'un portail. */
export const ECART_PORTAIL = 2.4;
/** Distance du centre de l'île au centre des portails. */
export function rayonPortails(ile: Ile): number {
  return ile.cote / 2 + ECART_PORTAIL;
}

/** Normale sortante de chaque côté. */
const NORMALE: Readonly<Record<BordIle, readonly [number, number]>> = {
  gauche: [-1, 0],
  fond: [0, -1],
  droite: [1, 0],
  devant: [0, 1],
};

/** Écart de deux portails voisins au milieu de leur côté : la place de l'arche et de ses panneaux. */
export function decalagePaire(ile: Ile): number {
  return Math.max(2.3, ile.cote / 5);
}

/**
 * Pose d'un portail sur le côté `bord`, tourné vers la ferme : au milieu, ou décalé de `decalage`
 * le long du côté (positif : vers la droite quand on regarde le portail depuis la ferme).
 */
export function portailSur(ile: Ile, bord: BordIle, decalage = 0): PosePorte {
  const [nx, nz] = NORMALE[bord];
  const r = rayonPortails(ile);
  return {
    x: ile.centreX + nx * r - nz * decalage,
    z: ile.centreZ + nz * r + nx * decalage,
    angle: Math.atan2(-nx, -nz),
  };
}

/**
 * Les portails des mondes et des jeux. Les villageois ont le côté gauche (marchePlan.ts), la course
 * le fond ; les mondes vont deux par deux à droite puis devant, dans l'ordre où ils s'ouvrent.
 */
export function portailsDe(ile: Ile): readonly PortailMonde[] {
  const d = decalagePaire(ile);
  const places: ReadonlyArray<readonly [IdPortail, BordIle, number]> = [
    ['course', 'fond', 0],
    ['neige', 'droite', -d],
    ['volcan', 'droite', d],
    ['jungle', 'devant', -d],
    ['espace', 'devant', d],
  ];
  return places.map(([id, bord, decalage]) => ({ id, bord, ...portailSur(ile, bord, decalage) }));
}

/**
 * Fondu du pré sans fin, en profondeur vue de la caméra, rapportée à celle du point visé au centre
 * de l'écran (1 = ce point) : plein jusqu'à `1 + debut`, puis un fondu très long (Fabio : « qu'il
 * dure longtemps ») sur `longueur` fois cette profondeur. Le bas de l'écran reste toujours plein.
 */
export const FONDU = { debut: 0.08, longueur: 1.1 } as const;
