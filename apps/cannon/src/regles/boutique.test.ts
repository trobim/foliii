import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  BLOC,
  DEBUT,
  Hasard,
  PV,
  SOL,
  SORTES,
  TOUTES,
  acheter,
  avancer,
  canonsDe,
  construire,
  creerNiveau,
  creerPartie,
  depenseDe,
  erreurDesRenards,
  habiller,
  noter,
  prixDe,
  tirer,
  viser,
  type Ameliorations,
  type Fait,
  type Partie,
  type Progression,
  type Sorte,
} from '.';

const avec = (a: Partial<Ameliorations>): Ameliorations => ({ ...AMELIORATIONS_VIDES, ...a });
/** Un combat à terrain plat et sans vent ; `eux` : ce qu'ont les renards. */
function combat(a: Partial<Ameliorations>, eux: Partial<Ameliorations> = {}): Partie {
  const n = creerNiveau(1, avec(a));
  const { bases, atouts } = creerNiveau(1, avec(eux));
  n.bases[1] = bases[0];
  n.atouts = [n.atouts![0], atouts![0]];
  const p = creerPartie(n, [[], []]);
  for (const m of p.munitions) for (const s of SORTES) m[s] = 9;
  return p;
}
/** Laisse voler jusqu'au prochain tir ; rend tout ce qui s'est passé. */
function finir(p: Partie): Fait[] {
  const faits: Fait[] = [];
  for (let i = 0; i < 4000 && p.phase !== 'vise' && p.phase !== 'fini'; i++) {
    avancer(p);
    faits.push(...p.faits.splice(0));
  }
  return faits;
}
function tirerEtVoir(p: Partie, sorte: Sorte = 'boulet', angle = 0.9, force = 0.85): Fait[] {
  p.faits.length = 0;
  expect(tirer(p, p.tour, { sorte, angle, force })).toBe(true);
  return finir(p);
}
const compte = (f: Fait[], quoi: Fait['quoi']): number => f.filter((x) => x.quoi === quoi).length;

describe('ce qui s’achète', () => {
  it('chaque canon tire une fois, puis c’est aux renards', () => {
    const p = combat({ canons: 2, taille: 6 });
    expect(canonsDe(p, 0)).toHaveLength(3);
    for (const actif of [0, 1, 2]) {
      expect([p.tour, p.actif]).toEqual([0, actif]);
      tirerEtVoir(p);
    }
    expect([p.tour, p.actif]).toEqual([1, 0]);
  });
  it('le bouclier arrête un tir par niveau, et rien ne casse dessous', () => {
    const p = combat({ canons: 2, taille: 4 }, { bouclier: 2 });
    const vise = (): Fait[] => {
      const v = viser(p, 0, 0, new Hasard(4), 0);
      return tirerEtVoir(p, 'boulet', v.angle, v.force);
    };
    for (const reste of [1, 0]) {
      const f = vise();
      expect([compte(f, 'bouclier'), compte(f, 'casse')]).toEqual([1, 0]);
      expect(p.boucliers[1]).toBe(reste);
    }
    expect(compte(vise(), 'bouclier')).toBe(0);
  });
  it('la cave met la cloche sous la terre', () => {
    const hauteur = (cave: number): number =>
      combat({ cave }).blocs.find((b) => b.camp === 0 && b.matiere === 'cloche')!.y;
    expect(hauteur(0)).toBeLessThan(SOL);
    expect(hauteur(1)).toBeGreaterThanOrEqual(SOL);
    expect(hauteur(2)).toBeGreaterThan(hauteur(1));
  });
  it('l’équipe de réparation passe à chaque tour', () => {
    const p = combat({ reparation: 2 });
    const mur = p.blocs.filter((b) => b.camp === 0 && b.matiere !== 'cloche').slice(0, 3);
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    for (const b of mur) b.pv = (b.max ?? b.pv) / 2;
    const f = tirerEtVoir(p, 'boulet', 1.5, 0.3);
    expect(compte(f, 'repare')).toBe(2);
  });
  it('le ventilateur raccourcit les tirs des renards, pas les miens', () => {
    const chute = (ventilateur: number, camp: 0 | 1): number => {
      const p = combat({ ventilateur });
      if (camp === 1) tirerEtVoir(p, 'boulet', 1.5, 0.3);
      p.vent = 0;
      p.blocs = p.blocs.filter((b) => b.camp !== 0 || b.matiere === 'cloche');
      p.faits.length = 0;
      tirer(p, camp, { sorte: 'mortier', angle: 0.8, force: 0.8 });
      let x = 0;
      while (p.phase === 'vol') {
        x = p.obus[0]?.x ?? x;
        avancer(p);
      }
      return x;
    };
    expect(chute(3, 0)).toBeCloseTo(chute(0, 0));
    expect(chute(3, 1)).toBeGreaterThan(chute(0, 1));
  });
  it('au niveau 5, la cosse lâche sept petits pois', () => {
    const pois = (grappe: number): number => {
      const p = combat({ grappe });
      tirer(p, 0, { sorte: 'grappe', angle: 1, force: 0.8 });
      let plus = 0;
      while (p.phase === 'vol') {
        avancer(p);
        plus = Math.max(plus, p.obus.length);
      }
      return plus;
    };
    expect([pois(0), pois(3), pois(4)]).toEqual([5, 5, 7]);
  });
});

