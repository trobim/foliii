import { describe, expect, it } from 'vitest';
import { CASES_INTERDITES_PAR_TAILLE, OBJETS_DEPLACABLES, TAILLES_FERME } from '@foliii/content';
import { ZONE_VILLAGEOIS } from './Villageois';
import {
  ANGLE_BAISSE,
  ANGLE_LEVE,
  angleDrapeau,
  avancerDrapeau,
  type EtatDrapeau,
} from './boiteScene';
import { ambianceDe, detailVisible } from './ambiancePlan';
import { cabaneDeNiveau, rectCabane } from './cabaneScene';
import { marcheDe, trajetCochonConfie, versLaDroite } from './marchePlan';
import { casesObjet, casesOccupees, placementDepart, tuilesDuChemin } from './placementScene';
import { BOITE, MARGE_ENCLOS, planDe } from './plan';

const TAILLES = [8, 10, 12, 14] as const;

/*
 * Depuis le 12 décembre 2026 (« tout se déplace »), la boîte aux lettres est un objet déplaçable
 * comme les autres : BOITE n'est que le centre de sa case de départ (7, 5), la même dans toutes les
 * fermes (le repère des poses ne bouge pas quand la ferme grandit). Sa case n'est plus interdite :
 * elle est prise par sa pose (`casesOccupees`), et les détails d'ambiance s'y cachent.
 */
describe.each(TAILLES)('boîte aux lettres : sa case de départ, ferme de %i cases', (t) => {
  const f = planDe(t);
  const m = marcheDe(t);
  const a = ambianceDe(t);
  const boite = BOITE;
  const demi = t / 2;
  const loin = (x: number, z: number, r: number) =>
    Math.hypot(boite.x - x, boite.z - z) > boite.rayon + r;

  it('reste dans la clôture et dans sa case', () => {
    expect(Math.abs(boite.x) + 0.2).toBeLessThan(f.cloture.bord);
    expect(Math.abs(boite.z) + boite.rayon).toBeLessThan(f.cloture.bord);
    expect(boite.rayon).toBeLessThan(0.5);
  });

  it('ne touche pas le chemin', () => {
    // Le chemin de départ (de la porte de la cabane, à son coin, jusqu'au portillon).
    for (const [i, j] of tuilesDuChemin(placementDepart(undefined, t).chemin ?? [], t)) {
      const cx = i - demi + 0.5;
      const cz = j - demi + 0.5;
      const dehors =
        Math.abs(boite.x - cx) >= 0.5 + boite.rayon || Math.abs(boite.z - cz) >= 0.5 + boite.rayon;
      expect(dehors).toBe(true);
    }
  });

  it('se voit entière dès l’arrivée : près du milieu de l’écran, pas contre un bord', () => {
    // Droite de l'écran = versLaDroite ; la ferme de 8 va de -5,66 (coin gauche) à 5,66 (coin
    // droit), et la tablette coupe déjà vers ±4,3. La boîte reste dans le tiers du milieu, à ±2.
    expect(Math.abs(versLaDroite([boite.x, boite.z]))).toBeLessThan(2);
  });

  it('ne chevauche la cabane à aucun niveau', () => {
    for (const n of [1, 2, 3, 4]) {
      const [x0, x1, z0, z1] = rectCabane(cabaneDeNiveau(n, t));
      const dansCabane =
        boite.x > x0 - boite.rayon &&
        boite.x < x1 + boite.rayon &&
        boite.z > z0 - boite.rayon &&
        boite.z < z1 + boite.rayon;
      expect(dansCabane, `cabane niveau ${n}`).toBe(false);
    }
  });

  it('ne gêne ni le portillon, ni le chemin du village, ni les villageois, ni le cochon d’Inde confié', () => {
    // Hors des pavés du chemin du village (devant et côté droit) et loin des portes magiques.
    expect(boite.z + boite.rayon).toBeLessThan(m.cheminVillage.devant.zMin);
    expect(boite.x + boite.rayon).toBeLessThan(m.cheminVillage.cote.xMin);
    for (const porte of [m.porteArrivee, m.porteDepart]) {
      expect(Math.hypot(boite.x - porte.x, boite.z - porte.z)).toBeGreaterThan(2);
    }
    expect(Math.hypot(boite.x - m.milieuPortillon, boite.z - m.portillon.z)).toBeGreaterThan(2.5);
    // Vue de la caméra (droite de l'écran = versLaDroite), la boîte elle-même (0,4 de part et
    // d'autre une fois grandie) n'est jamais cachée par la zone d'appui d'un villageois (0,62).
    for (const p of m.placesVillageois) {
      const ecart = Math.abs(versLaDroite(p) - versLaDroite([boite.x, boite.z]));
      expect(ecart - ZONE_VILLAGEOIS.rayon).toBeGreaterThan(0.4);
      expect(Math.hypot(p[0] - boite.x, p[1] - boite.z)).toBeGreaterThan(2.5);
    }
    for (const place of m.placesVillageois) {
      for (const [x, z] of trajetCochonConfie([0, 0], place, m)) expect(loin(x, z, 0.5)).toBe(true);
    }
  });

  it('n’a ni fleur ni détail d’ambiance visible dedans', () => {
    // Les détails posés sur sa case sont cachés tant qu'elle y est (`detailVisible`).
    const prises = casesOccupees(placementDepart());
    for (const [x, z] of f.fleurs) expect(loin(x, z, 0.15)).toBe(true);
    for (const d of [...a.herbesHautes, ...a.cailloux, ...a.champignons]) {
      if (detailVisible(d, prises, 0, t)) expect(loin(d.x, d.z, 0)).toBe(true);
    }
    for (const b of a.buissons) {
      if (detailVisible(b, prises, 0.35 * b.taille, t))
        expect(loin(b.x, b.z, 0.4 * b.taille)).toBe(true);
    }
  });

  it('sa case de départ est libre à la pose et prise par elle seule', () => {
    const depart = placementDepart();
    const [ici] = casesObjet('boite', depart.disposition.boite);
    expect(Math.floor(boite.x - boite.rayon + 4)).toBe(ici!.i);
    expect(Math.floor(boite.x + boite.rayon + 4)).toBe(ici!.i);
    expect(Math.floor(boite.z - boite.rayon + 4)).toBe(ici!.j);
    expect(Math.floor(boite.z + boite.rayon + 4)).toBe(ici!.j);
    const interdites = CASES_INTERDITES_PAR_TAILLE[t]!;
    expect(interdites.some(([i, j]) => i === ici!.i && j === ici!.j)).toBe(false);
    expect(casesOccupees(depart).has(`${ici!.i},${ici!.j}`)).toBe(true);
    for (const o of OBJETS_DEPLACABLES.filter((o) => o.id !== 'boite')) {
      for (const c of casesObjet(o.id, { ...o.caseDepart, rotation: o.rotationDepart })) {
        expect(c.i === ici!.i && c.j === ici!.j, o.id).toBe(false);
      }
    }
  });
});

