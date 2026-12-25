/**
 * Où vont les trois pistes dans la neige, et où se pose chaque patte (pur : ni écran, ni Three.js).
 * Même repère que `logique.ts` : Popcorn part de (0, 0) vers −z ; la piste 0 est à gauche.
 */
import type { GenrePiste } from '@foliii/content';
import { creerHasard } from '@foliii/game-core';

export interface Point {
  x: number;
  z: number;
}
/** Une patte : sa place, et le cap de ses doigts (0 : vers +z, comme les modèles). */
export interface Patte extends Point {
  cap: number;
}

/** Les pistes partent devant Popcorn, s'écartent, et entrent dans la forêt à ce z. */
const DEPART_Z = -1.3;
export const FIN_Z = -12.5;
const ECART = 4.1;
/** Une piste coupée s'arrête là (0 : au départ, 1 : dans la forêt), devant un tas de neige. */
export const COUPURE = 0.52;

/** Le point de la piste `k` à la fraction `t` (0 à 1). */
export function surPiste(k: number, t: number): Point {
  const cote = k - 1;
  // Le départ est déjà un peu écarté : trois traces lisibles, sans se marcher dessus.
  return {
    x: cote * (0.9 + (ECART - 0.9) * t ** 1.15) + Math.sin(t * Math.PI * 2.2 + k * 2) * 0.12,
    z: DEPART_Z + (FIN_Z - DEPART_Z) * t,
  };
}

/** La piste la plus proche d'un point touché dans la neige. */
export function pisteTouchee({ x, z }: Point): number {
  const t = Math.max(0, Math.min(1, (z - DEPART_Z) / (FIN_Z - DEPART_Z)));
  const ecarts = [0, 1, 2].map((k) => Math.abs(x - surPiste(k, t).x));
  return ecarts.indexOf(Math.min(...ecarts));
}

/** Les empreintes d'une piste, deux par deux, avec de petits écarts naturels. */
export function empreintes(k: number, genre: GenrePiste, graine: number): Patte[] {
  const h = creerHasard((graine ^ 0x5bd1e995) + k * 131);
  const jusqua = genre === 'coupee' ? COUPURE - 0.05 : 1;
  const pattes: Patte[] = [];
  const pas = 0.036;
  let cote = 1;
  for (let t = 0; t <= jusqua; t += pas) {
    cote = -cote;
    // La neige a rempli une partie d'une vieille piste : il en manque.
    if (genre === 'vieille' && h() < 0.28) continue;
    const p = surPiste(k, t);
    const q = surPiste(k, t + 0.01);
    const cap = Math.atan2(q.x - p.x, q.z - p.z);
    pattes.push({
      x: p.x + Math.cos(cap) * 0.19 * cote + (h() - 0.5) * 0.05,
      z: p.z - Math.sin(cap) * 0.19 * cote + (h() - 0.5) * 0.05,
      // Piste « retour » : les doigts pointent vers Popcorn, le Givre en venait.
      cap: cap + (genre === 'retour' ? Math.PI : 0) + (h() - 0.5) * 0.25,
    });
  }
  return pattes;
}

/** Des sapins entre les pistes et sur les bords (ils cadrent la scène sans cacher les traces). */
export function sapinsDesPistes(graine: number): (Point & { taille: number })[] {
  const h = creerHasard(graine ^ 0x2545f491);
  const places: Point[] = [
    { x: -1.6, z: -11.2 },
    { x: 1.65, z: -11.4 },
    { x: -1.35, z: -9.2 },
    { x: 1.3, z: -9.0 },
    { x: -3.5, z: -3.2 },
    { x: 3.5, z: -2.9 },
    { x: -4.6, z: -5.6 },
    { x: 4.6, z: -5.8 },
    { x: -5.7, z: -8.4 },
    { x: 5.7, z: -8.2 },
    { x: -2.9, z: 1.2 },
    { x: 2.9, z: 1.1 },
  ];
  return places.map((p) => ({
    x: p.x + (h() - 0.5) * 0.3,
    z: p.z + (h() - 0.5) * 0.4,
    taille: 1.05 + h() * 0.35,
  }));
}
