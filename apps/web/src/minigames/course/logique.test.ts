import { describe, expect, it } from 'vitest';
import { COURSE } from '@foliii/content';
import {
  avancerCourse,
  avancerImage,
  RATTRAPAGE_MAX,
  demarrerCourse,
  genererPiste,
  jouerCourse,
  positionActuelle,
} from './logique';

const GRAINES = Array.from({ length: 40 }, (_, k) => k * 7919 + 13);

describe('course : piste', () => {
  it('même graine, même piste ; graines différentes, pistes différentes', () => {
    expect(genererPiste(42)).toEqual(genererPiste(42));
    expect(genererPiste(42)).not.toEqual(genererPiste(43));
  });

  it('même à pleine vitesse, on a le temps de retomber et de resauter entre deux rangées', () => {
    const elan = Math.max(COURSE.elanPissenlit.vitesse, COURSE.elanTunnel.vitesse);
    const vitesseMax = (COURSE.vitesseJoueur + elan) * (1 + COURSE.acceleration);
    const ecartMin = COURSE.ecartMin * (1 - COURSE.resserrement);
    expect(ecartMin).toBeGreaterThan(vitesseMax * COURSE.saut.duree);
  });

  it('obstacles rangés le long de la piste, hors des marges ; parfois toute la piste est barrée', () => {
    let barrages = 0;
    let rangeesFoin = 0;
    for (const g of GRAINES) {
      const p = genererPiste(g);
      for (let k = 1; k < p.length; k++) expect(p[k]!.z).toBeGreaterThanOrEqual(p[k - 1]!.z);
      for (const o of p) {
        expect(o.z).toBeGreaterThanOrEqual(COURSE.margeDepart);
        expect(o.z).toBeLessThan(COURSE.longueur);
        expect(o.couloir).toBeGreaterThanOrEqual(0);
        expect(o.couloir).toBeLessThan(COURSE.couloirs);
      }
      const rangees = new Map<number, number>();
      for (const o of p) if (o.genre === 'foin') rangees.set(o.z, (rangees.get(o.z) ?? 0) + 1);
      for (const n of rangees.values()) {
        expect(n).toBeLessThanOrEqual(COURSE.couloirs);
        rangeesFoin++;
        if (n === COURSE.couloirs) barrages++;
      }
    }
    // Des barrages dans l'ensemble des pistes, mais minoritaires : on peut souvent esquiver.
    expect(barrages).toBeGreaterThan(0);
    expect(barrages).toBeLessThan(rangeesFoin / 2);
  });
});

describe('course : robots', () => {
  it('un robot qui joue bien gagne, en moins d’une minute', () => {
    for (const g of GRAINES) {
      const e = jouerCourse(g, 'parfait');
      expect(e.place, `graine ${g}`).toBe(1);
      expect(e.t).toBeLessThan(60);
    }
  });

  it('rater des bottes coûte des places : un robot distrait gagne moins souvent', () => {
    const courses = GRAINES.map((g) => jouerCourse(g, 'distrait'));
    expect(courses.some((e) => e.heurtes.size > 0)).toBe(true);
    // À piste égale, chaque course avec un choc finit plus tard que la course sans faute.
    courses.forEach((e, k) => {
      if (e.heurtes.size > 0) expect(e.t).toBeGreaterThan(jouerCourse(GRAINES[k]!, 'parfait').t);
    });
    const victoires = courses.filter((e) => e.place === 1).length;
    expect(victoires).toBeGreaterThan(0);
    expect(victoires).toBeLessThan(GRAINES.length * 0.75);
  });

  it('un robot qui ne fait rien finit, mais pas premier', () => {
    const places = GRAINES.map((g) => jouerCourse(g, 'inactif').place);
    for (const p of places) {
      expect(p).not.toBeNull();
      expect(p).toBeGreaterThan(1);
    }
    // La plupart du temps dernier ou avant-dernier.
    expect(places.filter((p) => p! >= 3).length).toBeGreaterThan(GRAINES.length / 2);
  });

  it('le résultat ne dépend pas (ou presque) du découpage en images', () => {
    for (const g of GRAINES.slice(0, 10)) {
      expect(jouerCourse(g, 'parfait', 1 / 30).place).toBe(1);
    }
  });
});

