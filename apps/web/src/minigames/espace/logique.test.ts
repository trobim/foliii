import { describe, expect, it } from 'vitest';
import { CONSTELLATION, CONSTELLATIONS, PLANETES, VOL } from '@foliii/content';
import {
  avancerConstellation,
  avancerPlanetes,
  avancerVol,
  boucle,
  constellationPerdue,
  demarrerConstellation,
  demarrerPlanetes,
  demarrerVol,
  guider,
  lancer,
  loinDuTrait,
  partReussie,
  partVisee,
  relier,
  suivantes,
  tirBon,
  tirDepuis,
  tirerChemin,
  tirerCiel,
  trajetPlanetes,
  viser,
  type EtatConstellation,
  type EtatPlanetes,
  type EtatVol,
  type Tir,
} from './logique';

const graines = (n: number) => Array.from({ length: n }, (_, k) => 1000 + k * 7717);
const NIVEAUX = [0, 1, 2, 3, 4, 6, 9];

describe('de planète en planète', () => {
  it('chaque ciel se gagne, et la plupart demandent de passer autour', () => {
    let [n, droit] = [0, 0];
    for (const niveau of NIVEAUX)
      for (const g of graines(12)) {
        const ciel = tirerCiel(g, niveau);
        expect(partReussie(ciel), `${g} ${niveau}`).toBeGreaterThan(0.02);
        expect(ciel.planetes.length).toBeGreaterThan(0);
        if (niveau < PLANETES.toutDroitDes) continue;
        n++;
        const angle = Math.atan2(ciel.lune.x, ciel.lune.y);
        if (trajetPlanetes(ciel, { angle, force: 1 }).fin === 'arrivee') droit++;
      }
    expect(droit / n).toBeLessThan(0.1);
  });

  it('tirer en bas à gauche lance en haut à droite, sans dépasser les limites', () => {
    const t = tirDepuis(-1, -1);
    expect(t.angle).toBeCloseTo(Math.PI / 4);
    expect(tirDepuis(0, -99)).toEqual({ angle: -0, force: 1 });
    expect(Math.abs(tirDepuis(5, 1).angle)).toBe(PLANETES.angleMax);
    const e = demarrerPlanetes(3, 0);
    expect(lancer(e)).toBe(e);
  });

  /** Un tir qui arrive, comme un enfant qui essaie jusqu'à trouver. */
  function bonTir(e: EtatPlanetes): Tir {
    for (let force = 0.1; force <= 1; force += 0.15)
      for (let a = -1; a <= 1.001; a += 0.08) {
        const tir = { angle: a * PLANETES.angleMax, force };
        if (trajetPlanetes(e, tir).fin === 'arrivee') return tir;
      }
    throw new Error('aucun tir');
  }

  it('le vol fait ce que montrait le trajet ; toutes les lunes, puis c’est fini', () => {
    for (const niveau of NIVEAUX) {
      let e = demarrerPlanetes(77 + niveau, niveau);
      let garde = 0;
      while (!e.fin && garde++ < 40) {
        e = lancer(viser(e, bonTir(e)));
        expect(e.vol).not.toBeNull();
        const avant = e.arrivees;
        // Images irrégulières : le résultat ne change pas.
        while (e.vol) e = avancerPlanetes(e, garde % 2 ? 1 / 30 : 1 / 60);
        expect(e.dernier).toBe('arrivee');
        expect(e.arrivees).toBe(avant + 1);
        while (e.pause > 0) e = avancerPlanetes(e, 0.05);
      }
      expect(e.fin).toBe(true);
    }
  });

  it('un tir se règle et s’annonce bon seulement quand Popcorn est prêt', () => {
    let e = demarrerPlanetes(77, 2);
    expect(tirBon(e)).toBe(false);
    e = viser(e, bonTir(e));
    expect(tirBon(e)).toBe(true);
    e = lancer(e);
    expect(tirBon(e)).toBe(false);
    expect(viser(e, { angle: 0, force: 1 })).toBe(e);
    // L'élastique détendu (geste coupé) : lâcher ne lance rien.
    const d = viser(viser(demarrerPlanetes(77, 2), { angle: 0.3, force: 1 }), {
      angle: 0,
      force: 0,
    });
    expect(lancer(d)).toBe(d);
  });

  it('un raté ne coûte que du temps, et aide à viser', () => {
    let e = demarrerPlanetes(5, 6);
    const ciel = e.planetes;
    const avant = partVisee(e);
    e = lancer(viser(e, { angle: PLANETES.angleMax, force: 1 }));
    while (e.vol) e = avancerPlanetes(e, 0.03);
    expect(e.dernier).not.toBe('arrivee');
    while (e.pause > 0) e = avancerPlanetes(e, 0.05);
    expect(e.planetes).toBe(ciel);
    expect(partVisee(e)).toBeGreaterThan(avant);
  });
});

