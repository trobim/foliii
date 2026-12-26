import { describe, expect, it } from 'vitest';
import {
  BULLE,
  COLONNES,
  CURIEUX,
  GARDES,
  GEL,
  PAS,
  PIQUANTS,
  RENFORTS,
  RENFORTS_DES,
  RIVIERE,
  avancer,
  commencer,
  creerNiveau,
  jouerSeul,
  libre,
  poser,
  visible,
  type Arrivee,
  type Defenseur,
  type Intrus,
  type Niveau,
  type Partie,
} from '.';
import { arriver } from './base';

const LOIN: Arrivee = { t: 9999, qui: 'carotte', rang: 0 };
function partie(plus: Partial<Niveau> = {}): Partie {
  return commencer(
    {
      numero: 11,
      genre: 'garde',
      monde: 'jardin',
      terrain: null,
      surprise: 'aucune',
      ambiance: 'jour',
      rochers: [],
      equipe: Object.keys(GARDES) as Defenseur[],
      arrivees: [LOIN],
      vagues: [],
      imprevus: [],
      ...plus,
    },
    1000,
  );
}
/** Un ennemi déjà dans le jardin. */
function ennemi(p: Partie, rang: number, x: number, qui: Intrus['qui'] = 'carotte'): Intrus {
  return arriver(p, { qui, rang }, x);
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

describe('les gardes de chaque monde', () => {
  it('chaque monde a les siens, dès leur niveau, en plus des six', () => {
    const [m6, m7, m9] = [5, 7, 9].map((n) => creerNiveau(n).equipe);
    expect(m6).toHaveLength(6);
    expect(m7!.slice(6)).toEqual(['patissier']);
    expect(m9!.slice(6)).toEqual(['patissier', 'infirmiere']);
    for (const n of [13, 23, 31, 43, 51, 63]) {
      const { equipe, monde } = creerNiveau(n);
      expect(equipe.slice(6)).toEqual(RENFORTS[monde]);
    }
    expect(new Set(Object.values(RENFORTS).flat()).size).toBe(Object.keys(RENFORTS_DES).length);
  }, 30_000);
  it('dans le petit train, ils voyagent avec les autres', () => {
    const p = jouerSeul(creerNiveau(44), CURIEUX);
    expect(p.fin).toBe('gagne');
    expect(p.gardes.map((g) => g.qui)).toContain('mineur');
  }, 30_000);
  it.each([9, 20, 27, 39, 50, 60])(
    'le niveau %i se gagne aussi avec eux',
    (n) => {
      expect(jouerSeul(creerNiveau(n), CURIEUX).fin).toBe('gagne');
    },
    60_000,
  );

  it('la tarte éclabousse les rangs voisins', () => {
    const p = partie();
    poser(p, 'patissier', 2, 0);
    const la = [1, 2, 3].map((r) => ennemi(p, r, 5));
    const loin = ennemi(p, 0, 5);
    const pv = la[0]!.pv;
    expect(passer(p, 6, () => p.evenements.some((e) => e.quoi === 'tarte'))).toContain('tarte');
    for (const e of la) expect(e.pv).toBe(pv - GARDES.patissier.degats);
    expect(loin.pv).toBe(pv);
  });
  it('l’infirmière soigne ses voisins, jamais plus que le plein', () => {
    const p = partie();
    poser(p, 'infirmiere', 2, 1);
    poser(p, 'geant', 2, 2);
    poser(p, 'bebe', 0, 1);
    const [, geant, bebe] = p.gardes;
    geant!.pv = 10;
    bebe!.pv = 1;
    passer(p, 1.2);
    expect(geant!.pv).toBe(10 + GARDES.infirmiere.degats);
    expect(bebe!.pv).toBe(1);
    geant!.pv = GARDES.geant.pv - 1;
    passer(p, 3);
    expect(geant!.pv).toBe(GARDES.geant.pv);
  });
  it('elle arrose le maïs, qui donne plus souvent', () => {
    const grains = (avec: boolean) => {
      const p = partie();
      poser(p, 'mais', 2, 0);
      if (avec) poser(p, 'infirmiere', 2, 1);
      return passer(p, 40).filter((q) => q === 'grain').length;
    };
    expect(grains(true)).toBeGreaterThan(grains(false));
  });
  it('à côté du tambour, on tire plus vite', () => {
    const tirs = (avec: boolean) => {
      const p = partie();
      poser(p, 'bebe', 2, 0);
      if (avec) poser(p, 'tambour', 1, 0);
      ennemi(p, 2, 8.9, 'geante').tenu = 99;
      return passer(p, 15).filter((q) => q === 'crache').length;
    };
    expect(tirs(true)).toBeGreaterThan(tirs(false) * 1.2);
  });
  it('son boum fait tomber ceux des rondins, pas les autres', () => {
    const p = partie({
      terrain: { quoi: 'riviere', rangs: [1, 3], cases: [ici(0, RIVIERE.col)] },
    });
    poser(p, 'tambour', 0, 0);
    const mouille = ennemi(p, 1, RIVIERE.col + 0.5);
    const sec = ennemi(p, 3, RIVIERE.col + 2.5);
    const depart = mouille.x;
    expect(passer(p, 2.5)).toContain('tambour');
    expect(mouille.x).toBeGreaterThan(depart + 0.3);
    expect(sec.x).toBeLessThan(RIVIERE.col + 2.5);
  });
  it('le ninja laisse passer, puis renvoie', () => {
    const p = partie();
    poser(p, 'ninja', 2, 4);
    const e = ennemi(p, 2, 5.5, 'traineau');
    const pv = e.pv;
    let pousse = false;
    const vus = passer(p, 30, () => {
      pousse ||= e.pousse;
      return p.evenements.some((x) => x.quoi === 'ninja');
    });
    expect(vus).toContain('ninja');
    expect(pousse).toBe(false);
    expect(e.x).toBeLessThan(4.5);
    expect(e.pv).toBe(pv - GARDES.ninja.degats);
    const x = e.x;
    passer(p, 0.6);
    expect(e.x).toBeGreaterThan(x);
  });
  it('les jumeaux tirent aussi dans le dos, et éclairent leur rang la nuit', () => {
    const p = partie({ terrain: { quoi: 'nuit', rangs: [], cases: [] } });
    const [la, ailleurs] = [ennemi(p, 2, 8), ennemi(p, 1, 8)];
    expect(visible(p, la)).toBe(false);
    poser(p, 'jumeaux', 2, 4);
    expect(visible(p, la)).toBe(true);
    expect(visible(p, ailleurs)).toBe(false);
    const passe = ennemi(p, 2, 2.5);
    const [a, b] = [la.pv, passe.pv];
    passer(p, 3);
    expect(la.pv).toBeLessThan(a);
    expect(passe.pv).toBeLessThan(b);
  });
  it('Poupi gèle le premier ; sur la glace, le glaçon renverse les suivants', () => {
    const p = partie({ terrain: { quoi: 'glace', rangs: [2], cases: [] } });
    poser(p, 'poupi', 2, 2);
    const premier = ennemi(p, 2, 5);
    const suivant = ennemi(p, 2, 6.2);
    const pv = suivant.pv;
    passer(p, 3, () => suivant.vole > 0);
    expect(premier.gele).toBeGreaterThan(0);
    expect(premier.x).toBeGreaterThan(5);
    expect(suivant.vole).toBeGreaterThan(0);
    expect(suivant.pv).toBeLessThan(pv);
    expect(passer(p, 5)).toContain('fond');
  });
  it('sur l’herbe, le glaçon reste où il est', () => {
    const p = partie();
    poser(p, 'poupi', 2, 0);
    const e = ennemi(p, 2, 5);
    passer(p, 4, () => e.gele > 0);
    const x = e.x;
    passer(p, 2);
    expect(e.x).toBe(x);
  });
  it('le mineur attend sous terre et jaillit sous les pieds', () => {
    const p = partie({ monde: 'volcan' });
    poser(p, 'mineur', 2, 4);
    const e = ennemi(p, 2, 6, 'traineau');
    const pv = e.pv;
    expect(passer(p, 20, () => e.vole > 0)).toContain('jaillit');
    expect(e.pv).toBe(pv - GARDES.mineur.degats);
    expect(p.grains.length).toBeGreaterThan(0);
    expect(p.gardes[0]!.pv).toBe(GARDES.mineur.pv);
  });
  it('Piquou pique qui pousse, et lui seul bouche un geyser', () => {
    const geyser = { rang: 2, col: 4 };
    const p = partie({
      monde: 'volcan',
      terrain: { quoi: 'geysers', rangs: [], cases: [ici(geyser.rang, geyser.col)] },
    });
    expect(libre(p, 2, 4)).toBe(false);
    expect(libre(p, 2, 4, 'geant')).toBe(false);
    expect(poser(p, 'bebe', 2, 4)).toBe(false);
    expect(poser(p, 'piquou', 2, 4)).toBe(true);
    const e = ennemi(p, 2, 6);
    const pv = e.pv;
    passer(p, 30, () => e.pv < pv);
    expect(e.pousse).toBe(true);
    expect(e.pv).toBeLessThan(pv);
  });
  it('l’astronaute renvoie un ennemi à la haie, intouchable dans sa bulle', () => {
    const p = partie({ monde: 'espace' });
    poser(p, 'astronaute', 2, 0);
    poser(p, 'bebe', 2, 1);
    const e = ennemi(p, 2, 4);
    passer(p, 3, () => e.bulle > 0);
    const pv = e.pv;
    expect(e.bulle).toBe(1);
    expect(passer(p, 6, () => e.bulle === 0)).toContain('plop');
    expect(e.pv).toBe(pv);
    expect(e.x).toBeGreaterThan(COLONNES - 0.3);
  });
  it('il ne gaspille pas sa bulle sur qui vient d’arriver', () => {
    const p = partie({ monde: 'espace' });
    poser(p, 'astronaute', 2, 4);
    const e = ennemi(p, 2, 8.9);
    passer(p, 30, () => e.bulle > 0);
    expect(e.bulle).toBe(1);
    expect(e.x).toBeCloseTo(COLONNES - BULLE.avance, 1);
  });
  it('dans sa bulle, même Popcorn en plein vol le manque', () => {
    const p = partie();
    const e = ennemi(p, 2, 4, 'traineau');
    const pv = e.pv;
    poser(p, 'popcorn', 2, 2);
    passer(p, 5, () => p.gardes[0]!.vol > 0);
    e.bulle = 1;
    passer(p, 1.5);
    expect(e.pv).toBe(pv);
  });
  it('autour de la pastèque, ils gardent aussi la gauche', () => {
    const p = partie({ genre: 'pasteque' });
    const deGauche = (x: number, rang = 2) => {
      const e = ennemi(p, rang, x, 'traineau');
      return Object.assign(e, { sens: 1 });
    };
    poser(p, 'astronaute', 2, 3);
    const e = deGauche(2.2);
    expect(passer(p, 6, () => p.evenements.some((v) => v.quoi === 'plop'))).toContain('plop');
    expect(e.x).toBeLessThan(0.3);
    poser(p, 'ninja', 1, 1);
    const passe = deGauche(2, 1);
    passer(p, 2, () => passe.vole > 0);
    const x = passe.x;
    passer(p, 0.4);
    expect(passe.x).toBeLessThan(x);
  });
  it('le Méga-Aspi gèle un instant, et un glaçon ne le cogne qu’une fois', () => {
    const p = partie({ terrain: { quoi: 'glace', rangs: [1], cases: [] } });
    const boss = ennemi(p, 2, 6.5, 'boss');
    const pv = boss.pv;
    const glacon = ennemi(p, 1, 5.5);
    Object.assign(glacon, { gele: 4, glisse: 1.3 });
    passer(p, 2);
    expect(boss.pv).toBe(pv - GEL.choc);
    p.intrus.splice(p.intrus.indexOf(glacon), 1);
    poser(p, 'poupi', 2, 1);
    passer(p, 3, () => boss.gele > 0);
    expect(boss.gele).toBeCloseTo(GEL.boss, 1);
  });
  it('un geyser bouché par Piquou lance ses piquants dans tout le rang', () => {
    const terrain = { quoi: 'geysers', rangs: [], cases: [ici(2, 4)] } as const;
    const p = partie({ monde: 'volcan', terrain });
    poser(p, 'piquou', 2, 4);
    const [pres, ailleurs] = [ennemi(p, 2, 7.5, 'traineau'), ennemi(p, 3, 7.5, 'traineau')];
    pres.tenu = ailleurs.tenu = 60;
    const pv = pres.pv;
    expect(passer(p, 40, () => p.evenements.some((v) => v.quoi === 'geyser'))).toContain('geyser');
    expect(pres.pv).toBe(pv - PIQUANTS.degats);
    expect(ailleurs.pv).toBe(pv);
  });
  it('le boss, lui, ne rentre pas dans une bulle et ne s’envole pas', () => {
    const p = partie();
    poser(p, 'astronaute', 2, 0);
    poser(p, 'mineur', 2, 5);
    const boss = ennemi(p, 2, 6, 'boss');
    passer(p, 5);
    expect(boss.bulle).toBe(0);
    expect(boss.vole).toBe(0);
  });
});
