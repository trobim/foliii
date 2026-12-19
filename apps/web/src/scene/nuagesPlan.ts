/**
 * La clairière dans les nuages (choix de Fabio, 19 décembre 2026, rendus NUAGES-J) : la ferme
 * n'est plus une île qui flotte. Elle est posée dans une clairière, entourée d'un anneau de gros
 * nuages en feutre, opaques (pas du brouillard). Les sorties sont des PASSAGES entre les nuages :
 * - la course : un passage avec la banderole à damier, la piste file dehors ;
 * - la Neige : un passage qui luit en bleu (ouvert), sinon un nuage endormi bleuté ;
 * - les mondes encore fermés (Volcan, Espace, Jungle) : un nuage endormi (yeux fermés) bouche le
 *   passage, une lueur de la couleur du monde dépasse derrière lui ;
 * - les villageois : un passage derrière chacune de leurs deux portes.
 *
 * Les passages et les dormeurs sont sur les deux bords du fond (bien visibles depuis la caméra de
 * départ) ; les bords de devant gardent des nuages plus bas, pour ne pas cacher la ferme.
 * Module pur (pas de Three.js) : testé seul.
 */
import type { MondeId } from '@foliii/content';
import { BANDE_VILLAGE, type Ile } from './plan';

/** Un bord de l'île : `gauche` (x = xMin) et `fond` (z = zMin) au fond de l'écran. */
export type BordIle = 'gauche' | 'fond' | 'droite' | 'devant';

export type IdPassage = 'course' | 'neige' | 'arrivee' | 'depart';
export type IdDormeur = Exclude<MondeId, 'neige'> | 'neige';

/** Un endroit sur un bord : le bord, le point au ras du bord (x, z) et la normale vers dehors. */
export interface SurBord {
  bord: BordIle;
  x: number;
  z: number;
  /** Normale sortante (unitaire, selon x ou z). */
  nx: number;
  nz: number;
}

export interface Bouffee {
  x: number;
  z: number;
  /** Rayon de la boule. */
  r: number;
  /** Écrasement vertical (1 : ronde). */
  h: number;
}

export interface PlanNuages {
  passages: ReadonlyArray<SurBord & { id: IdPassage }>;
  dormeurs: ReadonlyArray<SurBord & { id: IdDormeur }>;
  /** Les boules de l'anneau (sans celles des passages et des dormeurs). */
  bouffees: readonly Bouffee[];
}

/** Demi-largeur d'une ouverture (unités : cases) : large pour la course et la Neige. */
export const DEMI_PASSAGE: Readonly<Record<IdPassage | IdDormeur, number>> = {
  course: 1.7,
  neige: 1.7,
  arrivee: 1.1,
  depart: 1.1,
  volcan: 1.4,
  espace: 1.4,
  jungle: 1.4,
};
/** Rangées de l'anneau : distance au bord, rayon de base. */
const RANGEES = [
  { d: 0.8, r: 1.05 },
  { d: 2.2, r: 1.55 },
  { d: 4.0, r: 2.1 },
  { d: 6.2, r: 2.6 },
] as const;
/** Pas entre deux boules le long d'un bord. */
const PAS = 0.85;
/** Les bords de devant (vers la caméra de départ) ont des nuages plus petits. */
const ECHELLE_DEVANT = 0.5;

/** Petit hasard déterministe dans [0, 1[ (même anneau à chaque rendu). */
export function hasard(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function surBord(ile: Ile, bord: BordIle, t: number): SurBord {
  switch (bord) {
    case 'gauche':
      return { bord, x: ile.xMin, z: t, nx: -1, nz: 0 };
    case 'fond':
      return { bord, x: t, z: ile.zMin, nx: 0, nz: -1 };
    case 'droite':
      return { bord, x: ile.xMax, z: t, nx: 1, nz: 0 };
    case 'devant':
      return { bord, x: t, z: ile.zMax, nx: 0, nz: 1 };
  }
}

/** Position le long du bord (z pour gauche/droite, x pour fond/devant). */
function abscisse(p: { bord: BordIle; x: number; z: number }): number {
  return p.bord === 'gauche' || p.bord === 'droite' ? p.z : p.x;
}

/** Le plan des nuages autour d'une île (voir l'en-tête). */
export function nuagesDe(ile: Ile): PlanNuages {
  const { interieur } = ile;
  // Les portes des villageois (marchePlan.ts) : arrivée au coin gauche, départ au coin droit.
  const zArrivee = interieur.zMax + BANDE_VILLAGE / 2;
  const xDepart = interieur.xMax + BANDE_VILLAGE / 2;
  const entre = (a: number, b: number, k: number) => a + (b - a) * k;

  const passages: Array<SurBord & { id: IdPassage }> = [
    { id: 'arrivee', ...surBord(ile, 'gauche', zArrivee) },
    { id: 'course', ...surBord(ile, 'gauche', entre(ile.zMin, zArrivee, 0.55)) },
    { id: 'neige', ...surBord(ile, 'fond', entre(ile.xMin, xDepart, 0.5)) },
    { id: 'depart', ...surBord(ile, 'fond', xDepart) },
  ];
  const dormeurs: Array<SurBord & { id: IdDormeur }> = [
    { id: 'volcan', ...surBord(ile, 'gauche', entre(ile.zMin, zArrivee, 0.18)) },
    { id: 'jungle', ...surBord(ile, 'fond', entre(ile.xMin, xDepart, 0.15)) },
    { id: 'espace', ...surBord(ile, 'fond', entre(ile.xMin, xDepart, 0.76)) },
  ];

  const trous = [...passages, ...dormeurs];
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
    const k = devant ? ECHELLE_DEVANT : 1;
    RANGEES.forEach(({ d, r }, rang) => {
      // Les rangées du dehors débordent aux coins pour fermer l'anneau.
      const deborde = d + 0.6;
      for (let t = de - deborde; t <= a + deborde + 1e-6; t += PAS) {
        n++;
        const p = surBord(ile, bord, t);
        const libre = trous.some(
          (o) => o.bord === bord && Math.abs(abscisse(o) - t) < DEMI_PASSAGE[o.id] + r * 0.45,
        );
        if (libre) continue;
        const jitter = (hasard(n) - 0.5) * 0.35;
        bouffees.push({
          x: p.x + p.nx * (d * (devant ? 0.85 : 1) + jitter),
          z: p.z + p.nz * (d * (devant ? 0.85 : 1) + jitter),
          r: r * k * (0.82 + hasard(n + 0.5) * 0.36) * (rang === 0 && devant ? 0.85 : 1),
          h: (devant ? 0.8 : 1.05) + hasard(n + 0.25) * 0.2,
        });
      }
    });
  }
  return { passages, dormeurs, bouffees };
}
