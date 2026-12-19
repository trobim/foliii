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

  it('obstacles rangés le long de la piste, hors des marges, un couloir toujours sans foin', () => {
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
      for (const n of rangees.values()) expect(n).toBeLessThan(COURSE.couloirs);
    }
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
  it('foin pas sauté : Popcorn ralentit ; sauté : rien', () => {
    const e0 = demarrerCourse(1);
    const foin = e0.obstacles.find((o) => o.genre === 'foin')!;
    const pret = {
      ...e0,
      joueur: { ...e0.joueur, z: foin.z - 1, x: foin.couloir, couloir: foin.couloir },
    };
    let heurte = pret;
    for (let i = 0; i < 30; i++) heurte = avancerCourse(heurte, 1 / 60);
    expect(heurte.dernier?.genre).toBe('heurt');
    expect(heurte.joueur.trebuche).toBeGreaterThan(0);
    let saute = avancerCourse(pret, 1 / 60, { sauter: true });
    for (let i = 0; i < 30; i++) saute = avancerCourse(saute, 1 / 60);
    expect(saute.joueur.trebuche).toBe(0);
    expect(saute.dernier?.genre).toBe('foin');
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
