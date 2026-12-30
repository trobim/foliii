import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  avancer,
  BLOC,
  caseDe,
  courseDe,
  creerNiveau,
  creerPartie,
  dome,
  FALAISE,
  hauteurDe,
  LARGEUR,
  mondeDe,
  murDe,
  rouler,
  ROUES,
  SOL,
  sousLeDome,
  specialDe,
  tirer,
  type Heros,
  type Partie,
} from '.';

const partie = (n: number, achats = {}, equipe: Heros[] = []): Partie =>
  creerPartie(creerNiveau(n, { ...AMELIORATIONS_VIDES, ...achats }), [equipe, []]);
const GRAND = { taille: 7, cave: 2, canons: 2, bouclier: 1, ventilateur: 1 };
const passer = (p: Partie, camp: 0 | 1): void => {
  for (let i = 0; i < 20_000 && !(p.phase === 'vise' && p.tour === camp); i++) avancer(p);
};

describe('les châteaux qui ne sont pas par terre', () => {
  it('reviennent régulièrement, jamais dans une tour ni sous un plafond', () => {
    expect([4, 14, 24].map(specialDe)).toEqual(['roues', 'roues', 'roues']);
    expect([8, 18, 38].map(specialDe)).toEqual(['falaise', 'falaise', 'falaise']);
    for (let n = 1; n < 200; n++) {
      if (specialDe(n) === 'falaise') expect(mondeDe(n)).not.toBe('grotte');
      if (specialDe(n)) expect(creerNiveau(n).bases[1].geante).toBeUndefined();
    }
  });
  it.each([4, 8, 14, 18, 34, 38, 94, 98])('au niveau %i, rien ne tombe ni ne se touche', (n) => {
    for (const achats of [{}, GRAND]) {
      const p = partie(n, achats);
      const avant = JSON.stringify(p.blocs);
      for (let i = 0; i < 60; i++) avancer(p);
      expect(JSON.stringify(p.blocs)).toBe(avant);
      for (const b of p.blocs) {
        expect(b.x).toBeGreaterThanOrEqual(0);
        expect(b.x + BLOC).toBeLessThanOrEqual(LARGEUR);
        expect(b.y + BLOC).toBeLessThanOrEqual(SOL);
        expect(p.relief.lire(b.x + 2, b.y + 2)).toBe(0);
        expect(p.relief.lire(b.x + BLOC - 2, b.y + BLOC - 2)).toBe(0);
      }
    }
  });
});

describe('les roues', () => {
  it('emmènent tout le château, canons compris, sans sortir de la route', () => {
    const p = partie(14, GRAND);
    const [min, max] = courseDe(p.niveau, 0);
    const xs = (camp: number): number[] => [
      ...p.blocs.filter((b) => b.camp === camp).map((b) => b.x),
      ...[p.canons[camp]!, ...p.renforts[camp]!].map((c) => c.x),
    ];
    const [moi, eux] = [xs(0), xs(1)];
    const bouclier = dome(p, 0).x;
    expect(rouler(p, 0, 999)).toBe(max);
    expect(xs(0)).toEqual(moi.map((x) => x + max));
    expect(dome(p, 0).x).toBe(bouclier + max);
    expect(xs(1)).toEqual(eux);
    expect(rouler(p, 0, -999)).toBe(min);
    expect(xs(0)).toEqual(moi.map((x) => x + min));
    for (const n of [4, 14, 94])
      for (const achats of [{}, GRAND]) {
        const { niveau } = partie(n, achats);
        for (const camp of [0, 1] as const)
          expect(22 + niveau.bases[camp].colonnes * BLOC + courseDe(niveau, camp)[1]).toBeLessThan(
            ROUES.route,
          );
      }
  });
  it('ne roulent qu’à leur tour, avant de tirer, et vers l’autre château', () => {
    const p = partie(14);
    expect(rouler(p, 1, 10)).toBe(0);
    tirer(p, 0, { sorte: 'boulet', angle: 0.1, force: 0.4 });
    expect(rouler(p, 0, 10)).toBe(0);
    passer(p, 1);
    const x = p.canons[1].x;
    expect(rouler(p, 1, 10)).toBe(10);
    expect(p.canons[1].x).toBe(x - 10);
    expect(rouler(partie(1), 0, 10)).toBe(0);
  });
  it('le bloc réparé suit le chariot', () => {
    const p = partie(14, { reparation: 1 });
    rouler(p, 0, 12);
    const xs = new Set(p.blocs.filter((b) => b.camp === 0).map((b) => b.x));
    const k = p.blocs.findIndex((b) => b.camp === 0 && b.matiere === 'toit');
    p.blocs.splice(k, 1);
    const id = p.prochainId;
    tirer(p, 0, { sorte: 'boulet', angle: 0.1, force: 0.4 });
    passer(p, 1);
    tirer(p, 1, { sorte: 'boulet', angle: 0.1, force: 0.4 });
    passer(p, 0);
    const neuf = p.blocs.find((b) => b.id >= id && b.camp === 0);
    expect(neuf && xs.has(neuf.x)).toBe(true);
  });
});