describe('chaque achat', () => {
  it('plus un bloc est cher, plus l’écart avec le précédent est grand', () => {
    const pv = (['foin', 'bois', 'pierre', 'metal', 'or', 'cristal'] as const).map((m) => PV[m]);
    const ecarts = pv.slice(1).map((n, i) => n - pv[i]!);
    expect(Math.min(...ecarts)).toBeGreaterThan(0);
    expect(ecarts).toEqual([...ecarts].sort((a, b) => a - b));
    expect(PV.cristal).toBeGreaterThan(PV.or * 1.5);
  });
  it('une réparation compte aussi sur les blocs les plus durs', () => {
    const p = combat({ reparation: 1, murs: 30 });
    const dur = p.blocs.find((b) => b.camp === 0 && b.matiere === 'cristal')!;
    dur.pv = 1;
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    expect(dur.pv).toBeCloseTo(1 + dur.max! / 4);
  });
  it('change le château, quel que soit le nombre de canons', () => {
    /** Tout ce que les blocs encaissent, sur plusieurs tirages. */
    const solidite = (a: Partial<Ameliorations>): number => {
      let total = 0;
      for (let graine = 1; graine <= 12; graine++) {
        let id = 0;
        const plan = creerNiveau(1, avec(a)).bases[0];
        for (const b of construire(0, plan, new Hasard(graine), () => id++).blocs) total += b.pv;
      }
      return total;
    };
    for (const canons of [0, 1, 2])
      for (const murs of [0, 6, 20]) {
        for (let n = 0; n < 8; n++)
          expect(solidite({ canons, murs, taille: n + 1 })).toBeGreaterThan(
            solidite({ canons, murs, taille: n }),
          );
        for (let n = 0; n < 3; n++)
          expect(solidite({ canons, murs, cave: n + 1 })).toBeGreaterThan(
            solidite({ canons, murs, cave: n }),
          );
      }
    for (let n = 0; n < 40; n++)
      expect(solidite({ murs: n + 1 })).toBeGreaterThan(solidite({ murs: n }));
  });
  it('un bloc reposé est neuf', () => {
    // Trois réparations : les fêlures de mon propre tir d'abord, puis un bloc reposé.
    const p = combat({ reparation: 3 });
    const vieux = new Set(p.blocs.map((b) => b.id));
    p.blocs = p.blocs.filter((b) => b.camp === 1 || b.matiere !== 'toit');
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    const neufs = p.blocs.filter((b) => !vieux.has(b.id));
    expect(neufs.length).toBeGreaterThan(0);
    for (const b of neufs) expect([b.matiere, b.pv]).toEqual(['bois', PV.bois]);
  });
  it('un canon coincé pendant mon tour ne passe qu’un tour', () => {
    const p = combat({ canons: 1, taille: 4 });
    tirer(p, 0, { sorte: 'boulet', angle: 0.9, force: 0.6 });
    p.renforts[0][0]!.bloque = 1;
    finir(p);
    expect(p.tour).toBe(1);
    tirerEtVoir(p, 'boulet', 1.5, 0.3);
    expect([p.tour, p.actif, p.file]).toEqual([0, 0, [1]]);
  });
});

