/**
 * La clairière dans les nuages (choix de Fabio, 19 décembre 2026) : la ferme n'est plus une île
 * qui flotte. Une bande d'herbe (MARGE cases) l'entoure, puis un massif de gros nuages en feutre,
 * opaques, qui monte en cuvette au fond et cache l'horizon.
 *
 * Retours de Fabio (20 décembre 2026, minuit) : pas de trous dans les nuages ; les portails en
 * pierre (l'arche des villageois) sont posés CONTRE les nuages, répartis sur les quatre côtés,
 * dans la bande d'herbe ; moins de petits nuages, de plus gros.
 * Module pur (pas de Three.js) : testé seul.
 */
import type { MondeId } from '@foliii/content';
import type { Ile } from './plan';

/** Un bord de l'île : `gauche` (x = xMin) et `fond` (z = zMin) au fond de l'écran. */
export type BordIle = 'gauche' | 'fond' | 'droite' | 'devant';

/** Un portail contre les nuages : la course, ou un monde. */
export type IdPortail = 'course' | MondeId;

export interface PortailNuages {
  id: IdPortail;
  bord: BordIle;
  /** Centre au sol. */
  x: number;
  z: number;
  /** Angle de l'avant (vers la ferme), convention des portes : atan2(dx, dz). */
  angle: number;
}

export interface Bouffee {
  x: number;
  z: number;
  /** Rayon de la boule. */
  r: number;
  /** Écrasement vertical (1 : ronde). */
  h: number;
  /** Hauteur du centre. */
  y: number;
}

export interface PlanNuages {
  portails: readonly PortailNuages[];
  bouffees: readonly Bouffee[];
}

/** Bande d'herbe entre le bord de l'île et le pied des nuages (cases). */
export const MARGE = 3.2;
/** Distance du bord de l'île au centre d'un portail (dans la bande, dos aux nuages). */
export const RECUL_PORTAIL = MARGE - 1.1;
/** Rangées du massif, depuis le pied des nuages : peu de rangées, de grosses boules. */
const RANGEES = [0.6, 3.2, 6.4, 10.2, 14.6] as const;
const rayon = (d: number) => 1.7 + d * 0.32;
/** Les bords de devant (vers la caméra de départ) : nuages plus bas, qui ne montent pas. */
const ECHELLE_DEVANT = 0.75;

/** Petit hasard déterministe dans [0, 1[ (même massif à chaque rendu). */
export function hasard(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

const NORMALE: Readonly<Record<BordIle, readonly [number, number]>> = {
  gauche: [-1, 0],
  fond: [0, -1],
  droite: [1, 0],
  devant: [0, 1],
};

/** Le point au ras du bord `bord`, à l'abscisse `t` (z pour gauche/droite, x pour fond/devant). */
function surBord(ile: Ile, bord: BordIle, t: number): { x: number; z: number } {
  switch (bord) {
    case 'gauche':
      return { x: ile.xMin, z: t };
    case 'fond':
      return { x: t, z: ile.zMin };
    case 'droite':
      return { x: ile.xMax, z: t };
    case 'devant':
      return { x: t, z: ile.zMax };
  }
}

/** Les portails, répartis sur les quatre côtés : (bord, part du bord). */
// Le portail des villageois (marchePlan.ts) est aussi sur le bord gauche, devant, au bout de leur
// allée : la course reste au fond de ce bord.
const PLACES: ReadonlyArray<readonly [IdPortail, BordIle, number]> = [
  ['course', 'gauche', 0.3],
  ['neige', 'fond', 0.32],
  ['volcan', 'fond', 0.68],
  ['jungle', 'droite', 0.5],
  ['espace', 'devant', 0.5],
];

/** Le plan des nuages et des portails autour d'une île (voir l'en-tête). */
export function nuagesDe(ile: Ile): PlanNuages {
  const portails = PLACES.map(([id, bord, k]): PortailNuages => {
    const lateral = bord === 'gauche' || bord === 'droite';
    const t = lateral ? ile.zMin + (ile.zMax - ile.zMin) * k : ile.xMin + (ile.xMax - ile.xMin) * k;
    const p = surBord(ile, bord, t);
    const [nx, nz] = NORMALE[bord];
    return {
      id,
      bord,
      x: p.x + nx * RECUL_PORTAIL,
      z: p.z + nz * RECUL_PORTAIL,
      angle: Math.atan2(-nx, -nz),
    };
  });

  const bouffees: Bouffee[] = [];
  let n = 0;
  const bords: ReadonlyArray<{ bord: BordIle; de: number; a: number }> = [
    { bord: 'gauche', de: ile.zMin, a: ile.zMax },
    { bord: 'fond', de: ile.xMin, a: ile.xMax },
    { bord: 'droite', de: ile.zMin, a: ile.zMax },
    { bord: 'devant', de: ile.xMin, a: ile.xMax },
  ];
  for (const { bord, de, a } of bords) {
    const devant = bord === 'droite' || bord === 'devant';
    const [nx, nz] = NORMALE[bord];
    for (const d0 of RANGEES) {
      const d = MARGE + d0;
      const r = rayon(d0) * (devant ? ECHELLE_DEVANT : 1);
      const pas = r * 0.85;
      const deborde = d + r * 0.3;
      for (let t = de - deborde; t <= a + deborde + 1e-6; t += pas) {
        n++;
        // Décalages au hasard (le long du bord, vers dehors, en hauteur) : un massif bosselé, pas
        // des rangées en gradins.
        const p = surBord(ile, bord, t + (hasard(n + 0.75) - 0.5) * pas * 0.6);
        const jitter = (hasard(n) - 0.5) * 0.45 * r;
        const h = (devant ? 0.8 : 0.95) + hasard(n + 0.25) * 0.1;
        const rr = r * (0.92 + hasard(n + 0.5) * 0.16);
        bouffees.push({
          x: p.x + nx * (d + r * 0.35 + jitter),
          z: p.z + nz * (d + r * 0.35 + jitter),
          r: rr,
          h,
          y: rr * h * (0.3 + hasard(n + 0.9) * 0.3) + (devant ? 0 : d0 * 0.45),
        });
      }
    }
  }
  return { portails, bouffees };
}