describe('la constellation', () => {
  const jusquAuJeu = (e: EtatConstellation) => {
    let n = e;
    while (n.phase !== 'joue') n = avancerConstellation(n, 0.05);
    return n;
  };

  it('les dessins ont leurs étoiles bien séparées, et chaque niveau a du choix', () => {
    for (const c of CONSTELLATIONS)
      c.points.forEach(([x, y], i) =>
        c.points.slice(i + 1).forEach(([a, b]) => {
          expect(Math.hypot(x - a, y - b), c.nom).toBeGreaterThanOrEqual(CONSTELLATION.ecart);
        }),
      );
    for (const c of CONSTELLATIONS) {
      const p = c.points.map(([x, y]) => ({ x, y }));
      const tour = c.ferme ? [...p, p[0]!] : p;
      tour.slice(1).forEach((b, k) => {
        const a = tour[k]!;
        for (const q of p)
          if (q !== a && q !== b)
            expect(loinDuTrait(q, a, b), c.nom).toBeGreaterThanOrEqual(CONSTELLATION.ecartTrait);
      });
    }
    for (const [min, max] of CONSTELLATION.etoiles)
      expect(
        CONSTELLATIONS.filter((c) => c.points.length >= min && c.points.length <= max).length,
      ).toBeGreaterThanOrEqual(3);
  });

  it('un robot qui se souvient gagne, dans les deux sens et depuis n’importe où', () => {
    for (const niveau of NIVEAUX)
      for (const g of graines(8)) {
        let e = jusquAuJeu(demarrerConstellation(g, niveau));
        const nom = e.nom;
        const n = e.ordre.length;
        const trait = e.ferme
          ? Array.from({ length: n + 1 }, (_, k) => e.ordre[(2 - k + 2 * n) % n]!)
          : [...e.ordre].reverse();
        for (const k of trait) e = relier(e, k);
        expect(e.dernier).toBe('reussi');
        expect(e.reussites).toBe(1);
        expect(e.trait).toHaveLength(boucle(e).length);
        e = jusquAuJeu(e);
        expect(e.nom).not.toBe(nom);
        expect(e.trait).toEqual([]);
      }
  });

  it('une mauvaise étoile : le dessin se remontre ; à la troisième, perdu', () => {
    let e = jusquAuJeu(demarrerConstellation(42, 6));
    for (let k = 1; k <= CONSTELLATION.erreurs; k++) {
      const faux = e.etoiles.findIndex((_, i) => !suivantes(e).includes(i));
      e = relier(e, faux);
      expect(e.erreurs).toBe(k);
      expect(constellationPerdue(e)).toBe(k === CONSTELLATION.erreurs);
      e = jusquAuJeu(e);
      expect(e.rappel).toBe(true);
    }
  });

  it('toucher pendant la démonstration ou repasser sur la même étoile ne fait rien', () => {
    const debut = demarrerConstellation(1, 0);
    expect(relier(debut, debut.ordre[0]!)).toBe(debut);
    const e = relier(jusquAuJeu(debut), debut.ordre[0]!);
    expect(relier(e, debut.ordre[0]!)).toBe(e);
  });
});

describe('Popcorn s’envole', () => {
  /** Vise l'anneau suivant (`adresse` : part du chemin faite vers lui). */
  function jouer(graine: number, viserAnneau: (k: number) => boolean): EtatVol {
    let e = demarrerVol(graine);
    for (let t = 0; t < 90 && !e.fin; t += 1 / 30) {
      const k = e.anneaux.findIndex((a) => a.passe === null);
      const a = e.anneaux[k];
      if (a && viserAnneau(k)) e = guider(e, a.x, a.y);
      e = avancerVol(e, 1 / 30);
    }
    return e;
  }

  it('suivre tous les anneaux gagne toujours, un caillou touché au plus', () => {
    for (const g of graines(40)) {
      const e = jouer(g, () => true);
      expect(e.fin, `${g}`).toBe('gagne');
      expect(e.cailloux.filter((c) => c.touche).length).toBeLessThanOrEqual(1);
    }
  });

  it('en rater un sur quatre laisse encore gagner, ne rien faire perd', () => {
    const gagnes = graines(40).filter((g) => jouer(g, (k) => k % 4 !== 3).fin === 'gagne');
    expect(gagnes.length).toBeGreaterThan(36);
    for (const g of graines(10)) expect(jouer(g, () => false).fin).toBe('perdu');
  });

  it('les anneaux restent dans le cadre, les cailloux loin d’eux', () => {
    for (const g of graines(40)) {
      const { anneaux, cailloux } = tirerChemin(g);
      expect(anneaux).toHaveLength(VOL.anneaux);
      for (const a of anneaux) {
        expect(Math.abs(a.x)).toBeLessThanOrEqual(VOL.cadre[0]);
        expect(Math.abs(a.y)).toBeLessThanOrEqual(VOL.cadre[1]);
      }
      for (const c of cailloux)
        expect(Math.min(...anneaux.map((a) => Math.abs(a.z - c.z)))).toBeGreaterThan(2);
    }
  });
});
