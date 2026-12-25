import { describe, expect, it } from 'vitest';
import { HUMEURS_GIVRE, NEIGE } from '@foliii/content';
import {
  CACHETTES,
  CASES_GIVRE,
  CASES_PRISES,
  DEVANT_GROTTE,
  GROTTE,
  HAUT_FLOCONS,
  IGLOO,
  ILE_GIVRE,
  MARE,
  PLACES_GIVRE,
  PORTE_GIVRE,
  ROCHERS,
  SAPINS,
  casesBrique,
  centreBrique,
  flocons,
  genreGivre,
  glaconsIle,
  hauteurFlocon,
  maisonGivre,
  pointLibre,
  porteDeLIle,
  posePoupi,
  prochaineCible,
  segmentLibre,
} from './montGivrePlan';
import { TAILLE_DEPART } from './plan';
import { PORTE } from './portePlan';

/** Suite de tirages fixe (pas de Math.random dans les tests). */
function suite(graine: number): () => number {
  let s = graine;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const BRIQUES = [MARE, PORTE_GIVRE, IGLOO, GROTTE];

describe('Mont Givre : le plan de l’île', () => {
  it('garde son île carrée de 10 cases (celle de la ferme de départ avant l’île du 19 décembre)', () => {
    expect([ILE_GIVRE.xMin, ILE_GIVRE.zMin]).toEqual([-TAILLE_DEPART / 2, -TAILLE_DEPART / 2]);
    expect(ILE_GIVRE.largeur).toBe(CASES_GIVRE);
    expect(ILE_GIVRE.profondeur).toBe(CASES_GIVRE);
  });

  it('chaque brique tient entière sur l’île, sur des cases entières', () => {
    for (const b of BRIQUES) {
      expect(b.i).toBeGreaterThanOrEqual(0);
      expect(b.j).toBeGreaterThanOrEqual(0);
      expect(b.i + b.largeur).toBeLessThanOrEqual(CASES_GIVRE);
      expect(b.j + b.profondeur).toBeLessThanOrEqual(CASES_GIVRE);
    }
    for (const s of [...SAPINS, ...ROCHERS]) {
      expect(s.i).toBeGreaterThanOrEqual(0);
      expect(s.i).toBeLessThan(CASES_GIVRE);
      expect(s.j).toBeGreaterThanOrEqual(0);
      expect(s.j).toBeLessThan(CASES_GIVRE);
    }
  });

  it('le décor ne se chevauche jamais (ni sur la mare)', () => {
    const vues = new Map<string, string>();
    const poser = (cle: string, quoi: string) => {
      expect(vues.get(cle), `${quoi} sur ${vues.get(cle)} en ${cle}`).toBeUndefined();
      vues.set(cle, quoi);
    };
    casesBrique(MARE).forEach((c) => poser(c, 'mare'));
    casesBrique(PORTE_GIVRE).forEach((c) => poser(c, 'porte'));
    casesBrique(IGLOO).forEach((c) => poser(c, 'igloo'));
    casesBrique(GROTTE).forEach((c) => poser(c, 'grotte'));
    casesBrique(DEVANT_GROTTE).forEach((c) => poser(c, 'poupi'));
    SAPINS.forEach((s) => poser(`${s.i},${s.j}`, 'sapin'));
    ROCHERS.forEach((r) => poser(`${r.i},${r.j}`, 'rocher'));
    expect(CASES_PRISES.size).toBe(vues.size - casesBrique(MARE).length);
  });

  it('la mare est en glace, sauf ses coins arrondis ; le reste est en neige', () => {
    expect(genreGivre(MARE.i + 1, MARE.j + 1)).toBe('glace');
    expect(genreGivre(MARE.i, MARE.j)).toBe('neige');
    expect(genreGivre(MARE.i + 1, MARE.j)).toBe('glace');
    expect(genreGivre(0, 9)).toBe('neige');
    expect(genreGivre(MARE.i + MARE.largeur, MARE.j)).toBe('neige');
  });

  it('la porte, la grotte et Poupi regardent vers la caméra et restent sur l’île', () => {
    const p = porteDeLIle();
    expect(p.angle).toBe(0);
    expect(p.x + PORTE.largeur / 2).toBeLessThanOrEqual(ILE_GIVRE.xMax);
    // Une case en retrait du coin droit : la porte reste entière à l'écran sur téléphone.
    expect(p.x).toBeLessThan(ILE_GIVRE.xMax - 1);
    const poupi = posePoupi();
    const [gx, gz] = centreBrique(GROTTE);
    expect(poupi.x).toBe(gx);
    // Devant l'entrée, sans toucher le rebord (1 devant le centre) : il tourne sur lui-même et
    // fait 1,6 de long.
    expect(poupi.z - 0.8).toBeGreaterThan(gz + 1);
    expect(DEVANT_GROTTE.j).toBe(GROTTE.j + GROTTE.profondeur);
  });

  it('les places des Givre et les cachettes des timides sont libres', () => {
    for (const [x, z] of [...PLACES_GIVRE, ...CACHETTES]) expect(pointLibre(x, z)).toBe(true);
    expect(PLACES_GIVRE.length).toBeGreaterThanOrEqual(NEIGE.givreSurIle);
  });

  it('un point dans un sapin, l’igloo ou hors de l’île n’est pas libre', () => {
    const [x, z] = centreBrique({ ...IGLOO });
    expect(pointLibre(x, z)).toBe(false);
    const s = SAPINS[0]!;
    expect(pointLibre(ILE_GIVRE.xMin + s.i + 0.5, ILE_GIVRE.zMin + s.j + 0.5)).toBe(false);
    expect(pointLibre(ILE_GIVRE.xMax + 1, 0)).toBe(false);
    expect(pointLibre(ILE_GIVRE.xMax - 0.1, 0)).toBe(false);
  });

  it('chaque Givre se promène sur des points libres, joignables en ligne droite', () => {
    const hasard = suite(7);
    HUMEURS_GIVRE.forEach((humeur, place) => {
      const maison = maisonGivre(humeur, place);
      let ici = maison;
      for (let k = 0; k < 40; k++) {
        const cible = prochaineCible(humeur, maison, ici, hasard);
        expect(pointLibre(...cible)).toBe(true);
        expect(segmentLibre(ici, cible)).toBe(true);
        ici = cible;
      }
    });
  });

  it('le timide reste près de son sapin, les autres vont partout', () => {
    const hasard = suite(11);
    const maison = maisonGivre('timide', 0);
    expect(CACHETTES).toContainEqual(maison);
    let loinMax = 0;
    for (let k = 0; k < 60; k++) {
      const c = prochaineCible('timide', maison, maison, hasard);
      loinMax = Math.max(loinMax, Math.hypot(c[0] - maison[0], c[1] - maison[1]));
    }
    expect(loinMax).toBeLessThanOrEqual(1);
    let gourmandLoin = 0;
    const m2 = maisonGivre('gourmand', 1);
    for (let k = 0; k < 60; k++) {
      const c = prochaineCible('gourmand', m2, m2, hasard);
      gourmandLoin = Math.max(gourmandLoin, Math.hypot(c[0] - m2[0], c[1] - m2[1]));
    }
    expect(gourmandLoin).toBeGreaterThan(2);
  });

  it('sans place libre, le Givre reste où il est', () => {
    expect(prochaineCible('curieux', [0, 0], [1, 1], () => 0.999999, 3)).toEqual([1, 1]);
  });

  it('les flocons tombent et repartent d’en haut, toujours aux mêmes places', () => {
    const a = flocons(36);
    expect(a).toEqual(flocons(36));
    for (const f of a) {
      for (const t of [0, 1.3, 50, 1000]) {
        const y = hauteurFlocon(f, t);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(HAUT_FLOCONS);
      }
      expect(hauteurFlocon(f, 1)).not.toBe(hauteurFlocon(f, 0));
    }
  });

  it('les glaçons pendent sous les deux bords de devant, sans sortir de l’île', () => {
    const g = glaconsIle();
    expect(g.length).toBeGreaterThan(10);
    for (const [x, z, l] of g) {
      expect(x).toBeGreaterThanOrEqual(ILE_GIVRE.xMin);
      expect(x).toBeLessThanOrEqual(ILE_GIVRE.xMax);
      expect(z).toBeGreaterThanOrEqual(ILE_GIVRE.zMin);
      expect(z).toBeLessThanOrEqual(ILE_GIVRE.zMax);
      expect(l).toBeGreaterThan(0.2);
      const bord = Math.min(ILE_GIVRE.xMax - x, ILE_GIVRE.zMax - z);
      expect(bord).toBeLessThan(0.5);
    }
  });
});
