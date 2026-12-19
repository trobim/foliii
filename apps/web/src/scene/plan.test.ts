import { describe, expect, it } from 'vitest';
import {
  departs,
  DEPARTS,
  ECART,
  ecartEntre,
  echelleFoule,
  ileDeTaille,
  MARGE_ENCLOS,
  NID,
  PLACES_NID,
  planDe,
  placesNid,
} from './plan';
import { empriseCabane } from './cabaneScene';
import { cheminEnScene, placementDepart, tuilesDuChemin } from './placementScene';

const TAILLES = [8, 10, 12, 14] as const;
const { enclos: ENCLOS } = planDe(8);

describe('departs', () => {
  it('commence par les places choisies à la main', () => {
    expect(departs(3)).toEqual(DEPARTS.slice(0, 3));
  });

  it('les places choisies à la main restent hors du nid à sa case de départ (corps compris)', () => {
    // Nid de départ : x de NID.x − 1 à NID.x + 1, z de NID.z − 1 à NID.z + 1 ; demi-corps 0,35.
    for (const [x, z] of DEPARTS) {
      const dehors = Math.abs(x - NID.x) > 1.35 || Math.abs(z - NID.z) > 1.35;
      expect(dehors, `${x},${z}`).toBe(true);
    }
  });

  it.each([1, 4, 5, 8, 12, 30, 80])('donne %i points distincts dans l’enclos', (n) => {
    const points = departs(n);
    expect(points).toHaveLength(n);
    for (let i = 0; i < n; i++) {
      const [x, z] = points[i]!;
      expect(x).toBeGreaterThanOrEqual(ENCLOS.xMin);
      expect(x).toBeLessThanOrEqual(ENCLOS.xMax);
      expect(z).toBeGreaterThanOrEqual(ENCLOS.zMin);
      expect(z).toBeLessThanOrEqual(ENCLOS.zMax);
      for (let j = 0; j < i; j++) {
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0);
      }
    }
  });

  it('écarte bien les premiers cochons d’Inde au-delà des places fixes', () => {
    const points = departs(6);
    for (let i = 4; i < 6; i++) {
      for (let j = 0; j < i; j++) {
        const [x, z] = points[i]!;
        const [x2, z2] = points[j]!;
        expect(Math.hypot(x - x2, z - z2)).toBeGreaterThan(0.9);
      }
    }
  });
});

describe('8 cochons d’Inde (capacité de la cabane)', () => {
  it('rapetissent un peu quand ils sont nombreux, jamais trop', () => {
    expect(echelleFoule(2)).toBe(1);
    expect(echelleFoule(4)).toBe(1);
    expect(echelleFoule(6)).toBeCloseTo(0.9);
    expect(echelleFoule(8)).toBeCloseTo(0.8);
    expect(echelleFoule(10)).toBeCloseTo(0.7);
    expect(echelleFoule(30)).toBe(0.7);
  });

  it('tiennent à 8 adultes dans l’enclos, chacun à sa distance des autres', () => {
    // Grille de 3 × 3 dans la zone de promenade : au moins 9 places à l'écart voulu.
    const e = ecartEntre(echelleFoule(8), echelleFoule(8));
    const largeur = ENCLOS.xMax - ENCLOS.xMin - 2 * MARGE_ENCLOS;
    const profondeur = ENCLOS.zMax - ENCLOS.zMin - 2 * MARGE_ENCLOS;
    expect((Math.floor(largeur / e) + 1) * (Math.floor(profondeur / e) + 1)).toBeGreaterThanOrEqual(
      9,
    );
  });

  it('tiennent à 12 adultes dans l’enclos (cabane agrandie, J3)', () => {
    const e = ecartEntre(echelleFoule(12), echelleFoule(12));
    const largeur = ENCLOS.xMax - ENCLOS.xMin - 2 * MARGE_ENCLOS;
    const profondeur = ENCLOS.zMax - ENCLOS.zMin - 2 * MARGE_ENCLOS;
    expect((Math.floor(largeur / e) + 1) * (Math.floor(profondeur / e) + 1)).toBeGreaterThanOrEqual(
      12,
    );
  });

  it('un bébé laisse approcher ses copains de plus près', () => {
    expect(ecartEntre(1, 1)).toBe(ECART);
    expect(ecartEntre(0.55, 1)).toBeLessThan(ECART);
  });
});

