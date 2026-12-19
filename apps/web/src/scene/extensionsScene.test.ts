import { RECUL_PORTAIL } from './nuagesPlan';
import { describe, expect, it } from 'vitest';
import { COTES_FERME, EXTENSIONS, type CoteFerme } from '@foliii/content';
import { creerFerme, portillonDe, rectangleFerme, type Ferme } from '@foliii/game-core';
import { ambianceDe } from './ambiancePlan';
import {
  SANS_BANDES,
  bandesDesCotes,
  extensionsDesBandes,
  fermeDeForme,
  formeDe,
  rectDeCases,
  type BandesScene,
} from './formeScene';
import { marcheDe, trajetDepart } from './marchePlan';
import { departs, glisserVersBandes, ileDeTaille, planDe } from './plan';
import { caseSousPoint, cheminEnScene, panneauSur, placementDepart } from './placementScene';
import {
  cordeEntre,
  dansRect,
  englobant,
  panneauTerrain,
  piquetsTerrain,
  PIQUET,
  rectTerrain,
  tuilesTerrain,
} from './terrainsPlan';
import { genreSurIle } from './tuiles';

const TAILLES = [8, 10, 12, 14] as const;
const L = EXTENSIONS.largeur;
const un = (cote: CoteFerme): BandesScene => bandesDesCotes([cote]);

describe('forme de la ferme (bandes achetées)', () => {
  it('sans bande : le carré de la ferme de la cabane, portillon de game-core', () => {
    for (const t of TAILLES) {
      const f = formeDe(t);
      expect(f.rect).toEqual({ xMin: -t / 2, xMax: t / 2, zMin: -t / 2, zMax: t / 2 });
      expect(f.bandesAchetees).toEqual([]);
      expect(f.portillon.j).toBe(f.cases.jMax);
    }
  });

  it.each(COTES_FERME)('une bande %s : le rectangle grandit de ce côté seulement', (cote) => {
    for (const t of TAILLES) {
      const f = formeDe(t, un(cote));
      const b = formeDe(t).rect;
      const r = f.rect;
      expect(r.xMin).toBe(b.xMin - (cote === 'gauche' ? L : 0));
      expect(r.xMax).toBe(b.xMax + (cote === 'droite' ? L : 0));
      expect(r.zMin).toBe(b.zMin - (cote === 'arriere' ? L : 0));
      expect(r.zMax).toBe(b.zMax + (cote === 'avant' ? L : 0));
      expect(f.bandesAchetees).toHaveLength(1);
      expect(f.bandesAchetees[0]!.cote).toBe(cote);
      // Le portillon reste sur le bord avant (il recule si la bande est devant).
      expect(f.portillon.j).toBe(f.cases.jMax);
    }
  });

  it('suit exactement game-core (rectangleFerme, portillonDe) pour une vraie ferme', () => {
    const vraie: Ferme = {
      ...creerFerme(0),
      achats: ['cabane', 'enclos'],
      extensions: { enclos: { cote: 'avant' } },
    };
    const f = formeDe(10, un('avant'));
    expect(f.cases).toEqual(rectangleFerme(vraie));
    expect(f.portillon).toEqual(portillonDe(vraie));
    expect(rectDeCases(f.cases)).toEqual(f.rect);
  });

  it('une bande par extension existante : une bande de trop est oubliée', () => {
    // Trois extensions existent (jardin, potager, verger) : la 4e bande est de trop.
    const e = extensionsDesBandes(bandesDesCotes(['gauche', 'arriere', 'droite', 'avant']));
    expect(e.achats).toEqual(['enclos', 'potager', 'verger']);
    expect(e.extensions).toEqual({
      enclos: { cote: 'gauche' },
      potager: { cote: 'arriere' },
      verger: { cote: 'droite' },
    });
    expect(fermeDeForme(8, SANS_BANDES).extensions).toEqual({});
  });
});

