import { describe, expect, it } from 'vitest';
import {
  COLONNES,
  GEYSER,
  GLACE,
  NUIT,
  PAS,
  PORTAIL,
  RANGS,
  RIVIERE,
  avancer,
  commencer,
  creerNiveau,
  libre,
  poser,
  toucherObjet,
  visible,
  type Arrivee,
  type Niveau,
  type Partie,
  type Terrain,
} from '.';

const LOIN: Arrivee = { t: 9999, qui: 'carotte', rang: 0 };
function partie(terrain: Terrain, arrivees: Arrivee[], plus: Partial<Niveau> = {}): Partie {
  return commencer(
    {
      numero: 11,
      genre: 'garde',
      monde: 'foret',
      terrain,
      surprise: 'aucune',
      ambiance: 'jour',
      rochers: [],
      equipe: ['mais', 'bebe', 'geant', 'mimou', 'chocolat', 'popcorn'],
      arrivees: [...arrivees, LOIN],
      vagues: [],
      imprevus: [],
      ...plus,
    },
    100,
  );
}
function passer(p: Partie, secondes: number, stop?: () => boolean): string[] {
  const vus: string[] = [];
  for (let t = 0; t < secondes && !p.fin && !stop?.(); t += PAS) {
    avancer(p, PAS);
    vus.push(...p.evenements.map((e) => e.quoi));
  }
  return vus;
}
const ici = (rang: number, col: number): number => rang * COLONNES + col;

describe('les mondes', () => {
  it('chacun a son terrain, sauf le jardin et les épreuves sans gardes', () => {
    const quoi = [9, 11, 21, 31, 41, 51].map((n) => creerNiveau(n).terrain?.quoi);
    expect(quoi).toEqual([undefined, 'riviere', 'nuit', 'glace', 'geysers', 'portails']);
    for (let n = 11; n <= 60; n++) {
      const { genre, terrain, rochers, surprise } = creerNiveau(n);
      expect(terrain !== null).toBe(genre === 'garde' || genre === 'train');
      for (const r of rochers) expect(terrain?.cases).not.toContain(r);
      if (terrain) expect(surprise).not.toBe('brume');
    }
  }, 30_000);
});

describe('la rivière', () => {
  const eau: Terrain = { quoi: 'riviere', rangs: [1, 3], cases: [ici(0, RIVIERE.col)] };
  it('ils longent la rive et passent tous par un rondin', () => {
    const p = partie(
      eau,
      [0, 1, 2, 3, 4].map((rang) => ({ t: 0, qui: 'robot', rang })),
    );
    passer(p, 25, () => p.intrus.length > 0 && p.intrus.every((e) => e.x < RIVIERE.col));
    expect(p.intrus).toHaveLength(5);
    for (const e of p.intrus) expect([1, 3]).toContain(e.rang);
  });
  /** Les rangs où quelqu'un, sauf le boss, passe l'eau. */
  function passages(p: Partie, secondes: number): Set<number> {
    const rangs = new Set<number>();
    passer(p, secondes, () => {
      for (const e of p.intrus) if (e.qui !== 'boss' && e.x < RIVIERE.col) rangs.add(e.rang);
      return false;
    });
    return rangs;
  }
  it('même le renard qui a sauté dans l’eau finit sur un rondin', () => {
    // Le garde qu'il saute : en face, sur un nénuphar, ou posé juste sous lui.
    for (const [rang, col, x] of [
      [2, 6, 9],
      [0, 5, 9],
      [2, 6, 6.44],
      [2, 6, 6.3],
    ] as const) {
      const p = partie(eau, [{ t: 0, qui: 'renard', rang }]);
      passer(p, 0.1);
      p.intrus[0]!.x = x;
      expect(poser(p, 'geant', rang, col)).toBe(true);
      expect([1, 3]).toContain([...passages(p, 14)][0]);
    }
  });
  it('même les petits de la géante battue au bord de l’eau', () => {
    const p = partie(eau, [{ t: 0, qui: 'geante', rang: 0 }]);
    passer(p, 1);
    const g = p.intrus[0]!;
    Object.assign(g, { x: 6.3, pv: 1 });
    p.boules.push({ id: 999, qui: 'touffe', x: 6, y: 0.5, vy: 0, touches: [] });
    const rangs = passages(p, 8);
    expect(p.battus).toBeGreaterThan(0);
    expect([...rangs]).toEqual([1]);
  });
  it('même les petits du Méga-Aspi, au niveau 20', () => {
    const niveau = creerNiveau(20);
    const rangs = passages(commencer(niveau), 150);
    expect(rangs.size).toBeGreaterThan(0);
    for (const r of rangs) expect(niveau.terrain!.rangs).toContain(r);
  });
  it('on pose un garde sur un rondin ou un nénuphar, pas dans l’eau', () => {
    const p = partie(eau, []);
    expect([0, 1, 2, 3, 4].map((r) => libre(p, r, RIVIERE.col))).toEqual([
      true,
      true,
      false,
      true,
      false,
    ]);
  });
});