describe('course : règles', () => {
  /** Popcorn lancé dans le couloir de la première botte, à `distance` cases d'elle. */
  const devantFoin = (distance: number) => {
    const e0 = demarrerCourse(1);
    const foin = e0.obstacles.find((o) => o.genre === 'foin')!;
    return {
      ...e0,
      joueur: { ...e0.joueur, z: foin.z - distance, x: foin.couloir, couloir: foin.couloir },
    };
  };

  it('foin pas sauté : culbute ; sauté : rien', () => {
    const pret = devantFoin(1.4);
    let heurte = pret;
    for (let i = 0; i < 30; i++) heurte = avancerCourse(heurte, 1 / 60);
    expect(heurte.dernier?.genre).toBe('heurt');
    expect(heurte.joueur.trebuche).toBeGreaterThan(0);
    let saute = avancerCourse(pret, 1 / 60, { sauter: true });
    for (let i = 0; i < 30; i++) saute = avancerCourse(saute, 1 / 60);
    expect(saute.joueur.trebuche).toBe(0);
    expect(saute.dernier?.genre).toBe('foin');
    expect(saute.heurtes.size).toBe(0);
  });

  it('sauter trop tôt (on retombe dessus) ou trop tard : la botte est heurtée quand même', () => {
    for (const distance of [2.8, 0.5]) {
      let e = avancerCourse(devantFoin(distance), 1 / 60, { sauter: true });
      for (let i = 0; i < 45; i++) e = avancerCourse(e, 1 / 60);
      expect(e.heurtes.size, `saut à ${distance} cases`).toBe(1);
    }
  });

  it('une botte heurtée fait perdre l’élan et empêche de sauter pendant la culbute', () => {
    const pret = devantFoin(0.5);
    let e: typeof pret = {
      ...pret,
      joueur: { ...pret.joueur, elan: { vitesse: COURSE.elanPissenlit.vitesse, reste: 1.5 } },
    };
    e = avancerCourse(e, 1 / 30);
    expect(e.joueur.trebuche).toBeGreaterThan(0);
    expect(e.joueur.elan.reste).toBe(0);
    expect(avancerCourse(e, 1 / 30, { sauter: true }).joueur.saut).toBeNull();
    const z = e.joueur.z;
    for (let i = 0; i < 30; i++) e = avancerCourse(e, 1 / 30);
    expect(e.joueur.z - z).toBeLessThan(COURSE.vitesseJoueur * 0.25);
  });

  it('glisser vers la botte d’à côté pendant la culbute : un seul choc par rangée', () => {
    for (const nombre of [2, 3]) {
      const e0 = demarrerCourse(1);
      const obstacles = [1, 2, 0]
        .slice(0, nombre)
        .map((couloir, id) => ({ id, genre: 'foin' as const, couloir, z: 20 }));
      let e: typeof e0 = { ...e0, obstacles, joueur: { ...e0.joueur, z: 19 } };
      while (e.heurtes.size === 0) e = avancerCourse(e, 1 / 60);
      for (let i = 0; i < 12; i++) e = avancerCourse(e, 1 / 60);
      const reste = e.joueur.trebuche;
      e = avancerCourse(e, 1 / 60, { couloir: 1 });
      for (let i = 0; i < 20; i++) e = avancerCourse(e, 1 / 60);
      expect(e.joueur.couloir).toBe(2);
      expect(e.heurtes.size).toBe(1);
      expect(e.joueur.trebuche).toBeLessThan(reste);
    }
  });

  it('un glissé annule le saut à peine parti, pas un vrai saut', () => {
    const debut = avancerCourse(demarrerCourse(1), 0.05, { sauter: true });
    const glisse = { couloir: 1 as const, annulerSaut: true };
    expect(avancerCourse(debut, 0.02, glisse).joueur.saut).toBeNull();
    // Toucher et glissé reçus dans la même image : pas de saut du tout.
    expect(
      avancerCourse(demarrerCourse(1), 0.02, { ...glisse, sauter: true }).joueur.saut,
    ).toBeNull();
    const haut = avancerCourse(avancerCourse(debut, 0.1), 0.1);
    expect(avancerCourse(haut, 0.02, glisse).joueur.saut).not.toBeNull();
  });

  it('pissenlit ramassé : élan', () => {
    const e0 = demarrerCourse(3);
    const p = e0.obstacles.find((o) => o.genre === 'pissenlit')!;
    let e = { ...e0, joueur: { ...e0.joueur, z: p.z - 1, x: p.couloir, couloir: p.couloir } };
    for (let i = 0; i < 40; i++) e = avancerCourse(e, 1 / 60);
    expect(e.ramasses.has(p.id)).toBe(true);
    expect(e.joueur.elan.reste).toBeGreaterThan(0);
  });

  it('on ne sort pas de la piste ; la course ne bouge plus une fois finie', () => {
    let e = demarrerCourse(5);
    for (let i = 0; i < 10; i++) e = avancerCourse(e, 0.3, { couloir: -1 });
    expect(e.joueur.couloir).toBe(0);
    const fin = jouerCourse(5, 'parfait');
    expect(avancerCourse(fin, 1)).toBe(fin);
    expect(positionActuelle(fin)).toBe(fin.place);
  });
});

describe('course : appareil lent', () => {
  it('une image lente rattrape son retard en petits pas (même course qu’à 60 images/s)', () => {
    const lent = avancerImage(demarrerCourse(7), 0.3);
    let fluide = demarrerCourse(7);
    for (let i = 0; i < 3; i++) fluide = avancerCourse(fluide, 0.1);
    expect(lent.t).toBeCloseTo(0.3);
    expect(lent.joueur.z).toBeCloseTo(fluide.joueur.z);
  });

  it('un très long arrêt (onglet en pause) est plafonné : la course ne saute pas', () => {
    const e = avancerImage(demarrerCourse(7), 30);
    expect(e.t).toBeCloseTo(RATTRAPAGE_MAX);
  });

  it('les commandes ne comptent qu’une fois, au premier petit pas', () => {
    const commandes = { couloir: -1 as const, sauter: true };
    const lent = avancerImage(demarrerCourse(7), 0.3, commandes);
    let pasAPas = avancerCourse(demarrerCourse(7), 0.1, commandes);
    pasAPas = avancerCourse(pasAPas, 0.1);
    pasAPas = avancerCourse(pasAPas, 0.1);
    // Un seul saut (pas relancé à chaque petit pas) et un seul pas de couloir.
    expect(lent.joueur.couloir).toBe(pasAPas.joueur.couloir);
    expect(lent.joueur.saut).toBeCloseTo(pasAPas.joueur.saut ?? -1);
    expect(lent.joueur.z).toBeCloseTo(pasAPas.joueur.z);
  });

  it('un pas nul ou invalide ne fait rien avancer', () => {
    const d = demarrerCourse(7);
    expect(avancerImage(d, 0).t).toBe(0);
    expect(avancerImage(d, Number.NaN).t).toBe(0);
  });
});
