import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  LARGEUR,
  PLUIE,
  VERSION_DUEL,
  avancer,
  creerNiveau,
  creerPartie,
  guider,
  jouerTir,
  niveauDuel,
  rejouerDuel,
  tirer,
  type DepartDuel,
  type Heros,
  type Partie,
  type Visee,
} from '.';

const EQUIPES: [Heros[], Heros[]] = [['popcorn', 'chocolat'], []];
const partie = (n: number, jauge = 0): Partie => creerPartie(creerNiveau(n), EQUIPES, jauge);
const PLUIE_TIR: Visee = { sorte: 'boulet', angle: 0.8, force: 1, pluie: true };
const depart = (graine: number): DepartDuel => ({
  graine,
  equipes: [
    ['popcorn', 'chocolat'],
    ['mimou', 'poupi'],
  ],
  ameliorations: [AMELIORATIONS_VIDES, AMELIORATIONS_VIDES],
});

/** Le premier tir au boulet qui passe une porte, et combien d'obus volent alors. */
function traverser(n: number, sorte: Visee['sorte'] = 'boulet') {
  for (let angle = 0.3; angle < 1.45; angle += 0.03)
    for (const force of [0.7, 0.8, 0.9, 1]) {
      const p = partie(n);
      p.vent = 0;
      if (!tirer(p, 0, { sorte, angle, force })) continue;
      for (let i = 0; i < 400 && p.phase === 'vol'; i++) {
        p.faits.length = 0;
        avancer(p);
        const f = p.faits.find((x) => x.quoi === 'porte');
        if (f?.quoi === 'porte') return { p, multiple: f.porte.multiple };
      }
    }
  return null;
}

describe('les portes', () => {
  it('il y en a à chaque niveau, sauf au premier, et jamais dans la roche ni l’une sur l’autre', () => {
    expect(partie(1).portes).toEqual([]);
    for (let n = 2; n <= 50; n++) {
      const { portes, relief } = partie(n);
      expect(portes.length, `niveau ${n}`).toBeGreaterThan(0);
      for (const q of portes) {
        for (let y = q.y - q.haut / 2; y < q.y + q.haut / 2; y += 2)
          expect(relief.lire(q.x, y), `niveau ${n}`).toBe(0);
        for (const r of portes)
          if (r !== q)
            expect(
              Math.abs(r.x - q.x) > 24 || Math.abs(r.y - q.y) > (r.haut + q.haut) / 2,
              `niveau ${n}`,
            ).toBe(true);
      }
    }
  }, 60_000);

  it('tous les six niveaux, une seule porte x10, juste au-dessus du sommet', () => {
    for (const n of [6, 18, 24]) {
      const { portes, relief } = partie(n);
      expect(portes.map((q) => q.multiple)).toEqual([10]);
      const q = portes[0]!;
      expect(relief.sommet(q.x - 3, 6, 0) - (q.y + q.haut / 2)).toBeLessThan(16);
    }
  }, 60_000);

  it('un obus en sort en plusieurs exemplaires, une seule fois', () => {
    for (const n of [2, 6]) {
      const { p, multiple } = traverser(n)!;
      expect(p.obus).toHaveLength(multiple);
      let plus = 0;
      while (p.phase === 'vol') {
        avancer(p);
        plus = Math.max(plus, p.obus.length);
      }
      expect(plus).toBeLessThanOrEqual(multiple);
    }
  }, 60_000);

  it('un piment multiplié obéit une seule fois, même celui qui est déjà sous le doigt', () => {
    const { p } = traverser(24, 'guide')!;
    const o = p.obus[0]!;
    expect(guider(p, o.x, o.y)).toBe(false);
    p.obus[1]!.x += 30;
    expect(guider(p, o.x, o.y)).toBe(true);
    expect(p.obus.some((u) => u.guide)).toBe(false);
  }, 60_000);

  it('en duel, elles sont pareilles pour les deux', () => {
    for (let g = 1; g <= 80; g++) {
      const { portes } = creerPartie(niveauDuel(depart(g)), EQUIPES);
      const vues = (miroir: boolean) =>
        portes.map((q) => `${miroir ? LARGEUR - q.x : q.x} ${q.y} ${q.multiple}`).sort();
      expect(vues(true), `graine ${g}`).toEqual(vues(false));
      expect(portes.length).toBeGreaterThan(0);
    }
  }, 60_000);
});

describe('la pluie de carottes', () => {
  it('attend que la jauge soit pleine, et la jauge se remplit en jouant', () => {
    const p = partie(2);
    expect(tirer(p, 0, PLUIE_TIR)).toBe(false);
    jouerTir(p, { sorte: 'boulet', angle: 0.9, force: 0.6 });
    expect(p.jauges[0]).toBeGreaterThanOrEqual(PLUIE.tir);
    expect(partie(2, 9999).jauges[0]).toBe(PLUIE.pleine);
  }, 60_000);

  it('casse des blocs, vide la jauge et ne gagne jamais toute seule', () => {
    for (const n of [1, 2, 6, 9, 16, 28]) {
      const p = partie(n, PLUIE.pleine);
      const avant = p.blocs.filter((b) => b.camp === 1).reduce((s, b) => s + b.pv, 0);
      let plus = 0;
      expect(tirer(p, 0, PLUIE_TIR)).toBe(true);
      while (p.phase === 'vol') {
        plus = Math.max(plus, p.obus.length);
        avancer(p);
      }
      // Une porte ne multiplie pas la pluie.
      expect(plus).toBe(PLUIE.carottes);
      expect(p.blocs.filter((b) => b.camp === 1).reduce((s, b) => s + b.pv, 0)).toBeLessThan(avant);
      expect(p.gagnant, `niveau ${n}`).toBeNull();
      expect(p.jauges[0], `niveau ${n}`).toBe(0);
    }
  }, 60_000);

  it('en duel, le serveur la refuse tant qu’elle n’est pas gagnée', () => {
    expect(rejouerDuel(depart(4), [{ ...PLUIE_TIR }])).toBeNull();
    const tirs = Array.from({ length: 24 }, (_, i) => ({
      sorte: 'boulet' as const,
      angle: 0.95 + (i % 5) * 0.03,
      force: 0.95,
    }));
    let k = 0;
    let p: Partie | null = null;
    while (++k < tirs.length && (p = rejouerDuel(depart(4), tirs.slice(0, k)))!.phase !== 'fini')
      if (p!.jauges[p!.tour] >= PLUIE.pleine) break;
    expect(p!.jauges[p!.tour]).toBe(PLUIE.pleine);
    const camp = p!.tour;
    const apres = rejouerDuel(depart(4), [...tirs.slice(0, k), { ...PLUIE_TIR }])!;
    expect(apres).not.toBeNull();
    expect(apres.jauges[camp]).toBe(0);
    expect(VERSION_DUEL).toBeGreaterThanOrEqual(4);
  }, 60_000);
});
