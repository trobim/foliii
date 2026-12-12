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
import { CHAMPIGNONS, BUISSONS, CAILLOUX, HERBES_HAUTES, estLibre } from './ambiancePlan';
import {
  CHEMIN_VILLAGE,
  OBSTACLES,
  PORTE_ARRIVEE,
  PORTE_DEPART,
  PLACES_VILLAGEOIS,
  PORTILLON,
  RECT_CABANE,
  trajetCochonConfie,
  versLaDroite,
} from './marchePlan';
import { BOITE, CACTUS, CHEMIN, CLOTURE, ENCLOS, FLEURS, MARGE_ENCLOS, TAILLE } from './plan';

const loin = (x: number, z: number, r: number) =>
  Math.hypot(BOITE.x - x, BOITE.z - z) > BOITE.rayon + r;

describe('boîte aux lettres : sa place (BOITE)', () => {
  it('reste dans la clôture', () => {
    expect(Math.abs(BOITE.x) + BOITE.rayon).toBeLessThan(CLOTURE.bord);
    expect(Math.abs(BOITE.z) + BOITE.rayon).toBeLessThan(CLOTURE.bord);
  });

  it('ne touche pas le chemin', () => {
    for (const [i, j] of CHEMIN) {
      const cx = i - TAILLE / 2 + 0.5;
      const cz = j - TAILLE / 2 + 0.5;
      const dehors =
        Math.abs(BOITE.x - cx) >= 0.5 + BOITE.rayon || Math.abs(BOITE.z - cz) >= 0.5 + BOITE.rayon;
      expect(dehors).toBe(true);
    }
  });

  it('reste hors de portée des cochons d’Inde', () => {
    // Le centre d'un cochon d'Inde reste à MARGE_ENCLOS du bord de l'enclos ; entre ce rectangle
    // et la boîte, il reste au moins la demi-largeur d'un cochon d'Inde (0,4).
    const x = Math.min(ENCLOS.xMax - MARGE_ENCLOS, Math.max(ENCLOS.xMin + MARGE_ENCLOS, BOITE.x));
    const z = Math.min(ENCLOS.zMax - MARGE_ENCLOS, Math.max(ENCLOS.zMin + MARGE_ENCLOS, BOITE.z));
    expect(Math.hypot(BOITE.x - x, BOITE.z - z) - BOITE.rayon).toBeGreaterThanOrEqual(0.4);
  });

  it('se voit entière dès l’arrivée : près du milieu de l’écran, pas contre un bord', () => {
    // Droite de l'écran = versLaDroite ; l'île va de -5,66 (coin gauche) à 5,66 (coin droit), et
    // la tablette coupe déjà vers ±4,3. La boîte reste dans le tiers du milieu, à ±2.
    expect(Math.abs(versLaDroite([BOITE.x, BOITE.z]))).toBeLessThan(2);
  });

  it('ne chevauche ni la cabane, ni le coin repas, ni le cactus, ni le nid', () => {
    const [x0, x1, z0, z1] = RECT_CABANE;
    const dansCabane =
      BOITE.x > x0 - BOITE.rayon &&
      BOITE.x < x1 + BOITE.rayon &&
      BOITE.z > z0 - BOITE.rayon &&
      BOITE.z < z1 + BOITE.rayon;
    expect(dansCabane).toBe(false);
    for (const [x, z, r] of OBSTACLES) expect(loin(x, z, r)).toBe(true);
    expect(loin(CACTUS.x, CACTUS.z, 0.6)).toBe(true);
  });

  it('placement libre : les cases de la boîte sont interdites aux objets déplaçables', () => {
    // Toute case où la boîte empiète de plus de 5 cm est dans CASES_INTERDITES (elle frôle (6, j)
    // de 2 cm, sans gêner : les objets restent dans leur case) : aucun objet
    // ne peut s'y poser, et aucune case de départ ne la chevauche.
    const interdites = new Set(CASES_INTERDITES.map(([i, j]) => `${i},${j}`));
    const i0 = Math.floor(BOITE.x - BOITE.rayon + 0.05 + TAILLE / 2);
    const i1 = Math.floor(BOITE.x + BOITE.rayon - 0.05 + TAILLE / 2);
    const j0 = Math.floor(BOITE.z - BOITE.rayon + 0.05 + TAILLE / 2);
    const j1 = Math.floor(BOITE.z + BOITE.rayon - 0.05 + TAILLE / 2);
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

  it('ne gêne ni le portillon, ni le chemin du village, ni les villageois, ni le cochon d’Inde confié', () => {
    // Hors des pavés du chemin du village (devant et côté droit) et loin des portes magiques.
    expect(BOITE.z + BOITE.rayon).toBeLessThan(CHEMIN_VILLAGE.devant.zMin);
    expect(BOITE.x + BOITE.rayon).toBeLessThan(CHEMIN_VILLAGE.cote.xMin);
    for (const porte of [PORTE_ARRIVEE, PORTE_DEPART]) {
      expect(Math.hypot(BOITE.x - porte.x, BOITE.z - porte.z)).toBeGreaterThan(2);
    }
    const milieu = (PORTILLON.x0 + PORTILLON.x1) / 2;
    expect(Math.hypot(BOITE.x - milieu, BOITE.z - PORTILLON.z)).toBeGreaterThan(3);
    // Vue de la caméra (droite de l'écran = versLaDroite), la boîte elle-même (0,4 de part et
    // d'autre une fois grandie) n'est jamais cachée par la zone d'appui d'un villageois (0,62).
    for (const p of PLACES_VILLAGEOIS) {
      const ecart = Math.abs(versLaDroite(p) - versLaDroite([BOITE.x, BOITE.z]));
      expect(ecart - ZONE_VILLAGEOIS.rayon).toBeGreaterThan(0.4);
      expect(Math.hypot(p[0] - BOITE.x, p[1] - BOITE.z)).toBeGreaterThan(3);
    }
    for (const place of PLACES_VILLAGEOIS) {
      for (const [x, z] of trajetCochonConfie([0, 0], place)) expect(loin(x, z, 0.5)).toBe(true);
    }
  });

  it('n’a ni fleur ni détail d’ambiance planté dedans', () => {
    for (const [x, z] of FLEURS) expect(loin(x, z, 0.15)).toBe(true);
    expect(estLibre(BOITE.x, BOITE.z)).toBe(false);
    for (const d of [...HERBES_HAUTES, ...CAILLOUX, ...CHAMPIGNONS]) {
      expect(loin(d.x, d.z, 0)).toBe(true);
    }
    for (const b of BUISSONS) expect(loin(b.x, b.z, 0.4 * b.taille)).toBe(true);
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