describe('minuit', () => {
  const noir: Terrain = { quoi: 'nuit', rangs: [], cases: [ici(2, 6)] };
  it('un bébé ne tire pas dans le noir ; un champignon allumé montre et éblouit', () => {
    const p = partie(noir, [{ t: 0, qui: 'carotte', rang: 2 }]);
    poser(p, 'bebe', 2, 1);
    passer(p, 8);
    const e = p.intrus[0]!;
    expect(visible(p, e)).toBe(false);
    expect(p.pepins).toHaveLength(0);
    expect(toucherObjet(p, 0)).toBe(true);
    const x = e.x;
    expect(passer(p, 1)).toContain('crache');
    expect(e.x).toBe(x);
    // Il est déjà allumé : rien de plus à toucher.
    expect(toucherObjet(p, 0)).toBe(false);
    passer(p, NUIT.allume + NUIT.recharge);
    expect(toucherObjet(p, 0)).toBe(true);
  });
});

describe('la neige', () => {
  const glace: Terrain = { quoi: 'glace', rangs: [2], cases: [ici(2, GLACE.col)] };
  const deux: Arrivee[] = [
    { t: 0, qui: 'carotte', rang: 1 },
    { t: 0, qui: 'carotte', rang: 2 },
  ];
  it('sur la glace, ils filent', () => {
    const p = partie(glace, deux);
    passer(p, 5);
    const [neige, glisse] = p.intrus.map((e) => COLONNES + 0.6 - e.x);
    expect(glisse! / neige!).toBeCloseTo(GLACE.vitesse, 1);
  });
  it('la boule de neige emporte tout le rang, puis se refait', () => {
    const p = partie(glace, deux);
    passer(p, 5);
    expect(toucherObjet(p, 0)).toBe(true);
    expect(toucherObjet(p, 0)).toBe(false);
    passer(p, 3);
    expect(p.intrus.map((e) => e.rang)).toEqual([1]);
    passer(p, GLACE.recharge);
    expect(toucherObjet(p, 0)).toBe(true);
  });
});

describe('le volcan', () => {
  const feu: Terrain = { quoi: 'geysers', rangs: [], cases: [ici(2, 6)] };
  it('un geyser ne répond que quand il fume, et lance celui qui passe', () => {
    const p = partie(feu, [{ t: 0, qui: 'robot', rang: 2 }]);
    passer(p, 1);
    expect(toucherObjet(p, 0)).toBe(false);
    passer(p, 20, () => p.objets[0]!.actif > 0 && p.intrus[0]!.x < 7);
    const { x, pv } = p.intrus[0]!;
    expect(toucherObjet(p, 0)).toBe(true);
    expect(p.intrus[0]!.pv).toBe(pv - GEYSER.degats);
    passer(p, GEYSER.vol);
    expect(p.intrus[0]!.x).toBeGreaterThan(x + 1);
  });
  it('si on l’oublie, il jaillit tout seul', () => {
    const p = partie(feu, []);
    expect(passer(p, GEYSER.debut + GEYSER.fume + 0.1)).toContain('geyser');
  });
});

describe('l’espace', () => {
  const portes: Terrain = { quoi: 'portails', rangs: [0, 3], cases: [] };
  it('on entre par un rang et on sort par l’autre', () => {
    const p = partie(portes, [{ t: 0, qui: 'robot', rang: 0 }]);
    passer(p, 20, () => (p.intrus[0]?.x ?? 9) < PORTAIL.col);
    expect(p.intrus[0]!.rang).toBe(3);
  });
  it('un garde vise à travers le portail, et ses pépins le prennent', () => {
    const p = partie(portes, [{ t: 0, qui: 'carotte', rang: 0 }]);
    poser(p, 'bebe', 3, 1);
    const pv = 9;
    passer(p, 8, () => (p.intrus[0]?.pv ?? pv) < pv);
    expect(p.intrus[0]!.rang).toBe(0);
    expect(p.intrus[0]!.pv).toBeLessThan(pv);
  });
  it('la botte de foin et les boules du train le prennent aussi', () => {
    const p = partie(portes, [{ t: 0, qui: 'carotte', rang: 3 }]);
    passer(p, 3);
    p.bottes[0]!.x = -0.4;
    passer(p, 3, () => p.intrus.length === 0);
    expect(p.battus).toBe(1);
    expect(p.bottes[0]!.rang).toBe(3);
    p.boules.push({ id: 999, qui: 'touffe', x: 4, y: 0.5, vy: 0, touches: [] });
    passer(p, 0.7);
    expect(p.boules[0]!.y).toBe(3.5);
  });
  it('ils changent de place, toujours sur deux rangs différents', () => {
    const p = partie(portes, []);
    for (let k = 0; k < 6; k++) {
      const avant = [...p.portails!];
      expect(passer(p, PORTAIL.bouge + 0.1)).toContain('bouge');
      const [a, b] = p.portails!;
      expect(a).not.toBe(b);
      expect([a, b]).not.toEqual(avant);
      for (const r of [a, b]) expect(r >= 0 && r < RANGS).toBe(true);
    }
  });
  it('rien ne se pose sur la colonne des portails', () => {
    const p = partie(portes, []);
    for (let r = 0; r < RANGS; r++) expect(libre(p, r, PORTAIL.col)).toBe(false);
  });
});