describe('plan d’une ferme agrandie', () => {
  it('sans bande, rien ne change (même île, même clôture que la ferme carrée)', () => {
    for (const t of TAILLES) {
      const p = planDe(t);
      expect(p).toBe(planDe(t, SANS_BANDES));
      expect(p.ile).toEqual(ileDeTaille(t));
      expect(p.cloture.porte).toBe(4 + (t - 8) / 2);
    }
  });

  it.each(COTES_FERME)(
    'bande %s : une seule clôture autour du rectangle, île et enclos suivent',
    (cote) => {
      for (const t of TAILLES) {
        const p = planDe(t, un(cote));
        const { rect, cloture, ile, enclos } = p;
        expect(cloture.xMin).toBeCloseTo(rect.xMin + 0.15);
        expect(cloture.xMax).toBeCloseTo(rect.xMax - 0.15);
        expect(cloture.zMin).toBeCloseTo(rect.zMin + 0.15);
        expect(cloture.zMax).toBeCloseTo(rect.zMax - 0.15);
        expect(cloture.colonnes).toBe(rect.xMax - rect.xMin);
        expect(cloture.rangees).toBe(rect.zMax - rect.zMin);
        // L'île carrée : la ferme (et le prochain terrain) dans la route, qui fait le tour.
        expect(ile.largeur).toBe(ile.profondeur);
        expect(ile.interieur.xMin).toBeLessThanOrEqual(rect.xMin);
        expect(ile.interieur.xMax).toBeGreaterThanOrEqual(rect.xMax);
        expect(ile.interieur.zMin).toBeLessThanOrEqual(rect.zMin);
        expect(ile.interieur.zMax).toBeGreaterThanOrEqual(rect.zMax);
        expect(ile.route.xMin).toBe(ile.interieur.xMin - 2);
        expect(ile.route.zMax).toBe(ile.interieur.zMax + 2);
        // Les cochons d'Inde se promènent dans tout le rectangle (bande comprise), dans la clôture.
        const base = planDe(t).enclos;
        expect(enclos.xMin).toBe(base.xMin - (cote === 'gauche' ? L : 0));
        expect(enclos.xMax).toBe(base.xMax + (cote === 'droite' ? L : 0));
        expect(enclos.zMin).toBe(base.zMin - (cote === 'arriere' ? L : 0));
        expect(enclos.zMax).toBe(base.zMax + (cote === 'avant' ? L : 0));
        expect(enclos.xMin).toBeGreaterThan(cloture.xMin);
        expect(enclos.xMax).toBeLessThan(cloture.xMax);
        expect(enclos.zMax).toBeLessThan(cloture.zMax);
        for (const [x, z] of departs(12, enclos)) expect(dansRect(enclos, x, z)).toBe(true);
        // Les fleurs restent dans la clôture.
        for (const [x, z] of p.fleurs) {
          expect(x).toBeGreaterThan(cloture.xMin);
          expect(x).toBeLessThan(cloture.xMax);
          expect(z).toBeGreaterThan(cloture.zMin);
          expect(z).toBeLessThan(cloture.zMax);
        }
      }
    },
  );

  it('la lisière suit le bord qui recule ; le milieu ne bouge pas', () => {
    expect(glisserVersBandes(-3.5, 0, 8, un('gauche'))).toEqual([-3.5 - L, 0]);
    expect(glisserVersBandes(3.5, 3.5, 8, bandesDesCotes(['droite', 'avant']))).toEqual([
      3.5 + L,
      3.5 + L,
    ]);
    expect(glisserVersBandes(0.5, -0.5, 8, bandesDesCotes(['gauche', 'arriere']))).toEqual([
      0.5, -0.5,
    ]);
    expect(glisserVersBandes(-3.5, 0, 8, un('droite'))).toEqual([-3.5, 0]);
  });

  it.each(COTES_FERME)(
    'bande %s : les détails d’ambiance restent dans la clôture, hors de l’enclos',
    (cote) => {
      for (const t of TAILLES) {
        const p = planDe(t, un(cote));
        const a = ambianceDe(t, un(cote));
        for (const d of [...a.buissons, ...a.herbesHautes, ...a.cailloux, ...a.champignons]) {
          expect(d.x).toBeGreaterThan(p.cloture.xMin);
          expect(d.x).toBeLessThan(p.cloture.xMax);
          expect(d.z).toBeGreaterThan(p.cloture.zMin);
          expect(d.z).toBeLessThan(p.cloture.zMax);
          expect(dansRect(p.enclos, d.x, d.z)).toBe(false);
        }
        expect(a.herbesHautes.length).toBeGreaterThan(10);
      }
    },
  );
});

