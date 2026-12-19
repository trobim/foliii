import { describe, expect, it } from 'vitest';
import { cachettesCacheCache, creerFerme, objetsPresents, tailleGrille } from '@foliii/game-core';
import {
  BOTTE,
  MARGE_SORTIE,
  auBord,
  choisirEntree,
  limitesParDefaut,
  pointDeSortie,
  pointsCadrage,
  pointsCadrageDemo,
  PART_ENCLOS_DEMO,
  reserveHaut,
  RESERVE_HAUT_FIN,
  RESERVE_HAUT_JEU,
  DUREE_EMPREINTE,
  DUREE_JAILLIT,
  DUREE_SORTIE,
  FIN_COURSE,
  MARGE_ZONE,
  MAX_EMPREINTES,
  PAS_EMPREINTES,
  RANGEMENT_BOTTES,
  DUREE_POUF,
  VIE_BRIN,
  brin,
  cachettesEnScene,
  casesBottes,
  echelleBotte,
  empreintes,
  momentPouf,
  opaciteEmpreinte,
  pointA,
  poseBout,
  poseCourse,
  poseJaillit,
  poseSortie,
  retourChocolat,
  secousse,
  traceCourse,
  type CachetteEnScene,
} from './cacheCacheScene';
import { casesOccupees, caseSousPointLibre, centreCase, cleCase } from './placementScene';
import { planDe } from './plan';

const ferme = creerFerme(0);
const taille = tailleGrille(ferme);
const placement = { disposition: ferme.disposition, presents: objetsPresents(ferme) };
// Comme dans la scène (Prairie) : pendant la partie, les petites plantes ne sont pas des murs.
const occupees = casesOccupees(placement, taille, true);

function partieDe(graine: number) {
  const partie = cachettesCacheCache(ferme, graine);
  const cachettes = cachettesEnScene(partie, taille);
  const obstacles = new Set([...occupees, ...casesBottes(partie)]);
  return { partie, cachettes, obstacles };
}

const dansEmprise = (c: CachetteEnScene, x: number, z: number, marge = 1e-9) =>
  Math.abs(x - c.x) <= c.dx + marge && Math.abs(z - c.z) <= c.dz + marge;

describe('cache-cache dans la scène : cachettes', () => {
  it('place chaque cachette de la partie, dans le même ordre (index du mini-jeu)', () => {
    for (const graine of [1, 2, 3, 42]) {
      const { partie, cachettes } = partieDe(graine);
      expect(cachettes).toHaveLength(partie.cachettes.length);
      cachettes.forEach((c, i) => {
        expect(c.index).toBe(i);
        expect(c.id).toBe(partie.cachettes[i]!.id);
        // L'emprise couvre exactement ses cases.
        expect(c.dx * 2 * c.dz * 2).toBeCloseTo(partie.cachettes[i]!.cases.length);
        for (const k of partie.cachettes[i]!.cases) {
          const [x, z] = centreCase(k, taille);
          expect(dansEmprise(c, x, z)).toBe(true);
        }
      });
    }
  });

  it('pose des bottes d’une case, dodues, pas plus hautes que 0,8, sur des cases libres', () => {
    const { partie, cachettes } = partieDe(7);
    const bottes = cachettes.filter((c) => c.sorte === 'botte');
    expect(bottes.length).toBeGreaterThan(0);
    for (const b of bottes) {
      expect(b.dx).toBe(0.5);
      expect(b.dz).toBe(0.5);
      expect(b.hauteur).toBe(BOTTE.hauteur);
    }
    expect(BOTTE.hauteur).toBeLessThanOrEqual(0.8);
    expect(BOTTE.largeur).toBeLessThan(1);
    expect(BOTTE.rayon * 2).toBeLessThanOrEqual(BOTTE.hauteur);
    for (const cle of casesBottes(partie)) expect(occupees.has(cle)).toBe(false);
  });

  it('a une zone de toucher généreuse : l’emprise, une marge et un peu au-dessus', () => {
    for (const c of partieDe(3).cachettes) {
      expect(c.zone.x).toBe(c.x);
      expect(c.zone.z).toBe(c.z);
      expect(c.zone.largeur).toBeCloseTo(2 * c.dx + 2 * MARGE_ZONE);
      expect(c.zone.profondeur).toBeCloseTo(2 * c.dz + 2 * MARGE_ZONE);
      expect(c.zone.hauteur).toBeGreaterThan(c.hauteur);
    }
  });

  it('fait entrer Chocolat par une case d’accès, et l’ouverture est sur le bord', () => {
    for (const graine of [1, 5, 9]) {
      const { partie, cachettes } = partieDe(graine);
      cachettes.forEach((c, i) => {
        const acces = partie.cachettes[i]!.acces.map((k) => centreCase(k, taille));
        if (acces.length > 0) expect(acces).toContainEqual(c.entree);
        expect(dansEmprise(c, c.entree[0], c.entree[1], -1e-9)).toBe(false);
        expect(dansEmprise(c, c.ouverture[0], c.ouverture[1])).toBe(true);
        const bord = Math.max(
          Math.abs(c.ouverture[0] - c.x) - c.dx,
          Math.abs(c.ouverture[1] - c.z) - c.dz,
        );
        expect(bord).toBeCloseTo(0);
      });
    }
  });

  it('fait réapparaître le vrai Chocolat devant la bonne cachette, dans l’enclos', () => {
    const { partie, cachettes } = partieDe(4);
    expect(retourChocolat(partie, taille)).toEqual(cachettes[partie.bonne]!.sortie);
  });
});

