import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  DEBUT,
  Hasard,
  SOL,
  acheter,
  avancer,
  creerNiveau,
  creerPartie,
  erreurDesRenards,
  etoilesDe,
  noter,
  tirer,
  viser,
  type Partie,
  type Progression,
} from '.';

/** `erreur` : 0.5 pour un bon joueur, 1.6 pour quelqu'un qui débute. */
function jouer(n: number, pr: Progression, erreur: number, graine: number): Partie {
  const p = creerPartie(
    creerNiveau(n, pr.ameliorations),
    [pr.equipe, []],
    [pr.ameliorations.canon, 0],
  );
  const h = new Hasard(graine);
  for (let i = 0; i < 200_000 && p.phase !== 'fini' && p.tirs[0] < 60; i++) {
    if (p.phase !== 'vise') avancer(p);
    else if (p.tour === 1) tirer(p, 1, viser(p, 1, erreurDesRenards(p), h, 0.5));
    else tirer(p, 0, viser(p, 0, erreur * Math.max(0.5, 1 - p.tirs[0] * 0.06), h, 0.2));
    p.faits.length = 0;
  }
  return p;
}
/** Quelqu'un qui dépense ses pièces au fur et à mesure. */
function arriveA(n: number): Progression {
  let p = DEBUT;
  for (let k = 1; k < n; k++) {
    [p] = noter(p, k, 2);
    for (const q of ['murs', 'taille', 'canon', 'munitions'] as const) p = acheter(p, q);
  }
  return p;
}

describe('les niveaux', () => {
  it('sont toujours les mêmes pour un même numéro', () => {
    expect(creerNiveau(27)).toEqual(creerNiveau(27));
    expect(creerNiveau(1).ventMax).toBe(0);
  });
  it('posent deux bases complètes, avec une cloche chacune', () => {
    for (let n = 1; n <= 40; n++) {
      const p = creerPartie(creerNiveau(n), [DEBUT.equipe, []]);
      for (const camp of [0, 1]) {
        const siens = p.blocs.filter((b) => b.camp === camp);
        expect(siens.filter((b) => b.matiere === 'cloche')).toHaveLength(1);
        expect(Math.max(...siens.map((b) => b.y))).toBeLessThan(SOL);
      }
      // Rien ne tombe tout seul au départ.
      for (let i = 0; i < 60; i++) avancer(p);
      expect(p.faits.filter((f) => f.quoi === 'casse')).toHaveLength(0);
    }
    // Quarante terrains : 0,6 s ici, plus de 5 s quand la machine de GitHub est chargée.
  }, 60_000);
  it.each([1, 2, 4, 6, 9, 11, 14, 16, 25])(
    'le niveau %i se gagne, même en débutant',
    (n) => {
      const pr = arriveA(n);
      // Quatre essais au plus pour un débutant.
      const gagne = [0, 1, 2, 3].some((k) => jouer(n, pr, 1.6, n * 100 + k).gagnant === 0);
      expect(gagne).toBe(true);
    },
    60_000,
  );
});

describe('les tirs', () => {
  const partie = (n = 1): Partie => creerPartie(creerNiveau(n), [[], []]);
  const finir = (p: Partie): void => {
    for (let i = 0; i < 5000 && p.phase !== 'vise' && p.phase !== 'fini'; i++) avancer(p);
  };
  it('un tir passe la main aux renards et creuse la terre', () => {
    const p = partie();
    const avant = p.relief.version;
    expect(tirer(p, 0, { sorte: 'boulet', angle: 0.3, force: 0.5 })).toBe(true);
    finir(p);
    expect(p.tour).toBe(1);
    expect(p.relief.version).toBeGreaterThan(avant);
  });
  it('ne tire ni hors de son tour, ni sans munitions', () => {
    const p = partie();
    expect(tirer(p, 1, { sorte: 'boulet', angle: 0.8, force: 0.8 })).toBe(false);
    expect(tirer(p, 0, { sorte: 'fusee', angle: 0.8, force: 0.8 })).toBe(false);
  });
});

describe('les pièces', () => {
  it('une victoire ouvre la suite, une défaite console', () => {
    const [p, gain] = noter(DEBUT, 1, 3);
    expect(p.niveau).toBe(2);
    expect(p.pieces).toBe(gain);
    const [q] = noter(p, 2, 0);
    expect(q.niveau).toBe(2);
    expect(q.pieces).toBeGreaterThan(p.pieces);
  });
  it('sans assez de pièces, rien ne change', () => {
    expect(acheter(DEBUT, 'murs')).toBe(DEBUT);
    expect(DEBUT.ameliorations).toEqual(AMELIORATIONS_VIDES);
    expect(etoilesDe(creerPartie(creerNiveau(1), [[], []]))).toBe(0);
  });
});