describe('route du village d’une ferme agrandie', () => {
  it.each(COTES_FERME)(
    'bande %s : la route longe le bord extérieur, un seul portail à gauche',
    (cote) => {
      for (const t of TAILLES) {
        const m = marcheDe(t, un(cote));
        const { rect, ile, cloture } = m.ferme;
        const { interieur, route } = ile;
        expect(m.cheminVillage.devant.zMin).toBe(interieur.zMax);
        expect(m.cheminVillage.cote.xMin).toBe(interieur.xMax);
        expect(interieur.zMax).toBeGreaterThanOrEqual(rect.zMax);
        expect(m.allee).toBe(interieur.zMax + 1);
        expect(m.alleeCote).toBe(interieur.xMax + 1);
        expect(m.porteArrivee).toMatchObject({ x: ile.xMin - RECUL_PORTAIL, z: m.allee });
        expect(m.porteDepart).toBe(m.porteArrivee);
        expect(route.xMin).toBeGreaterThanOrEqual(ile.xMin);
        // Le portillon : l'ouverture de la clôture de devant, sur la case du portillon.
        expect(m.portillon.z).toBe(cloture.zMax);
        const i = m.ferme.forme.portillon.i;
        expect(m.portillon.x0).toBeGreaterThanOrEqual(i - 4 - 0.2);
        expect(m.portillon.x1).toBeLessThanOrEqual(i - 3 + 0.2);
        // Les villageois attendent sur la route, devant la clôture.
        for (const [x, z] of m.placesVillageois) {
          expect(z).toBeGreaterThan(cloture.zMax);
          expect(z).toBeLessThan(ile.zMax);
          expect(x).toBeGreaterThan(ile.xMin);
        }
        // Le départ repart le long de l'allée vers le portail d'arrivée.
        const trajet = trajetDepart(m.placesVillageois[0]!, m);
        expect(trajet[2]![1]).toBe(m.allee);
        expect(trajet[2]![0]).toBeGreaterThan(m.porteArrivee.x);
      }
    },
  );

  it('devant : la route recule d’une bande entière', () => {
    expect(marcheDe(8, un('avant')).allee - marcheDe(8).allee).toBe(L);
    expect(marcheDe(8, un('gauche')).allee).toBe(marcheDe(8).allee);
    expect(marcheDe(8, un('droite')).alleeCote - marcheDe(8).alleeCote).toBe(L);
  });
});

describe('sol, chemin et placement d’une ferme agrandie', () => {
  it('sans bande : chemin de la cabane dans la ferme, route tout autour (île carrée)', () => {
    for (const t of TAILLES) {
      const p = planDe(t);
      const chemin = cheminEnScene(placementDepart(undefined, t), null, t);
      const cles = new Set(chemin.map((c) => `${c.i},${c.j}`));
      const { ile } = p;
      for (let a = 0; a < ile.largeur; a++) {
        for (let b = 0; b < ile.profondeur; b++) {
          const x = ile.xMin + a + 0.5;
          const z = ile.zMin + b + 0.5;
          const genre = genreSurIle(ile, cles, x, z);
          const dansFerme =
            x > p.rect.xMin && x < p.rect.xMax && z > p.rect.zMin && z < p.rect.zMax;
          const dansRoute =
            x > ile.route.xMin && x < ile.route.xMax && z > ile.route.zMin && z < ile.route.zMax;
          const dansDedans =
            x > ile.interieur.xMin &&
            x < ile.interieur.xMax &&
            z > ile.interieur.zMin &&
            z < ile.interieur.zMax;
          if (dansFerme) {
            const cle = `${Math.floor(x + 4)},${Math.floor(z + 4)}`;
            expect(genre).toBe(cles.has(cle) ? 'chemin' : 'herbe');
          } else if (dansRoute && !dansDedans) expect(genre).toBe('chemin');
        }
      }
    }
  });

  it('bande devant : le chemin de la cabane va jusqu’au portillon reculé', () => {
    for (const t of TAILLES) {
      const b = un('avant');
      const chemin = cheminEnScene(placementDepart(undefined, t, b), null, t, b);
      expect(chemin.at(-1)).toEqual(formeDe(t, b).portillon);
    }
  });

  it('la case sous le doigt : les cases de la bande comptent dans le rectangle', () => {
    const cases = formeDe(8, un('gauche')).cases;
    expect(caseSousPoint(-6.5, 0.5, 8)).toBeNull();
    expect(caseSousPoint(-6.5, 0.5, 8, cases)).toEqual({ i: -3, j: 4 });
    expect(caseSousPoint(-8.5, 0.5, 8, cases)).toBeNull();
  });

  it('le panneau d’un emplacement reste dans la clôture agrandie', () => {
    const b = un('gauche');
    const c = planDe(8, b).cloture;
    const [px] = panneauSur(-7.5, 0.5, 8, b);
    expect(px - 0.25).toBeGreaterThan(c.xMin);
  });
});