describe('cache-cache dans la scène : la course de Chocolat', () => {
  const { partie, cachettes, obstacles } = partieDe(11);
  const autre = cachettes.findIndex((_, i) => i !== partie.bonne);
  const parcours = [autre, partie.bonne];
  // Départ près de (0,2 ; 2,6), sur une case libre : la disposition (et donc les bottes tirées)
  // change quand un objet s'ajoute à la ferme (arche de la course).
  const depart: [number, number] = (() => {
    const voulu: [number, number] = [0.2, 2.6];
    if (!obstacles.has(cleCase(caseSousPointLibre(voulu[0], voulu[1], taille)))) return voulu;
    const libres: [number, number][] = [];
    for (let i = 0; i < taille; i++) {
      for (let j = 0; j < taille; j++) {
        if (!obstacles.has(cleCase({ i, j }))) libres.push(centreCase({ i, j }, taille));
      }
    }
    const d = (p: [number, number]) => Math.hypot(p[0] - voulu[0], p[1] - voulu[1]);
    return libres.sort((x, y) => d(x) - d(y))[0]!;
  })();
  const trace = traceCourse(depart, cachettes, parcours, obstacles, taille);
  const bonne = cachettes[partie.bonne]!;

  it('part de là où elle était, passe par l’entrée de chaque cachette et finit dans la bonne', () => {
    expect(trace.points[0]).toEqual(depart);
    for (const i of parcours) {
      const [ex, ez] = cachettes[i]!.entree;
      expect(trace.points.some(([x, z]) => Math.hypot(x - ex, z - ez) < 1e-9)).toBe(true);
    }
    const [fx, fz] = trace.points[trace.points.length - 1]!;
    expect(dansEmprise(bonne, fx, fz)).toBe(true);
    expect(trace.debutFaufile).toBeLessThan(trace.longueur);
    expect(trace.cumul[trace.cumul.length - 1]).toBeCloseTo(trace.longueur);
  });

  it('contourne les objets et les bottes jusqu’à l’entrée de la bonne', () => {
    for (let s = 0; s < trace.debutFaufile; s += 0.1) {
      const p = pointA(trace, s);
      const c = caseSousPointLibre(p.x, p.z, taille);
      expect(obstacles.has(cleCase(c)), `${s} ${p.x},${p.z}`).toBe(false);
    }
  });

  it('court en douceur puis disparaît en se faufilant, avant la fin de la démo', () => {
    const debut = poseCourse(trace, 0);
    expect([debut.x, debut.z]).toEqual(depart);
    expect(debut.echelle).toBe(1);
    let avant = -1;
    for (let u = 0; u <= 1; u += 0.02) {
      const p = poseCourse(trace, u);
      expect(p.s).toBeGreaterThanOrEqual(avant - 1e-9);
      expect(p.echelle).toBeGreaterThanOrEqual(0);
      expect(p.echelle).toBeLessThanOrEqual(1);
      if (p.s <= trace.debutFaufile) expect(p.echelle).toBe(1);
      avant = p.s;
    }
    expect(poseCourse(trace, FIN_COURSE).echelle).toBe(0);
    expect(poseCourse(trace, 1).echelle).toBe(0);
    expect(FIN_COURSE).toBeLessThan(1);
  });

  it('laisse des traces de pattes régulières, jusqu’à l’entrée seulement', () => {
    const t = empreintes(trace);
    expect(t.length).toBeGreaterThan(3);
    expect(t.length).toBeLessThanOrEqual(MAX_EMPREINTES);
    t.forEach((e, k) => {
      expect(e.s).toBeLessThan(trace.debutFaufile);
      if (k > 0) expect(e.s - t[k - 1]!.s).toBeCloseTo(PAS_EMPREINTES);
    });
    expect(opaciteEmpreinte(Number.NaN)).toBe(0);
    expect(opaciteEmpreinte(0)).toBe(1);
    expect(opaciteEmpreinte(DUREE_EMPREINTE)).toBe(0);
    expect(opaciteEmpreinte(DUREE_EMPREINTE - 0.3)).toBeGreaterThan(0);
  });

  it('va tout droit sans cachette ni obstacle, et ne casse pas sur un parcours vide', () => {
    const vide = traceCourse([1, 1], cachettes, [], new Set(), taille);
    expect(vide.points).toEqual([[1, 1]]);
    expect(poseCourse(vide, 0.5)).toMatchObject({ x: 1, z: 1 });
    expect(empreintes(vide)).toEqual([]);
  });
});

