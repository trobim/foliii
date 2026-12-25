/**
 * La forêt sans fin (choix de Fabio, 25 décembre 2026, rendus NATURE-C3) : autour de la ferme, une
 * clairière d'herbe (fleurs, buissons, cailloux, souches, bancs) où chaque portail a sa place ;
 * au-delà, des arbres ronds en feutre, rangée après rangée, jusqu'à se perdre dans la brume.
 * Module pur (pas de Three.js) : testé seul.
 */
import { hasardFixe, type Ile } from './plan';
import { portailSur, portailsDe, rayonPortails } from './horizonPlan';

/** Un arbre : pied (x, z), taille du houppier, hauteur relative, teinte (0-1), forme (0-2). */
export interface Arbre {
  x: number;
  z: number;
  taille: number;
  haut: number;
  teinte: number;
  forme: 0 | 1 | 2;
}

/** Un petit décor de la clairière. */
export interface DecorClairiere {
  genre: 'buisson' | 'fleurs' | 'caillou' | 'champignon' | 'souche' | 'banc';
  x: number;
  z: number;
  angle: number;
  taille: number;
  teinte: number;
}

/** Herbe libre entre les portails et le premier arbre. */
export const MARGE_CLAIRIERE = 3.2;
/** Jusqu'où vont les arbres (au-delà, la brume a tout effacé). */
export const RAYON_FORET = 70;

/**
 * Distance « carrée arrondie » d'un point au centre de l'île : la clairière suit la forme carrée
 * de la ferme, avec des coins adoucis.
 */
function distanceClairiere(ile: Ile, x: number, z: number): number {
  const dx = Math.abs(x - ile.centreX);
  const dz = Math.abs(z - ile.centreZ);
  const p = 4;
  return (dx ** p + dz ** p) ** (1 / p);
}

/** Rayon (distance « carrée arrondie ») où la forêt commence. */
export function bordForet(ile: Ile): number {
  return rayonPortails(ile) + MARGE_CLAIRIERE;
}

/**
 * Les arbres : posés sur une grille qui s'élargit avec la distance (plus loin, moins d'arbres mais
 * plus gros), chacun un peu décalé. Toujours le même tirage pour une même île.
 */
export function arbresDe(ile: Ile): Arbre[] {
  const bord = bordForet(ile);
  const arbres: Arbre[] = [];
  const pas = (d: number) => 1.25 + Math.max(0, d - bord) * 0.05;
  for (let gx = -RAYON_FORET; gx <= RAYON_FORET; gx += 1.2) {
    for (let gz = -RAYON_FORET; gz <= RAYON_FORET; gz += 1.2) {
      const i = Math.round(gx / 1.2);
      const j = Math.round(gz / 1.2);
      const x0 = ile.centreX + gx;
      const z0 = ile.centreZ + gz;
      const d0 = distanceClairiere(ile, x0, z0);
      if (d0 < bord - 0.6 || Math.hypot(gx, gz) > RAYON_FORET) continue;
      // Plus loin, on saute des cases : la grille s'élargit.
      const garde = (1.2 / pas(d0)) ** 2;
      if (hasardFixe(i + 31, j - 17) > garde) continue;
      const x = x0 + (hasardFixe(i, j) - 0.5) * 1.1;
      const z = z0 + (hasardFixe(j + 7, i - 3) - 0.5) * 1.1;
      const d = distanceClairiere(ile, x, z);
      if (d < bord) continue;
      // Lisière : des arbres plus petits, qui grandissent vers l'intérieur de la forêt.
      const lisiere = Math.min(1, (d - bord) / 4);
      const loin = Math.min(1, (d - bord) / 40);
      arbres.push({
        x,
        z,
        taille: (0.85 + 0.35 * hasardFixe(i - 5, j + 9)) * (0.75 + 0.3 * lisiere + 0.6 * loin),
        haut: 0.85 + 0.45 * hasardFixe(i + 2, j + 2),
        teinte: hasardFixe(i * 3 + 1, j * 5 - 2),
        forme: Math.floor(hasardFixe(i + 11, j - 13) * 3) as 0 | 1 | 2,
      });
    }
  }
  return arbres;
}

/**
 * Le décor de la clairière : des massifs de fleurs et de buissons le long de la lisière, quelques
 * cailloux et champignons, deux souches et deux bancs. Rien devant les portails ni sur l'île ;
 * `ferme` : avec la place de tous les portails de la ferme (faux dans les mondes).
 */
export function clairiereDe(ile: Ile, ferme = true): DecorClairiere[] {
  const bord = bordForet(ile);
  const r = rayonPortails(ile);
  // Ceux de la ferme, et le milieu de chaque côté (villageois ; « Ferme » dans les mondes).
  const portails = [
    ...(ferme ? portailsDe(ile) : []),
    ...(['gauche', 'droite', 'fond', 'devant'] as const).map((cote) => portailSur(ile, cote)),
  ];
  const libre = (x: number, z: number) =>
    !(x > ile.xMin - 0.4 && x < ile.xMax + 0.4 && z > ile.zMin - 0.4 && z < ile.zMax + 0.4) &&
    portails.every((p) => Math.hypot(x - p.x, z - p.z) > 2.4);
  const decor: DecorClairiere[] = [];
  const n = Math.round(bord * 9);
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + hasardFixe(k, 3) * 0.2;
    // Point du bord « carré arrondi » dans la direction a, ramené un peu vers la ferme.
    const c = Math.cos(a);
    const s = Math.sin(a);
    const rayon = bord / (Math.abs(c) ** 4 + Math.abs(s) ** 4) ** 0.25;
    const recul = 0.4 + hasardFixe(k, 7) * 2.2;
    const x = ile.centreX + c * (rayon - recul);
    const z = ile.centreZ + s * (rayon - recul);
    if (!libre(x, z)) continue;
    const t = hasardFixe(k, 11);
    const genre: DecorClairiere['genre'] =
      recul < 1.2
        ? t < 0.6
          ? 'buisson'
          : 'fleurs'
        : t < 0.6
          ? 'fleurs'
          : t < 0.8
            ? 'caillou'
            : 'champignon';
    decor.push({
      genre,
      x,
      z,
      angle: hasardFixe(k, 13) * Math.PI * 2,
      taille: 0.7 + hasardFixe(k, 17) * 0.6,
      teinte: hasardFixe(k, 19),
    });
  }
  // Deux souches et deux bancs, aux coins de la clairière, tournés vers la ferme.
  const coins: ReadonlyArray<readonly [number, number, DecorClairiere['genre']]> = [
    [-1, -1, 'souche'],
    [1, 1, 'souche'],
    [1, -1, 'banc'],
    [-1, 1, 'banc'],
  ];
  const e = r - 0.3;
  for (const [sx, sz, genre] of coins) {
    const x = ile.centreX + sx * e;
    const z = ile.centreZ + sz * e;
    decor.push({ genre, x, z, angle: Math.atan2(-sx, -sz), taille: 1, teinte: 0.5 });
  }
  return decor;
}
