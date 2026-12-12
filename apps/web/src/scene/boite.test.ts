import { describe, expect, it } from 'vitest';
import { CASES_INTERDITES, OBJETS_DEPLACABLES } from '@foliii/content';
import { ZONE_VILLAGEOIS } from './Villageois';
import {
  ANGLE_BAISSE,
  ANGLE_LEVE,
  angleDrapeau,
  avancerDrapeau,
  type EtatDrapeau,
} from './boiteScene';
import { ambianceDe } from './ambiancePlan';
import { cabaneDeNiveau, rectCabane } from './cabaneScene';
import { marcheDe, trajetCochonConfie, versLaDroite } from './marchePlan';
import { caseSousPointLibre } from './placementScene';
import { MARGE_ENCLOS, planDe } from './plan';

const TAILLES = [8, 10, 12, 14] as const;

describe.each(TAILLES)('boîte aux lettres : sa place, ferme de %i cases', (t) => {
  const f = planDe(t);
  const m = marcheDe(t);
  const a = ambianceDe(t);
  const boite = f.boite;
  const demi = t / 2;
  const loin = (x: number, z: number, r: number) =>
    Math.hypot(boite.x - x, boite.z - z) > boite.rayon + r;

  it('reste dans la clôture', () => {
    expect(Math.abs(boite.x) + boite.rayon).toBeLessThan(f.cloture.bord);
    expect(Math.abs(boite.z) + boite.rayon).toBeLessThan(f.cloture.bord);
  });

  it('suit la clôture de droite quand la ferme grandit, à la même place à l’écran', () => {
    const depart = planDe(8).boite;
    expect(f.cloture.bord - boite.x).toBeCloseTo(planDe(8).cloture.bord - depart.x);
    expect(versLaDroite([boite.x, boite.z])).toBeCloseTo(versLaDroite([depart.x, depart.z]));
  });

  it('ne touche pas le chemin', () => {
    for (const [i, j] of f.chemin) {
      const cx = i - demi + 0.5;
      const cz = j - demi + 0.5;
      const dehors =
        Math.abs(boite.x - cx) >= 0.5 + boite.rayon || Math.abs(boite.z - cz) >= 0.5 + boite.rayon;
      expect(dehors).toBe(true);
    }
  });

  it('reste hors de portée des cochons d’Inde', () => {
    // Le centre d'un cochon d'Inde reste à MARGE_ENCLOS du bord de l'enclos ; entre ce rectangle
    // et la boîte, il reste au moins la demi-largeur d'un cochon d'Inde (0,4).
    const e = f.enclos;
    const x = Math.min(e.xMax - MARGE_ENCLOS, Math.max(e.xMin + MARGE_ENCLOS, boite.x));
    const z = Math.min(e.zMax - MARGE_ENCLOS, Math.max(e.zMin + MARGE_ENCLOS, boite.z));
    expect(Math.hypot(boite.x - x, boite.z - z) - boite.rayon).toBeGreaterThanOrEqual(0.4);
  });

  it('se voit entière dès l’arrivée : près du milieu de l’écran, pas contre un bord', () => {
    // Droite de l'écran = versLaDroite ; la ferme de 8 va de -5,66 (coin gauche) à 5,66 (coin
    // droit), et la tablette coupe déjà vers ±4,3. La boîte reste dans le tiers du milieu, à ±2.
    expect(Math.abs(versLaDroite([boite.x, boite.z]))).toBeLessThan(2);
  });

  it('ne chevauche la cabane à aucun niveau, ni le cactus, ni le nid', () => {
    for (const n of [1, 2, 3, 4]) {
      const [x0, x1, z0, z1] = rectCabane(cabaneDeNiveau(n, t));
      const dansCabane =
        boite.x > x0 - boite.rayon &&
        boite.x < x1 + boite.rayon &&
        boite.z > z0 - boite.rayon &&
        boite.z < z1 + boite.rayon;
      expect(dansCabane, `cabane niveau ${n}`).toBe(false);
    }
    for (const [x, z, r] of m.obstacles) expect(loin(x, z, r)).toBe(true);
    expect(loin(f.cactus.x, f.cactus.z, 0.6)).toBe(true);
  });

  it('ne gêne ni le portillon, ni le chemin du village, ni les villageois, ni le cochon d’Inde confié', () => {
    // Hors des pavés du chemin du village (devant et côté droit) et loin des portes magiques.
    expect(boite.z + boite.rayon).toBeLessThan(m.cheminVillage.devant.zMin);
    expect(boite.x + boite.rayon).toBeLessThan(m.cheminVillage.cote.xMin);
    for (const porte of [m.porteArrivee, m.porteDepart]) {
      expect(Math.hypot(boite.x - porte.x, boite.z - porte.z)).toBeGreaterThan(2);
    }
    expect(Math.hypot(boite.x - m.milieuPortillon, boite.z - m.portillon.z)).toBeGreaterThan(3);
    // Vue de la caméra (droite de l'écran = versLaDroite), la boîte elle-même (0,4 de part et
    // d'autre une fois grandie) n'est jamais cachée par la zone d'appui d'un villageois (0,62).
    for (const p of m.placesVillageois) {
      const ecart = Math.abs(versLaDroite(p) - versLaDroite([boite.x, boite.z]));
      expect(ecart - ZONE_VILLAGEOIS.rayon).toBeGreaterThan(0.4);
      expect(Math.hypot(p[0] - boite.x, p[1] - boite.z)).toBeGreaterThan(3);
    }
    for (const place of m.placesVillageois) {
      for (const [x, z] of trajetCochonConfie([0, 0], place, m)) expect(loin(x, z, 0.5)).toBe(true);
    }
  });

  it('n’a ni fleur ni détail d’ambiance planté dedans', () => {
    for (const [x, z] of f.fleurs) expect(loin(x, z, 0.15)).toBe(true);
    expect(a.estLibre(boite.x, boite.z)).toBe(false);
    for (const d of [...a.herbesHautes, ...a.cailloux, ...a.champignons]) {
      expect(loin(d.x, d.z, 0)).toBe(true);
    }
    for (const b of a.buissons) expect(loin(b.x, b.z, 0.4 * b.taille)).toBe(true);
  });
});

// Tant que CASES_INTERDITES est écrit pour la ferme de 8 (placement libre, J3), on ne le vérifie
// que là.
describe('boîte aux lettres et placement libre (ferme de départ)', () => {
  it('les cases de la boîte sont interdites aux objets déplaçables', () => {
    const boite = planDe(8).boite;
    // Toute case où la boîte empiète de plus de 5 cm est dans CASES_INTERDITES (elle frôle (6, j)
    // de 2 cm, sans gêner : les objets restent dans leur case) : aucun objet ne peut s'y poser,
    // et aucune case de départ ne la chevauche.
    const interdites = new Set(CASES_INTERDITES.map(([i, j]) => `${i},${j}`));
    const r = boite.rayon - 0.05;
    const { i: i0, j: j0 } = caseSousPointLibre(boite.x - r, boite.z - r, 8);
    const { i: i1, j: j1 } = caseSousPointLibre(boite.x + r, boite.z + r, 8);
    for (let i = i0; i <= i1; i++)
      for (let j = j0; j <= j1; j++) {
        expect(interdites.has(`${i},${j}`), `${i},${j}`).toBe(true);
      }
    for (const o of OBJETS_DEPLACABLES) {
      const { i, j } = o.caseDepart;
      expect(
        i > i1 || i + o.taille.largeur - 1 < i0 || j > j1 || j + o.taille.profondeur - 1 < j0,
        o.id,
      ).toBe(true);
    }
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