describe('terrains à acheter', () => {
  it.each(COTES_FERME)(
    'terrain %s : entre la clôture et la route, de la largeur d’une bande',
    (cote) => {
      for (const t of TAILLES) {
        const p = planDe(t);
        const ile = p.ile;
        const r = rectTerrain(cote, ile);
        const large = cote === 'gauche' || cote === 'droite' ? r.xMax - r.xMin : r.zMax - r.zMin;
        expect(large).toBe(L);
        // Collé à la ferme, dehors, et dans la route (sur l'île).
        const touche =
          r.xMax === p.rect.xMin ||
          r.xMin === p.rect.xMax ||
          r.zMax === p.rect.zMin ||
          r.zMin === p.rect.zMax;
        expect(touche).toBe(true);
        expect(dansRect(r, 0, 0)).toBe(false);
        // Le terrain réservé (le prochain à vendre) est dans la route.
        if (ile.reserve?.cote === cote) expect(r).toEqual(ile.reserve.rect);
        for (const [x, z] of ile.reserve?.cote === cote
          ? ([
              [r.xMin, r.zMin],
              [r.xMax, r.zMax],
            ] as const)
          : []) {
          expect(x).toBeGreaterThanOrEqual(ile.interieur.xMin);
          expect(x).toBeLessThanOrEqual(ile.interieur.xMax);
          expect(z).toBeGreaterThanOrEqual(ile.interieur.zMin);
          expect(z).toBeLessThanOrEqual(ile.interieur.zMax);
        }
        // Acheté, la clôture l'englobe.
        const apres = planDe(t, un(cote)).rect;
        expect(englobant([p.rect, r])).toEqual({ ...apres });
        expect(tuilesTerrain(r)).toHaveLength((r.xMax - r.xMin) * (r.zMax - r.zMin));
      }
    },
  );

  it.each(COTES_FERME)(
    'terrain %s : piquets sur les trois bords extérieurs, jamais en double',
    (cote) => {
      const p0 = planDe(8);
      const r = rectTerrain(cote, p0.ile);
      const p = piquetsTerrain(cote, r);
      expect(p.length).toBeGreaterThan(14);
      const cles = new Set(p.map(([x, z]) => `${x.toFixed(3)},${z.toFixed(3)}`));
      expect(cles.size).toBe(p.length);
      for (const [x, z] of p) {
        expect(dansRect(r, x, z)).toBe(true);
        // Jamais dans la ferme.
        const f = p0.rect;
        expect(
          dansRect(
            { xMin: f.xMin + 0.01, xMax: f.xMax - 0.01, zMin: f.zMin + 0.01, zMax: f.zMax - 0.01 },
            x,
            z,
          ),
        ).toBe(false);
      }
      // Deux piquets voisins sont à moins d'une case et demie : la corde reste courte.
      for (let k = 1; k < p.length; k++) {
        const d = Math.hypot(p[k]![0] - p[k - 1]![0], p[k]![1] - p[k - 1]![1]);
        expect(d).toBeLessThan(1.5);
        expect(d).toBeGreaterThan(0.2);
      }
    },
  );

  it('la corde pend au milieu et s’accroche aux piquets', () => {
    const c = cordeEntre([0, 0], [1, 0]);
    expect(c[0]![1]).toBeCloseTo(PIQUET.accroche);
    expect(c.at(-1)![1]).toBeCloseTo(PIQUET.accroche);
    const milieu = c[Math.floor(c.length / 2)]!;
    expect(milieu[1]).toBeCloseTo(PIQUET.accroche - PIQUET.creux);
    expect(PIQUET.accroche).toBeLessThan(PIQUET.hauteur);
  });

  it.each(COTES_FERME)('terrain %s : le panneau est planté dedans', (cote) => {
    for (const t of TAILLES) {
      const p = planDe(t);
      const r = rectTerrain(cote, p.ile);
      const [x, z] = panneauTerrain(cote, r, { x: 0, z: 0 });
      expect(
        dansRect(
          { xMin: r.xMin + 0.8, xMax: r.xMax - 0.8, zMin: r.zMin + 0.8, zMax: r.zMax - 0.8 },
          x,
          z,
        ),
      ).toBe(true);
    }
  });
});