describe('nid douillet', () => {
  it.each(TAILLES)('ferme de %i cases : sa case de départ ne touche pas la cabane', (t) => {
    // Le nid se déplace (« tout se déplace ») : NID n'est que sa place de départ, la même à toutes
    // les tailles ; la cabane qui grandit ne la recouvre jamais.
    const [, droite, , devant] = empriseCabane(planDe(t).cabane);
    expect(NID.x - NID.rayon > droite || NID.z - NID.rayon > devant).toBe(true);
  });

  it('deux places côte à côte, tournées vers la caméra, où qu’il soit', () => {
    for (const [cx, cz] of [
      [NID.x, NID.z],
      [-2.5, 2.5],
      [3, -3],
    ] as const) {
      const [a, b] = placesNid(cx, cz);
      for (const [x, z, angle] of [a, b]) {
        expect(Math.hypot(x - cx, z - cz)).toBeLessThan(NID.rayon);
        expect(Math.abs(angle - Math.PI / 4)).toBeLessThan(0.5);
      }
      expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThan(0.8);
    }
    expect(PLACES_NID).toEqual(placesNid(NID.x, NID.z));
  });
});

describe('la ferme grandit d’un anneau de cases à chaque niveau', () => {
  it('8, 10, 12, 14 : île carrée, route tout autour, coin des aventures au fond', () => {
    for (const t of TAILLES) {
      const p = planDe(t);
      expect(p.taille).toBe(t);
      expect(p.niveau).toBe((t - 8) / 2 + 1);
      expect(p.ile).toEqual(ileDeTaille(t));

      const { ile } = p;
      // Un carré, sans rien qui dépasse (choix de Fabio, 19 décembre 2026).
      expect(ile.largeur).toBe(ile.profondeur);
      expect(ile.xMax - ile.xMin).toBe(ile.cote);
      expect(ile.zMax - ile.zMin).toBe(ile.cote);
      // Le prochain terrain (à gauche) attend entre la clôture et la route.
      expect(ile.reserve?.cote).toBe('gauche');
      expect(ile.interieur).toEqual({ xMin: -t / 2 - 4, xMax: t / 2, zMin: -t / 2, zMax: t / 2 });
      // La route : BANDE_VILLAGE cases tout autour.
      expect(ile.route).toEqual({
        xMin: ile.interieur.xMin - 2,
        xMax: ile.interieur.xMax + 2,
        zMin: ile.interieur.zMin - 2,
        zMax: ile.interieur.zMax + 2,
      });
      // Le coin des aventures, AVENTURE rangées au moins, derrière la route.
      expect(ile.aventure.zMax).toBe(ile.route.zMin);
      expect(ile.aventure.zMax - ile.aventure.zMin).toBeGreaterThanOrEqual(4);
      // Tout tient dans l'île, en cases entières.
      expect(ile.xMin).toBeLessThanOrEqual(ile.route.xMin);
      expect(ile.xMax).toBeGreaterThanOrEqual(ile.route.xMax);
      expect(ile.zMax).toBeGreaterThanOrEqual(ile.route.zMax);
      expect(Number.isInteger(ile.xMin) && Number.isInteger(ile.zMin)).toBe(true);
      expect(p.cloture.xMax).toBeCloseTo(t / 2 - 0.15);
      expect(p.cloture.colonnes).toBe(t);
      expect([p.cloture.xMin, p.cloture.zMin, p.cloture.zMax]).toEqual([
        -p.cloture.xMax,
        -p.cloture.xMax,
        p.cloture.xMax,
      ]);
    }
  });

  it('l’enclos grandit avec la ferme (jamais plus petit ni moins profond)', () => {
    for (let k = 1; k < TAILLES.length; k++) {
      const a = planDe(TAILLES[k - 1]!).enclos;
      const b = planDe(TAILLES[k]!).enclos;
      expect(b.xMin).toBeLessThanOrEqual(a.xMin);
      expect(b.xMax).toBeGreaterThan(a.xMax);
      expect(b.zMax).toBeGreaterThan(a.zMax);
      // La cabane grandit elle aussi (elle avance vers le devant) : l'enclos reste au moins aussi
      // profond, et sa surface augmente.
      expect(b.zMax - b.zMin).toBeGreaterThanOrEqual(a.zMax - a.zMin);
      const surface = (e: typeof a) => (e.xMax - e.xMin) * (e.zMax - e.zMin);
      expect(surface(b)).toBeGreaterThan(surface(a));
    }
  });

  it.each(TAILLES)(
    'ferme de %i cases : l’enclos reste dans la clôture et devant la cabane',
    (t) => {
      const { enclos, cloture, cabane } = planDe(t);
      expect(enclos.xMax).toBeLessThan(cloture.xMax);
      expect(enclos.zMax).toBeLessThan(cloture.xMax);
      expect(enclos.xMin).toBeGreaterThan(-cloture.xMax);
      // Un cochon d'Inde (centre au plus près + rayon) ne touche jamais la cabane.
      expect(enclos.zMin + MARGE_ENCLOS - 0.5).toBeGreaterThan(empriseCabane(cabane)[3]);
    },
  );

  it.each(TAILLES)('ferme de %i cases : le chemin intérieur va de la cabane au portillon', (t) => {
    const { cabane } = planDe(t);
    const p = placementDepart(undefined, t);
    const chemin = tuilesDuChemin(cheminEnScene(p, null, t), t);
    const debut = chemin[0]!;
    // Premier pavé : la case de la porte (devant à gauche), que la façade du modèle traverse.
    expect(debut[0]).toBe(1);
    const zCase = debut[1] - t / 2;
    const facade = empriseCabane(cabane)[3];
    expect(facade).toBeGreaterThan(zCase);
    expect(facade).toBeLessThanOrEqual(zCase + 1);
    // Dernière case : devant le portillon (milieu de la clôture de devant).
    expect(chemin.at(-1)).toEqual([t / 2, t - 1]);
    for (const [i, j] of chemin) {
      expect(i).toBeGreaterThanOrEqual(0);
      expect(j).toBeLessThan(t);
    }
  });

  it.each(TAILLES)('ferme de %i cases : les places de départ sont dans l’enclos', (t) => {
    const { enclos } = planDe(t);
    for (const [x, z] of departs(12, enclos)) {
      expect(x).toBeGreaterThanOrEqual(enclos.xMin);
      expect(x).toBeLessThanOrEqual(enclos.xMax);
      expect(z).toBeGreaterThanOrEqual(enclos.zMin);
      expect(z).toBeLessThanOrEqual(enclos.zMax);
    }
  });

  it('un plan par taille, calculé une seule fois', () => {
    expect(planDe(12)).toBe(planDe(12));
    expect(planDe()).toBe(planDe(8));
  });
});