describe('boîte aux lettres : hors de portée des cochons d’Inde dans la ferme de départ', () => {
  it('à sa case de départ, au bord de l’enclos de la ferme de 8', () => {
    // Le centre d'un cochon d'Inde reste à MARGE_ENCLOS du bord de l'enclos ; entre ce rectangle
    // et la boîte, il reste au moins la demi-largeur d'un cochon d'Inde (0,4). Dans une ferme plus
    // grande, l'enclos s'agrandit : les cochons d'Inde contournent sa case (`casesOccupees`).
    const e = planDe(8).enclos;
    const x = Math.min(e.xMax - MARGE_ENCLOS, Math.max(e.xMin + MARGE_ENCLOS, BOITE.x));
    const z = Math.min(e.zMax - MARGE_ENCLOS, Math.max(e.zMin + MARGE_ENCLOS, BOITE.z));
    expect(Math.hypot(BOITE.x - x, BOITE.z - z) - BOITE.rayon).toBeGreaterThanOrEqual(0.4);
    expect(TAILLES_FERME[0]).toBe(8);
  });
});

describe('boîte aux lettres : le drapeau', () => {
  const etat = (angle: number): EtatDrapeau => ({ angle, vitesse: 0 });

  it('est baissé sans lettre, levé quand une lettre attend', () => {
    expect(angleDrapeau(false)).toBe(ANGLE_BAISSE);
    expect(angleDrapeau(true)).toBe(ANGLE_LEVE);
  });

  it('se lève avec un ressort doux : un petit rebond, puis il se pose', () => {
    const e = etat(ANGLE_BAISSE);
    let max = -Infinity;
    for (let k = 0; k < 120; k++) {
      avancerDrapeau(e, ANGLE_LEVE, 1 / 60, false);
      max = Math.max(max, e.angle);
    }
    // Il dépasse un peu la verticale (ressort), sans faire de grand tour.
    expect(max).toBeGreaterThan(ANGLE_LEVE);
    expect(max).toBeLessThan(ANGLE_LEVE + 0.35);
    // Après 2 s, il est posé et immobile.
    expect(e.angle).toBe(ANGLE_LEVE);
    expect(e.vitesse).toBe(0);
  });

  it('se baisse de la même façon', () => {
    const e = etat(ANGLE_LEVE);
    for (let k = 0; k < 120; k++) avancerDrapeau(e, ANGLE_BAISSE, 1 / 60, false);
    expect(e.angle).toBe(ANGLE_BAISSE);
  });

  it('ne s’emballe pas après une longue pause (onglet en arrière-plan)', () => {
    const e = etat(ANGLE_BAISSE);
    avancerDrapeau(e, ANGLE_LEVE, 5, false);
    expect(Number.isFinite(e.angle)).toBe(true);
    expect(e.angle).toBe(ANGLE_LEVE);
  });

  it('saute à sa place sans bouger en mouvement réduit', () => {
    const e = etat(ANGLE_BAISSE);
    avancerDrapeau(e, ANGLE_LEVE, 1 / 60, true);
    expect(e).toEqual({ angle: ANGLE_LEVE, vitesse: 0 });
  });
});