describe('les prix', () => {
  it('murs et puissance ne s’arrêtent jamais, le reste a une fin', () => {
    const loin = avec(Object.fromEntries(TOUTES.map((q) => [q, 200])));
    expect(TOUTES.filter((q) => prixDe(loin, q) !== null)).toEqual(['murs', 'canon']);
    for (const q of TOUTES)
      for (let k = 0; k < 12; k++) {
        const [avant, apres] = [k, k + 1].map((n) => prixDe(avec({ [q]: n }), q));
        if (avant != null && apres != null) expect(apres).toBeGreaterThan(avant);
      }
  });
  it('un habillage se paie une fois, et se remet pour rien', () => {
    const riche: Progression = { ...DEBUT, pieces: 650 };
    const p = habiller(habiller(riche, 'toit', 5), 'toit', 0);
    expect([p.pieces, p.styles, p.style.toit]).toEqual([250, ['toit-5'], 0]);
    expect(habiller(p, 'toit', 5).pieces).toBe(250);
    expect(habiller(p, 'murs', 3)).toBe(p);
    expect(depenseDe(p)).toBe(400);
  });
});

/** Quelqu'un qui met ses pièces là où il en a besoin. */
function arriveA(n: number): Progression {
  let p = DEBUT;
  const ordre = ['canon', 'taille', 'canons', 'murs', 'cave', 'bouclier', 'reparation'] as const;
  for (let k = 1; k < n; k++) {
    [p] = noter(p, k, 2);
    for (const q of ordre) p = acheter(p, q);
  }
  return p;
}
describe('les renards renforcés', () => {
  it('protègent leur cloche de mieux en mieux', () => {
    const autour = (n: number, m: 'or' | 'cristal'): number => {
      const { blocs } = creerPartie(creerNiveau(n), [[], []]);
      const c = blocs.find((b) => b.camp === 1 && b.matiere === 'cloche')!;
      return blocs.filter(
        (b) => b.camp === 1 && b.matiere === m && Math.abs(b.x - c.x) + Math.abs(b.y - c.y) <= BLOC,
      ).length;
    };
    // Les niveaux 20, 40 et 65 sont des tours géantes : on regarde le château d'après.
    expect([autour(19, 'or'), autour(21, 'or'), autour(41, 'or')]).toEqual([0, 1, 4]);
    // Au fond de la cave, il n'y a rien sous la cloche.
    expect(autour(66, 'cristal')).toBe(3);
    // La tour, elle, ne met que de l'or, à partir du niveau 40.
    expect([autour(35, 'or'), autour(40, 'or'), autour(65, 'cristal')]).toEqual([0, 1, 0]);
  });
  it.each([30, 45, 70])(
    'le niveau %i se gagne',
    (n) => {
      const pr = arriveA(n);
      const gagne = [0, 1, 2, 3].some((k) => {
        const p = creerPartie(creerNiveau(n, pr.ameliorations), [pr.equipe, []]);
        const h = new Hasard(n * 100 + k);
        for (let i = 0; i < 200_000 && p.phase !== 'fini' && p.tirs[0] < 90; i++) {
          if (p.phase !== 'vise') avancer(p);
          else if (p.tour === 1) tirer(p, 1, viser(p, 1, erreurDesRenards(p), h, 0.5));
          else tirer(p, 0, viser(p, 0, 0.5, h, 0.2));
          p.faits.length = 0;
        }
        return p.gagnant === 0;
      });
      expect(gagne).toBe(true);
    },
    60_000,
  );
});