describe('île carrée (19 décembre 2026)', () => {
  it('grandit à chaque évolution de la cabane et reste un carré', () => {
    for (let k = 1; k < TAILLES.length; k++) {
      const a = planDe(TAILLES[k - 1]!).ile;
      const b = planDe(TAILLES[k]!).ile;
      expect(b.cote).toBeGreaterThan(a.cote);
      expect(b.largeur).toBe(b.profondeur);
    }
  });

  it('reste un carré avec des terrains achetés (de l’herbe complète le côté court)', () => {
    for (const cotes of [['gauche'], ['gauche', 'arriere'], ['gauche', 'arriere', 'droite']]) {
      const b = { gauche: 0, arriere: 0, droite: 0, avant: 0 };
      for (const c of cotes) b[c as keyof typeof b] += 1;
      const ile = planDe(8, b).ile;
      expect(ile.largeur).toBe(ile.profondeur);
      expect(ile.xMin).toBeLessThanOrEqual(ile.route.xMin);
      expect(ile.xMax).toBeGreaterThanOrEqual(ile.route.xMax);
      expect(ile.zMin).toBeLessThanOrEqual(ile.aventure.zMin);
    }
  });

  it('plus de terrain à vendre : rien n’est réservé', () => {
    const ile = planDe(8, { gauche: 1, arriere: 1, droite: 1, avant: 0 }).ile;
    expect(ile.reserve).toBeNull();
  });
});