describe('la falaise', () => {
  it('les blocs glissent vers la roche, des deux côtés', () => {
    for (const camp of [0, 1] as const) {
      const p = partie(8);
      const n = p.niveau;
      const pied = caseDe(n, camp, 0, 0);
      p.blocs = p.blocs.filter((b) => b.camp !== camp || b.x !== pied.x || b.y !== pied.y);
      tirer(p, 0, { sorte: 'boulet', angle: 1.5, force: 0.4 });
      passer(p, 1);
      const voie = p.blocs.filter((b) => b.camp === camp && b.y === pied.y).map((b) => b.x);
      const mur = murDe(n, camp);
      const pres = camp === 0 ? Math.max(...voie) + BLOC : Math.min(...voie);
      expect(pres).toBeCloseTo(mur, 1);
      // La tour et son toit, moins le bloc cassé : plus aucun trou.
      expect(new Set(voie.map(Math.round)).size).toBe(hauteurDe(n.bases[camp], 0));
      expect(pied.y + BLOC).toBe(FALAISE.bas);
    }
  });
  it('le bouclier couvre tout le château, couché, des deux côtés', () => {
    const p = partie(38, GRAND);
    for (const camp of [0, 1] as const) {
      const d = dome(p, camp);
      const { colonnes, hauteur } = p.niveau.bases[camp];
      // La tour dépasse, comme sur le sol.
      for (let i = 1; i < colonnes; i++)
        for (let j = 0; j < hauteur - 1; j++) {
          const c = caseDe(p.niveau, camp, i, j);
          expect(sousLeDome(d, camp, c.x + BLOC / 2, c.y + BLOC / 2)).toBe(true);
        }
    }
  });
  it.each([8, 48, 58])(
    'au niveau %i, la foreuse ne passe pas à travers la montagne',
    (n) => {
      for (const cave of [0, 2])
        for (const camp of [0, 1] as const)
          for (let angle = -0.3; angle < 0.5; angle += 0.05) {
            const p = partie(n, { cave, foreuse: 5 });
            if (camp === 1) p.tour = 1;
            p.munitions[camp].foreuse = 1;
            expect(tirer(p, camp, { sorte: 'foreuse', angle, force: 1 })).toBe(true);
            while (p.phase === 'vol' || p.phase === 'chute') avancer(p);
            expect(p.gagnant).toBeNull();
          }
    },
    60_000,
  );
  it('un tir raté n’abîme jamais son propre château', () => {
    const p = partie(8);
    const avant = p.blocs.filter((b) => b.camp === 0).length;
    tirer(p, 0, { sorte: 'boulet', angle: 0, force: 0.4 });
    passer(p, 1);
    expect(p.blocs.filter((b) => b.camp === 0)).toHaveLength(avant);
  });
});
