/**
 * Le Jardin des copains acheté (rendu C choisi par Fabio le 13 décembre 2026), dans la bande
 * achetée de genre 'copains' (`bandesFerme`) : un petit ruisseau bleu qui serpente le long du bord
 * extérieur, un petit pont en bois arrondi, un chemin de pas japonais qui mène au pont, des massifs
 * de fleurs (bleues, roses, violettes) et quelques buissons. Pas de clôture au milieu : la bande
 * fait partie de la ferme. Module pur (pas de Three.js) : testé seul.
 *
 * Placement libre : rien de ce décor ne bloque une pose (les règles de game-core ne le
 * connaissent pas). Le ruisseau et les pierres restent à plat au ras du sol ; le pont, les
 * fleurs et les buissons se cachent sur une case prise par un objet ou le chemin (comme le reste
 * du décor, `detailVisible`). Le ruisseau suit la rangée de cases du bord extérieur, où le 2e nid
 * ne se pose pas (il apparaît au milieu de la bande).
 */
import type { CoteFerme } from '@foliii/content';
import type { BandeFerme } from '@foliii/game-core';
import { rectDeCases, type Rect } from './formeScene';
import { hasardFixe } from './plan';
import { repereBande, type Brin } from './terrainsPlan';

type Point = readonly [number, number];

/** Le ruisseau : milieu du lit (v depuis le bord extérieur), ondulation, largeur de l'eau. */
export const RUISSEAU = { milieu: 0.6, ondulation: 0.12, largeur: 0.42, berge: 0.1 } as const;
/** Le ruisseau ne va pas jusqu'aux coins (les poteaux de la clôture y sont). */
const BOUT_RUISSEAU = 0.75;
/** Le décor relevé (ambiance) ne pousse pas à moins de ça du bord extérieur d'un jardin. */
export const COULOIR_RUISSEAU = 1.15;

export interface PlanJardin {
  cote: CoteFerme;
  rect: Rect;
  /** Milieu du lit, du premier bout au dernier (x, z). */
  ruisseau: readonly Point[];
  /** Le pont : au milieu, enjambe le ruisseau (`angle` aligne son axe x sur la traversée). */
  pont: { x: number; z: number; angle: number };
  /** Pas japonais : pierres plates de la rive intérieure vers le pont. */
  pierres: readonly Brin[];
  /** Fleurs des massifs (teinte : numéro dans palette.jardin.fleurs). */
  fleurs: readonly Brin[];
  /** Feuillage bas sous les massifs. */
  feuilles: readonly Brin[];
  /** Buissons ronds (pompons de feutre) aux bouts du ruisseau. */
  buissons: readonly Brin[];
}

/** Milieu du lit à la distance `u` le long de la bande (v depuis le bord extérieur). */
export const vRuisseau = (u: number): number =>
  RUISSEAU.milieu + RUISSEAU.ondulation * Math.sin(u * 1.35 + 0.4);

/** Où est le pont le long de la bande : vers le fond, loin du 2e nid (au milieu). */
export const uPont = (longueur: number): number => Math.max(1.5, Math.floor(longueur / 2) - 2.5);

/** Le jardin d'une bande achetée de genre 'copains'. */
export function jardinDe(bande: BandeFerme): PlanJardin {
  const rect = rectDeCases(bande);
  const rep = repereBande(bande.cote, rect);
  const L = rep.longueur;
  const m = rep.versMonde;
  const ruisseau: Point[] = [];
  const n = Math.round((L - 2 * BOUT_RUISSEAU) / 0.2);
  for (let k = 0; k <= n; k++) {
    const u = BOUT_RUISSEAU + ((L - 2 * BOUT_RUISSEAU) * k) / n;
    ruisseau.push(m(u, vRuisseau(u)));
  }
  const ub = uPont(L);
  const [px, pz] = m(ub, vRuisseau(ub));
  // L'axe x du pont traverse le ruisseau (perpendiculaire à la bande).
  const pont = { x: px, z: pz, angle: rep.angle + Math.PI / 2 };

  // Pas japonais : de la rive intérieure (près de la ferme) jusqu'au pied du pont.
  const pierres: Brin[] = [];
  const NB_PIERRES = 6;
  for (let k = 0; k < NB_PIERRES; k++) {
    const t = k / (NB_PIERRES - 1);
    const v = 1.25 + t * (rep.largeur - 1.65);
    const u = ub + 0.35 * Math.sin(t * Math.PI) + (k % 2 === 0 ? -0.09 : 0.09);
    const [x, z] = m(u, v);
    const h = hasardFixe(x * 2.1, z * 1.3);
    pierres.push({ x, z, angle: h * 6.28, taille: 0.85 + h * 0.3, teinte: k % 2 });
  }

  // Massifs : de part et d'autre du pont sur la rive, aux coins, et près de la ferme.
  const centres: Point[] = [
    [ub - 0.95, 1.5],
    [ub + 0.9, 1.45],
    [L - 1.05, 1.45],
    [L - 0.85, rep.largeur - 0.7],
    [0.8, rep.largeur - 0.75],
  ];
  // Plus de massifs le long de la rive sur une grande bande (loin du pont).
  for (let u = 4.2; u < L - 2; u += 2.6) if (Math.abs(u - ub) > 1.6) centres.push([u, 1.5]);
  const fleurs: Brin[] = [];
  const feuilles: Brin[] = [];
  centres.forEach(([u0, v0], c) => {
    const [cx, cz] = m(u0, v0);
    feuilles.push({ x: cx, z: cz, angle: c * 1.7, taille: 1, teinte: c });
    const nb = 11;
    for (let k = 0; k < nb; k++) {
      const a = k * 2.4 + c;
      const r = k === 0 ? 0 : 0.12 + (k / nb) * 0.22 + hasardFixe(c, k) * 0.06;
      const x = cx + Math.cos(a) * r;
      const z = cz + Math.sin(a) * r;
      const h = hasardFixe(x * 3.3, z * 1.9);
      fleurs.push({ x, z, angle: h * 6.28, taille: 0.8 + h * 0.4, teinte: c * 3 + k });
    }
  });

  // Buissons aux deux bouts du ruisseau, contre la clôture.
  const buissons: Brin[] = [0.5, L - 0.5].map((u, k) => {
    const [x, z] = m(u, 0.55);
    return { x, z, angle: k * 2.1, taille: 0.75 + k * 0.1, teinte: k };
  });

  return { cote: bande.cote, rect, ruisseau, pont, pierres, fleurs, feuilles, buissons };
}

/**
 * Vrai si (x, z) tombe dans le couloir du ruisseau d'une de ces bandes (le long de son bord
 * extérieur, COULOIR_RUISSEAU de large) : le décor d'ambiance relevé n'y pousse pas.
 */
export function dansCouloirRuisseau(bandes: readonly BandeFerme[], x: number, z: number): boolean {
  return bandes.some((b) => {
    if (b.genre !== 'copains') return false;
    const r = rectDeCases(b);
    if (x < r.xMin || x > r.xMax || z < r.zMin || z > r.zMax) return false;
    switch (b.cote) {
      case 'gauche':
        return x - r.xMin < COULOIR_RUISSEAU;
      case 'droite':
        return r.xMax - x < COULOIR_RUISSEAU;
      case 'arriere':
        return z - r.zMin < COULOIR_RUISSEAU;
      case 'avant':
        return r.zMax - z < COULOIR_RUISSEAU;
    }
  });
}