describe('cache-cache dans la scène : secousses, bottes et fin', () => {
  const { partie, cachettes } = partieDe(2);
  const bonne = cachettes[partie.bonne]!;

  it('fait trembler plus fort avec une carotte, et rien sans secousse', () => {
    expect(secousse(null, 3)).toEqual({ rz: 0, rx: 0, ecrase: 1 });
    let maxL = 0;
    let maxF = 0;
    for (let t = 0; t < 1; t += 0.01) {
      maxL = Math.max(maxL, Math.abs(secousse('legere', t).rz));
      maxF = Math.max(maxF, Math.abs(secousse('forte', t).rz));
      expect(secousse('forte', t).ecrase).toBeGreaterThan(0.8);
    }
    expect(maxF).toBeGreaterThan(maxL * 1.8);
    expect(maxF).toBeLessThan(0.2);
  });

  it('fait apparaître les bottes au début (« pouf »), les garde, puis les range après la fin', () => {
    expect(echelleBotte('demo', 0, 0)).toBe(0);
    expect(echelleBotte('demo', 1, 3)).toBe(1);
    expect(echelleBotte('recherche', 0, 0)).toBe(1);
    for (const fin of ['trouvee', 'ratee'] as const) {
      expect(echelleBotte(fin, RANGEMENT_BOTTES - 0.1, 0)).toBe(1);
      expect(echelleBotte(fin, RANGEMENT_BOTTES + DUREE_POUF * 0.25, 0)).toBeGreaterThan(1);
      expect(echelleBotte(fin, RANGEMENT_BOTTES + DUREE_POUF + 1, 4)).toBe(0);
      expect(momentPouf(fin, 0)).toBeGreaterThan(RANGEMENT_BOTTES);
    }
    expect(momentPouf('recherche', 0)).toBeNull();
    // Rangées avant la fin de l'écran de fin (Chocolat a le temps de jaillir).
    expect(RANGEMENT_BOTTES).toBeGreaterThan(DUREE_JAILLIT);
  });

  it('fait jaillir Chocolat de la bonne cachette jusque devant l’entrée', () => {
    const debut = poseJaillit(bonne, 0);
    expect(dansEmprise(bonne, debut.x, debut.z)).toBe(true);
    let haut = 0;
    for (let t = 0; t <= DUREE_JAILLIT; t += 0.05) haut = Math.max(haut, poseJaillit(bonne, t).y);
    expect(haut).toBeGreaterThan(bonne.hauteur);
    const fin = poseJaillit(bonne, DUREE_JAILLIT + 1);
    expect(fin).toMatchObject({ x: bonne.sortie[0], z: bonne.sortie[1], y: 0, echelle: 1 });
    expect(fin.fini).toBe(true);
  });

  it('la fait sortir toute seule (ratée), puis rigoler devant l’entrée', () => {
    expect(poseSortie(bonne, 0)).toMatchObject({ rire: 0 });
    const fin = poseSortie(bonne, DUREE_SORTIE);
    expect(fin).toMatchObject({ x: bonne.sortie[0], z: bonne.sortie[1], echelle: 1, rire: 1 });
  });

  it('laisse dépasser un petit bout d’elle, à l’ouverture, le nez dans la cachette', () => {
    const b = poseBout(bonne);
    expect(Math.hypot(b.x - bonne.ouverture[0], b.z - bonne.ouverture[1])).toBeLessThan(0.2);
    const versCentre = Math.atan2(bonne.x - b.x, bonne.z - b.z);
    expect(Math.abs(Math.sin(b.angle - versCentre))).toBeLessThan(0.2);
  });

  it('lance des brins de paille qui retombent, sans NaN', () => {
    for (let n = 0; n < 40; n++) {
      for (const age of [0, 0.3, 0.8, VIE_BRIN - 0.01]) {
        const b = brin(n, age, 1);
        for (const v of [b.x, b.y, b.z, b.rx, b.rz]) expect(Number.isFinite(v)).toBe(true);
      }
      expect(brin(n, VIE_BRIN, 1).visible).toBe(false);
      expect(brin(n, Number.NaN, 1).visible).toBe(false);
      expect(brin(n, 0.2, 1).y).toBeGreaterThan(0);
    }
  });
});

