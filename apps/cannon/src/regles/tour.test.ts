import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  aUneTour,
  creerNiveau,
  creerPartie,
  etatTour,
  jouerTir,
  reprendreTour,
  viser,
  Hasard,
  BLOC,
  SOL,
  type Partie,
} from '.';

const partie = (n: number, achats = {}): Partie =>
  creerPartie(creerNiveau(n, { ...AMELIORATIONS_VIDES, ...achats }), [['popcorn'], []]);
const tour = (p: Partie): string =>
  JSON.stringify(p.blocs.filter((b) => b.camp === 1).map((b) => [b.x, b.y, b.matiere, b.pv]));

/** Joue jusqu'à la fin ou jusqu'à `max` tirs du joueur. */
function jouer(p: Partie, max: number, erreur: number): number {
  const h = new Hasard(p.niveau.graine + 3);
  let tirs = 0;
  while (p.gagnant === null && tirs < max) {
    if (p.tour === 0) tirs++;
    jouerTir(p, viser(p, p.tour, p.tour === 0 ? erreur : 1.4, h, 0.4));
  }
  return tirs;
}

describe('la tour géante', () => {
  it('attend tous les cinq niveaux, à partir du dixième', () => {
    const vues = Array.from({ length: 40 }, (_, i) => i + 1).filter(aUneTour);
    expect(vues).toEqual([10, 15, 20, 25, 30, 35, 40]);
    for (const n of vues) expect(creerNiveau(n).bases[1].geante).toBe(true);
    expect(creerNiveau(11).bases[1].geante).toBeFalsy();
  });

  it('dépasse de loin les autres châteaux et tient debout', () => {
    for (const n of [10, 60, 100]) {
      const p = partie(n);
      expect(p.depart[1]).toBeGreaterThan(50);
      const haut = Math.min(...p.blocs.filter((b) => b.camp === 1).map((b) => b.y));
      expect((SOL - haut) / BLOC).toBeGreaterThanOrEqual(12);
      expect(haut).toBeGreaterThan(0);
    }
  });

  it('reste la même quoi que le joueur achète', () => {
    expect(tour(partie(20, { murs: 4, taille: 2 }))).toBe(tour(partie(20)));
  });

  it('garde ses trous, même après un achat', () => {
    const p = partie(20);
    jouer(p, 2, 0.6);
    const etat = etatTour(p);
    const reste = etat.filter((pv) => pv > 0).length;
    expect(reste).toBeLessThan(p.depart[1]);
    const q = partie(20, { taille: 1 });
    reprendreTour(q, etat);
    const blocs = q.blocs.filter((b) => b.camp === 1);
    expect(blocs).toHaveLength(reste);
    expect(etatTour(q)).toEqual(etat);
    // Rien ne flotte : chaque bloc repose sur un autre ou sur le sol.
    for (const b of blocs)
      expect(b.y + BLOC === SOL || blocs.some((c) => c.x === b.x && c.y === b.y + BLOC)).toBe(true);
  });

  it('ignore un état abîmé', () => {
    const p = partie(20);
    const avant = tour(p);
    reprendreTour(p, [1, 2, 3]);
    reprendreTour(p, Array<number>(p.depart[1]).fill(0));
    expect(tour(p)).toBe(avant);
  });

  it('se gagne, en revenant s’il le faut', () => {
    // Les achats qu'on a d'habitude à ce niveau.
    for (const [n, achats] of [
      [10, { murs: 2, puissance: 1 }],
      [60, { murs: 8, taille: 3, puissance: 4, canon: 2, munitions: 3 }],
    ] as const) {
      let etat: number[] | null = null;
      let gagne = false;
      for (let essai = 0; essai < 4 && !gagne; essai++) {
        const p = partie(n, achats);
        if (etat) reprendreTour(p, etat);
        jouer(p, 40, 1);
        gagne = p.gagnant === 0;
        etat = etatTour(p);
      }
      expect(gagne, `niveau ${n}`).toBe(true);
    }
  }, 60_000);
});
