import type { Hasard } from './hasard';
import { BLOC, BORD, LARGEUR, PV, SOL } from './reglages';
import type { Bloc, Camp, Canon, Matiere, PlanBase } from './types';

/** La solidité d'un mur : le front est plus dur que l'arrière. */
function matiere(murs: number, front: number, h: Hasard): Matiere {
  const s = murs + front * 1.2 + (h.tirer() - 0.5) * 1.4;
  return s < 1 ? 'foin' : s < 2.4 ? 'bois' : s < 4.4 ? 'pierre' : 'metal';
}

/** La colonne numéro `i`, 0 à l'arrière, comptée depuis le bord de l'écran. */
export const colonne = (camp: Camp, i: number): number =>
  camp === 0 ? BORD + i * BLOC : LARGEUR - BORD - (i + 1) * BLOC;

/** Où se tient chacun : la tour derrière, deux places, puis le canon. */
export const places = (p: PlanBase): { tour: number; amis: [number, number]; canon: number } => ({
  tour: 0,
  amis: [1, Math.max(2, p.colonnes - 3)],
  canon: p.colonnes - 2,
});

export function construire(
  camp: Camp,
  p: PlanBase,
  h: Hasard,
  id: () => number,
): { blocs: Bloc[]; canon: Canon } {
  const blocs: Bloc[] = [];
  const { canon } = places(p);
  // Au cœur, derrière au moins deux murs, jamais sous la tour.
  const cloche = p.colonnes > 5 ? 2 : 1;
  const poser = (i: number, j: number, m: Matiere): void => {
    blocs.push({
      id: id(),
      camp,
      matiere: m,
      x: colonne(camp, i),
      y: SOL - (j + 1) * BLOC,
      vy: 0,
      depuis: null,
      pv: PV[m],
    });
  };
  for (let i = 0; i < p.colonnes; i++) {
    const haut = i === 0 ? p.hauteur + 2 : i === p.colonnes - 1 ? p.hauteur - 1 : p.hauteur;
    const front = i / (p.colonnes - 1);
    for (let j = 0; j < haut; j++)
      poser(
        i,
        j,
        i === cloche && j === 1 ? 'cloche' : matiere(p.murs, front - (j > 2 ? 0.5 : 0), h),
      );
    if (i === 0) poser(i, haut, 'toit');
  }
  return {
    blocs,
    canon: {
      camp,
      x: colonne(camp, canon) + BLOC / 2,
      y: SOL - p.hauteur * BLOC,
      vy: 0,
      depuis: null,
      bloque: 0,
      gele: false,
      abri: false,
    },
  };
}