describe('cache-cache dans la scène : Chocolat sort toujours dans l’enclos', () => {
  const cloture = planDe(taille).cloture;

  it('prend la ligne de la clôture du plan par défaut', () => {
    const l = limitesParDefaut(taille);
    expect(l).toEqual({
      xMin: cloture.xMin,
      xMax: cloture.xMax,
      zMin: cloture.zMin,
      zMax: cloture.zMax,
    });
  });

  it('garde la première case d’accès, sauf si elle longe la clôture', () => {
    const l = limitesParDefaut(8);
    // Une botte le long de la clôture de gauche : l’accès vers l’intérieur passe devant.
    expect(
      choisirEntree(
        [
          [-3.5, 0.5],
          [-2.5, -0.5],
        ],
        l,
      ),
    ).toEqual([-2.5, -0.5]);
    // Deux accès bien à l’intérieur : le premier (l’ouverture de l’objet).
    expect(
      choisirEntree(
        [
          [0.5, -0.5],
          [0.5, 0.5],
        ],
        l,
      ),
    ).toEqual([0.5, -0.5]);
    expect(choisirEntree([], l)).toBeNull();
  });

  it('ramène le point de sortie loin de la barrière', () => {
    const l = limitesParDefaut(8);
    expect(pointDeSortie([-3.5, 3.5], l)).toEqual([l.xMin + MARGE_SORTIE, l.zMax - MARGE_SORTIE]);
    expect(pointDeSortie([0.5, -1.5], l)).toEqual([0.5, -1.5]);
  });

  it('pour toutes les parties, jaillit et sort sans jamais traverser la clôture', () => {
    for (const graine of Array.from({ length: 120 }, (_, k) => k + 1)) {
      const partie = cachettesCacheCache(ferme, graine);
      const cachettes = cachettesEnScene(partie, taille, undefined, cloture);
      for (const c of cachettes) {
        // La sortie : dans l’enclos, assez loin de la barrière pour tout le corps.
        expect(auBord(c.sortie, cloture)).toBeGreaterThanOrEqual(MARGE_SORTIE - 1e-9);
        // L’entrée reste une case d’accès de la cachette (sauf la cabane, sans accès : devant).
        const acces = partie.cachettes[c.index]!.acces.map((k) => centreCase(k, taille));
        if (acces.length > 0) expect(acces).toContainEqual(c.entree);
        for (let t = 0; t <= DUREE_JAILLIT + 0.01; t += 0.05) {
          const p = poseJaillit(c, t);
          expect(auBord([p.x, p.z], cloture)).toBeGreaterThan(0);
        }
        for (let t = 0; t <= DUREE_SORTIE + 0.01; t += 0.05) {
          const p = poseSortie(c, t);
          expect(auBord([p.x, p.z], cloture)).toBeGreaterThan(0);
        }
      }
      const retour = retourChocolat(partie, taille, cloture)!;
      expect(auBord(retour, cloture)).toBeGreaterThanOrEqual(MARGE_SORTIE - 1e-9);
    }
  });

  it('cadre la clôture et le haut de chaque cachette, sous le bandeau ou la carte de fin', () => {
    const { cachettes } = partieDe(3);
    const points = pointsCadrage(cachettes, cloture);
    expect(points).toContainEqual([cloture.xMin, 0, cloture.zMax]);
    const cabane = cachettes.find((c) => c.id === 'cabane')!;
    expect(points.some(([, y]) => y === cabane.hauteur)).toBe(true);
    expect(reserveHaut('recherche')).toBe(RESERVE_HAUT_JEU);
    expect(reserveHaut('trouvee')).toBe(RESERVE_HAUT_FIN);
    expect(RESERVE_HAUT_FIN).toBeGreaterThan(RESERVE_HAUT_JEU);
  });

  it('pendant la démo : plus près, autour de la course et du départ, dans la clôture', () => {
    const { cachettes } = partieDe(3);
    const parcours = [0, 1];
    const depart: [number, number] = [cloture.xMax - 0.5, cloture.zMax - 0.5];
    const points = pointsCadrageDemo(cachettes, parcours, cloture, depart);
    const xs = points.map(([x]) => x);
    const zs = points.map(([, , z]) => z);
    const [x0, x1, z0, z1] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    // Dans la clôture, au moins PART_ENCLOS_DEMO de l'enclos dans chaque sens.
    expect(x0).toBeGreaterThanOrEqual(cloture.xMin - 1e-9);
    expect(x1).toBeLessThanOrEqual(cloture.xMax + 1e-9);
    expect(z0).toBeGreaterThanOrEqual(cloture.zMin - 1e-9);
    expect(z1).toBeLessThanOrEqual(cloture.zMax + 1e-9);
    expect(x1 - x0).toBeGreaterThanOrEqual((cloture.xMax - cloture.xMin) * PART_ENCLOS_DEMO - 1e-9);
    expect(z1 - z0).toBeGreaterThanOrEqual((cloture.zMax - cloture.zMin) * PART_ENCLOS_DEMO - 1e-9);
    // Le départ et les cachettes de la course sont dedans.
    for (const [x, z] of [depart, ...parcours.map((i) => [cachettes[i]!.x, cachettes[i]!.z])]) {
      expect(x! >= x0 && x! <= x1 && z! >= z0 && z! <= z1).toBe(true);
    }
    expect(pointsCadrageDemo(cachettes, [], cloture)).toEqual([]);
  });
});
