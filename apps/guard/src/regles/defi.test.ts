import { describe, expect, it } from 'vitest';
import {
  ATTAQUANTS,
  ATTAQUE,
  attaqueValable,
  avancer,
  commencer,
  COLONNES,
  DEBUTANT,
  ENNEMIS,
  foinGarde,
  geste,
  montrerAttaque,
  niveauDefi,
  PAS,
  peutAttaquer,
  pointsRestants,
  RANGS,
  rejouerDefense,
  rythmeDe,
  VIF,
  type Attaquant,
  type Joueur,
  type Partie,
  type Pose,
} from '.';
import { Hasard } from './hasard';

/** Dépense les vingt points au hasard, sur des cases au hasard. */
function auHasard(graine: number, parmi: readonly Attaquant[] = ATTAQUANTS): Pose[] {
  const h = new Hasard(graine * 7919);
  const pose: Pose[] = [];
  for (let k = 0; k < 400; k++) {
    const qui = h.choisir(parmi);
    const place = h.entier(RANGS * COLONNES);
    if (peutAttaquer(pose, qui, place)) pose.push([qui, place]);
  }
  return pose;
}
function defendre(numero: number, pose: readonly Pose[], joueur: Joueur): Partie {
  const p = commencer(niveauDefi(numero, pose));
  const tous = Math.round(rythmeDe(p, joueur) / PAS);
  for (let i = 0; !p.fin && p.t < 600; i++) {
    avancer(p, PAS);
    if (i % tous === 0) geste(p, joueur);
  }
  return p;
}

describe('l’attaque', () => {
  it('coûte des points, une case chacun', () => {
    const pose: Pose[] = [
      ['geante', 0],
      ['carotte', 44],
    ];
    expect(pointsRestants(pose)).toBe(15);
    expect(peutAttaquer(pose, 'robot', 0)).toBe(false);
    expect(peutAttaquer(pose, 'robot', 45)).toBe(false);
    expect(peutAttaquer(pose, 'robot', 1)).toBe(true);
    expect(attaqueValable(pose)).toBe(true);
    expect(attaqueValable([])).toBe(false);
    expect(attaqueValable([...pose, ['pot', 44]])).toBe(false);
    const trop = Array.from({ length: 6 }, (_, i): Pose => ['geante', i]);
    expect(attaqueValable(trop.slice(1))).toBe(true);
    expect(attaqueValable(trop)).toBe(false);
  });

  it('fait venir la colonne de gauche en premier, chacun dans son rang', () => {
    const pose: Pose[] = [
      ['renard', COLONNES * 2 + 8],
      ['carotte', COLONNES * 4],
      ['robot', COLONNES + 3],
    ];
    const { arrivees } = niveauDefi(1, pose);
    expect(arrivees.map((a) => [a.qui, a.rang])).toEqual([
      ['carotte', 4],
      ['robot', 1],
      ['renard', 2],
    ]);
    expect(arrivees[0]!.t).toBeLessThan(arrivees[1]!.t);
    expect(montrerAttaque(1, pose).intrus.map((e) => [e.qui, e.rang, e.x])).toEqual([
      ['renard', 2, 8.5],
      ['carotte', 4, 0.5],
      ['robot', 1, 3.5],
    ]);
  });
});

describe('la défense', () => {
  it('se rejoue ailleurs exactement pareil', () => {
    for (const [i, joueur] of [VIF, DEBUTANT, VIF].entries()) {
      const pose = auHasard(i + 1);
      const p = defendre(i + 1, pose, joueur);
      expect(p.gestes.length).toBeGreaterThan(10);
      expect(rejouerDefense(i + 1, pose, p.gestes)).toBe(foinGarde(p));
    }
  });

  it('refuse un geste impossible, ou qui n’arrive jamais', () => {
    const pose = auHasard(1);
    const { gestes } = defendre(1, pose, VIF);
    // Un garde sans popcorn pour le payer, un grain jamais tombé, un geste après la fin.
    expect(rejouerDefense(1, pose, [[0, 1, 5, 0], ...Array(3).fill([0, 1, 5, 1])])).toBeNull();
    expect(rejouerDefense(1, pose, [[5, 0, 999, 0]])).toBeNull();
    expect(rejouerDefense(1, pose, [...gestes, [999_999, 2, 1, 0]])).toBeNull();
    expect(rejouerDefense(1, pose, [[0, 1, 99, 0]])).toBeNull();
  });

  it('continue jusqu’à la dernière botte : qui entre par un rang vide en prend une autre', () => {
    // La botte d'un rang balaie tout son rang ; le suivant n'arrive qu'après.
    const deux = (...rangs: number[]): Pose[] =>
      rangs.flatMap((r): Pose[] => [0, 8].map((col) => ['carotte', COLONNES * r + col]));
    expect(rejouerDefense(1, [['carotte', COLONNES * 2]], [])).toBe(4);
    expect(rejouerDefense(1, deux(2), [])).toBe(3);
    expect(rejouerDefense(1, deux(1, 4), [])).toBe(1);
    expect(rejouerDefense(1, deux(0, 1, 2, 3), [])).toBe(0);
  });

  it('s’arrête au bout d’un moment, avec le foin encore là', () => {
    // Quelqu'un manque toujours, comme derrière un mur sans fin.
    const arrivees = [{ t: 9999, qui: 'carotte', rang: 0 }] as const;
    const p = commencer({ ...niveauDefi(1, []), arrivees });
    while (!p.fin) avancer(p, PAS);
    expect([p.fin, Math.round(p.t), foinGarde(p)]).toEqual(['gagne', ATTAQUE.duree, 5]);
  });

  it('un niveau du jeu, lui, ne note rien', () => {
    const p = commencer({ ...niveauDefi(1, auHasard(1)), defi: undefined } as never);
    for (let i = 0; i < 600; i++) avancer(p, PAS);
    geste(p, VIF);
    expect(p.gestes).toEqual([]);
  });

  it(
    '20 points font un vrai combat, sans attaquant qui gagne à tous les coups',
    { timeout: 60_000 },
    () => {
      const moyenne = (parmi: readonly Attaquant[], joueur: Joueur): number => {
        const n = [1, 2, 3, 4, 5, 6];
        const total = n.reduce((s, g) => s + foinGarde(defendre(g, auHasard(g, parmi), joueur)), 0);
        return total / n.length;
      };
      const lot = moyenne(ATTAQUANTS, VIF);
      expect(lot).toBeGreaterThan(1);
      expect(lot).toBeLessThan(4.6);
      for (const qui of ATTAQUANTS.filter((q) => ENNEMIS[q].des > 0))
        expect(moyenne([qui], VIF), qui).toBeGreaterThan(0.8);
    },
  );
});
