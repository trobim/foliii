import type { Hasard } from './hasard';
import { BLOC, BORD, LARGEUR, PV, PV_DUEL, SOL, TOUR_CLOCHE, TOUR_COLONNES } from './reglages';
import type { Bloc, Camp, Canon, Matiere, PlanBase } from './types';

/** La solidité d'un mur : le front est plus dur que l'arrière. */
function matiere(murs: number, front: number, h: Hasard): Matiere {
  const s = murs + front * 1.2 + (h.tirer() - 0.5) * 1.4;
  return s < 1
    ? 'foin'
    : s < 2.4
      ? 'bois'
      : s < 4.4
        ? 'pierre'
        : s < 6.6
          ? 'metal'
          : s < 9
            ? 'or'
            : 'cristal';
}

/** La colonne numéro `i`, 0 à l'arrière, comptée depuis le bord de l'écran. */
export const colonne = (camp: Camp, i: number): number =>
  camp === 0 ? BORD + i * BLOC : LARGEUR - BORD - (i + 1) * BLOC;

/** Des murs toujours plus solides : passé le cristal, chaque niveau ajoute encore une part de solidité. */
const renfort = (murs: number): number => Math.max(0, (murs - 9) / 10);

/** Les colonnes des canons, le principal d'abord. */
function colonnesCanons({ colonnes, canons = 1, geante }: PlanBase): number[] {
  if (geante) return [3, 5, 7].slice(0, canons);
  if (canons === 1) return [colonnes - 2];
  return [3, 1, 5].slice(0, canons).map((k) => colonnes - k);
}
/** La hauteur de chaque colonne : une tour derrière, puis des terrasses. */
export function hauteurDe(p: PlanBase, i: number): number {
  const { colonnes, hauteur, canons = 1 } = p;
  if (p.geante) return TOUR_COLONNES[i]!;
  if (i === 0) return hauteur + (canons === 3 ? 3 : 2);
  if (canons === 3 && i <= colonnes - 5) return hauteur + 1;
  return i >= colonnes - (canons > 1 ? 2 : 1) ? hauteur - 1 : hauteur;
}
/** Où se tient chacun : la tour derrière, deux places, puis le canon. */
export function places(p: PlanBase): { tour: number; amis: number[]; canons: number[] } {
  const canons = colonnesCanons(p);
  if (p.geante) return { tour: 0, amis: [2, 1, 4, 6], canons };
  const libre = canons.includes(2) ? 3 : 2;
  const amis = [1, canons.length > 1 ? libre : Math.max(2, p.colonnes - 3)];
  return { tour: 0, amis, canons };
}

export function construire(
  camp: Camp,
  p: PlanBase,
  h: Hasard,
  id: () => number,
  duel = false,
): { blocs: Bloc[]; canons: Canon[] } {
  const blocs: Bloc[] = [];
  const { cave = 0, tresor = 0 } = p;
  // Au cœur, derrière au moins deux murs, jamais sous la tour.
  const [cloche, fond] = p.geante
    ? TOUR_CLOCHE
    : [p.colonnes > 5 ? 2 : 1, cave > 0 ? -Math.min(2, cave) : 1];
  // Deux rangées de cave au plus ; améliorée, elle est aussi plus solide.
  const dur = (j: number): number => (j < 0 ? cave * 1.2 : 0);
  const poser = (i: number, j: number, m: Matiere): void => {
    // Des murs sans fin feraient des duels sans fin.
    const plus = duel ? 0 : renfort(p.murs + dur(j));
    const max = (duel ? PV_DUEL : PV)[m] * (1 + plus);
    blocs.push({
      id: id(),
      camp,
      matiere: m,
      x: colonne(camp, i),
      y: SOL - (j + 1) * BLOC,
      vy: 0,
      depuis: null,
      pv: m === 'cloche' || m === 'toit' ? PV[m] : max,
      ...(max !== PV[m] && m !== 'cloche' && m !== 'toit' && { max }),
    });
  };
  for (let i = 0; i < p.colonnes; i++) {
    const haut = hauteurDe(p, i);
    const front = i / (p.colonnes - 1);
    for (let j = -Math.min(2, cave); j < haut; j++) {
      const [di, dj] = [Math.abs(i - cloche), Math.abs(j - fond)];
      // Un bloc en or sur la cloche, puis une croix autour, puis deux rangs de cristal.
      const protege =
        tresor > 2
          ? Math.max(di, dj) <= 2
          : tresor > 1
            ? di + dj <= 1
            : tresor > 0 && di === 0 && j === fond + 1;
      const m =
        i === cloche && j === fond
          ? 'cloche'
          : matiere(p.murs + dur(j), front - (j > 2 ? 0.5 : 0), h);
      poser(i, j, m === 'cloche' || !protege ? m : tresor > 2 ? 'cristal' : 'or');
    }
    if (i === 0) poser(i, haut, 'toit');
  }
  return {
    blocs,
    canons: colonnesCanons(p).map((i) => ({
      camp,
      x: colonne(camp, i) + BLOC / 2,
      y: SOL - hauteurDe(p, i) * BLOC,
      vy: 0,
      depuis: null,
      bloque: 0,
      gele: false,
      bientot: false,
      abri: false,
    })),
  };
}
