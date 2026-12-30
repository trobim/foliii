import { describe, expect, it } from 'vitest';
import {
  AMELIORATIONS_VIDES,
  aUnePorte,
  LARGEUR,
  OBUS_DES,
  PLUIE,
  VERSION_DUEL,
  avancer,
  creerNiveau,
  creerDuel,
  creerPartie,
  guider,
  jouerTir,
  porteOuverte,
  rejouerDuel,
  rouler,
  tirer,
  type Heros,
  type DepartDuel,
  type Partie,
  type Visee,
} from '.';

const EQUIPES: [Heros[], Heros[]] = [['popcorn', 'chocolat'], []];
const partie = (n: number, jauge = 0): Partie => creerPartie(creerNiveau(n), EQUIPES, jauge);
/** Les niveaux qui ont une porte. */
const NIVEAUX = Array.from({ length: 60 }, (_, i) => i + 1).filter(aUnePorte);
const PLUIE_TIR: Visee = { sorte: 'boulet', angle: 0.8, force: 1, pluie: true };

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

const de = (graine: number): DepartDuel => ({
  graine,
  chateau: AMELIORATIONS_VIDES,
  equipe: ['popcorn', 'chocolat'],
});

describe('les portes', () => {
  it('sont rares : une seule, dans un niveau sur quatre, jamais dans la roche', () => {
    const avec: number[] = [];
    for (let n = 1; n <= 80; n++) {
      const { portes, relief } = partie(n);
      expect(portes.length, `niveau ${n}`).toBe(aUnePorte(n) ? 1 : 0);
      for (const q of portes) {
        avec.push(n);
        for (let y = q.y - q.haut / 2; y < q.y + q.haut / 2; y += 2)
          expect(relief.lire(q.x, y), `niveau ${n}`).toBe(0);
      }
    }
    expect(avec).toHaveLength(20);
    expect(avec[0]).toBe(3);
    expect(new Set(avec.map((n) => partie(n).portes[0]!.multiple))).toEqual(new Set([2, 5, 10]));
  }, 60_000);

  it('la courbe parfaite : un pic seul, et la porte x10 juste au-dessus', () => {
    const pics = NIVEAUX.filter((n) => creerNiveau(n).obstacle === 'sommet');
    expect(pics.length).toBeGreaterThan(2);
    for (const n of pics) {
      const { portes, relief } = partie(n);
      expect(portes.map((q) => q.multiple)).toEqual([10]);
      const q = portes[0]!;
      expect(relief.sommet(q.x - 3, 6, 0) - (q.y + q.haut / 2)).toBeLessThan(16);
    }
  }, 60_000);

  it('un obus en sort en plusieurs exemplaires, une seule fois', () => {
    for (const n of NIVEAUX.slice(0, 5)) {
      const { p, multiple } = traverser(n)!;
      expect(p.obus).toHaveLength(multiple);
      let plus = 0;
      while (p.phase === 'vol') {
        avancer(p);
        plus = Math.max(plus, p.obus.length);
      }
      expect(plus).toBeLessThanOrEqual(multiple);
      // Elle a servi : fermée pour moi, plus jamais ouverte.
      expect(p.portes[0]!.servie).toEqual([true, false]);
      expect(porteOuverte(p, 0, p.portes[0]!)).toBe(false);
    }
  }, 60_000);

  it('un piment multiplié obéit une seule fois, même celui qui est déjà sous le doigt', () => {
    const { p } = traverser(
      NIVEAUX.find((n) => n >= OBUS_DES.guide)!,
      'guide',
    )!;
    const o = p.obus[0]!;
    expect(guider(p, o.x, o.y)).toBe(false);
    p.obus[1]!.x += 30;
    expect(guider(p, o.x, o.y)).toBe(true);
    expect(p.obus.some((u) => u.guide)).toBe(false);
  }, 60_000);

  it('en duel, rares aussi, au milieu, et une fois pour chacun', () => {
    let combien = 0;
    for (let g = 1; g <= 100; g++) {
      const p = creerDuel(de(g));
      expect(p.portes.length).toBeLessThan(2);
      for (const q of p.portes) {
        combien++;
        expect(q.x).toBe(LARGEUR / 2);
        q.servie[0] = true;
        expect([porteOuverte(p, 0, q), porteOuverte(p, 1, q)]).toEqual([false, true]);
      }
    }
    expect(combien).toBeGreaterThan(12);
    expect(combien).toBeLessThan(38);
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
    for (const n of [1, 2, 6, 8, 9, 14, 16, 18, 28, 38]) {
      const p = partie(n, PLUIE.pleine);
      // Là où des chariots ont roulé, la pluie les suit.
      p.tour = 1;
      rouler(p, 1, 30);
      p.tour = 0;
      const avant = p.blocs.filter((b) => b.camp === 1).reduce((s, b) => s + b.pv, 0);
      let plus = 0;
      expect(tirer(p, 0, PLUIE_TIR)).toBe(true);
      while (p.phase === 'vol') {
        plus = Math.max(plus, p.obus.length);
        avancer(p);
      }
      // Une porte ne multiplie pas la pluie.
      expect(plus).toBe(PLUIE.carottes);
      expect(p.blocs.filter((b) => b.camp === 1).reduce((s, b) => s + b.pv, 0)).toBeLessThan(
        avant * 0.85,
      );
      expect(p.gagnant, `niveau ${n}`).toBeNull();
      expect(p.jauges[0], `niveau ${n}`).toBe(0);
    }
  }, 60_000);

  it('en duel, le serveur la refuse tant qu’elle n’est pas gagnée', () => {
    expect(rejouerDuel(de(4), [{ ...PLUIE_TIR }])).toBeNull();
    const tirs = Array.from({ length: 24 }, (_, i) => ({
      sorte: 'boulet' as const,
      angle: 0.95 + (i % 5) * 0.03,
      force: 0.95,
    }));
    let k = 0;
    let p: Partie | null = null;
    while (++k < tirs.length && (p = rejouerDuel(de(4), tirs.slice(0, k)))!.phase !== 'fini')
      if (p!.jauges[p!.tour] >= PLUIE.pleine) break;
    expect(p!.jauges[p!.tour]).toBe(PLUIE.pleine);
    const camp = p!.tour;
    const apres = rejouerDuel(de(4), [...tirs.slice(0, k), { ...PLUIE_TIR }])!;
    expect(apres).not.toBeNull();
    expect(apres.jauges[camp]).toBe(0);
    expect(VERSION_DUEL).toBeGreaterThanOrEqual(4);
  }, 60_000);
});
