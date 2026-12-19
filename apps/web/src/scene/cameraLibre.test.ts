import { describe, expect, it } from 'vitest';
import {
  DIAMETRE_COCHON,
  DISTANCE_GROS_PLAN,
  ZOOM_MAX,
  distanceMinimale,
  SEUIL_CLE,
  suivreCle,
  FOV_PRAIRIE,
  PLACE_MENU,
  cadrer,
  dansBornes,
  tournerVers,
  distanceAmortie,
  distancePourTenir,
  hauteurTeteVoulue,
  inclinaisonZoom,
  INCLINAISON_PRES,
  INCLINAISON_LOIN,
  ZOOM_MIN,
} from './CameraLibre';

describe('zoom amorti', () => {
  it('glisse vers la distance voulue sans la dépasser, puis s’y pose', () => {
    let d = 10;
    const vues: number[] = [];
    for (let i = 0; i < 120; i++) {
      d = distanceAmortie(d, 20, 1 / 60, 9);
      vues.push(d);
    }
    expect(vues[0]).toBeGreaterThan(10);
    expect(vues[0]).toBeLessThan(12);
    expect(vues.every((v, i) => i === 0 || v >= (vues[i - 1] ?? 0))).toBe(true);
    expect(d).toBe(20);
  });

  it('ne fait pas de bond après une image très lente', () => {
    expect(distanceAmortie(10, 20, 2, 9)).toBeLessThan(20);
  });
});

describe('cadrage du cochon d’Inde choisi', () => {
  it('pose la tête pour que tout le menu tienne entre la ligne du haut et le bas', () => {
    const h = 900;
    const tete = hauteurTeteVoulue(h);
    const centre = tete + PLACE_MENU.sousLaTete;
    expect(centre - PLACE_MENU.dessus).toBeGreaterThanOrEqual(PLACE_MENU.hautReserve);
    expect(centre + PLACE_MENU.dessous).toBeLessThanOrEqual(h - PLACE_MENU.margeBas);
  });

  it('sur un écran trop bas, garde d’abord la fiche du haut visible', () => {
    const tete = hauteurTeteVoulue(400);
    expect(tete + PLACE_MENU.sousLaTete - PLACE_MENU.dessus).toBe(PLACE_MENU.hautReserve);
  });

  it('recule assez pour que le cochon d’Inde tienne dans l’anneau', () => {
    const h = 800;
    const d = distancePourTenir(DIAMETRE_COCHON, PLACE_MENU.diametreCochon, h);
    const pxParUnite = h / (2 * Math.tan((FOV_PRAIRIE * Math.PI) / 360) * d);
    expect(DIAMETRE_COCHON * pxParUnite).toBeCloseTo(PLACE_MENU.diametreCochon, 5);
    expect(distancePourTenir(DIAMETRE_COCHON, 90, h)).toBeGreaterThan(d);
  });
});

describe('vue bornée au-dessus de l’île (monde plus grand)', () => {
  const b = { xMin: -10, xMax: 6, zMin: -4, zMax: 6 };
  it('un point dans l’île ne bouge pas, un point dehors revient au bord', () => {
    expect(dansBornes(0, 0, b)).toEqual({ x: 0, z: 0 });
    expect(dansBornes(-30, 9, b)).toEqual({ x: -10, z: 6 });
    expect(dansBornes(7, -5, b)).toEqual({ x: 6, z: -4 });
  });
  it('sans bornes, rien ne change', () => {
    expect(dansBornes(99, -99)).toEqual({ x: 99, z: -99 });
  });
});

describe('Recentrer : retour doux des angles', () => {
  it('prend le plus court chemin autour de la ferme et finit par arriver', () => {
    const a = tournerVers({ azimut: 3, polaire: 1 }, { azimut: -3, polaire: 0.8 }, 0.5);
    // De 3 à −3 rad, le plus court passe par π (on monte), pas par 0.
    expect(a.azimut).toBeGreaterThan(3);
    let de = { azimut: 3, polaire: 1 };
    for (let i = 0; i < 200; i++) {
      const s = tournerVers(de, { azimut: -3, polaire: 0.8 }, 0.2);
      de = s;
      if (s.fini) break;
    }
    expect(tournerVers(de, { azimut: -3, polaire: 0.8 }, 0.2).fini).toBe(true);
  });
});

describe('suivreCle', () => {
  const deg = (d: number) => (d * Math.PI) / 180;
  it('ne tourne pas tant que les doigts ne tournent pas vraiment', () => {
    let e = { cumul: 0, tourne: false, angle: 0 };
    for (let i = 0; i < 6; i++) {
      e = suivreCle(e.cumul, e.tourne, deg(2));
      expect(e.angle).toBe(0);
    }
    expect(e.tourne).toBe(false);
  });
  it('tourne sans sursaut une fois le seuil franchi, dans les deux sens', () => {
    const e = suivreCle(deg(SEUIL_CLE - 1), false, deg(3));
    expect(e.tourne).toBe(true);
    expect(e.angle).toBeCloseTo(deg(2));
    const f = suivreCle(deg(-SEUIL_CLE + 1), false, deg(-3));
    expect(f.angle).toBeCloseTo(deg(-2));
    expect(suivreCle(f.cumul, true, deg(5)).angle).toBeCloseTo(deg(5));
  });
});

describe('cadrage serré pendant une partie', () => {
  const place = {
    largeur: 390,
    hauteur: 844,
    fov: FOV_PRAIRIE,
    yCentre: 422,
    haut: 100,
    bas: 20,
    part: 0.9,
  };
  // Un carré de 10 de large vu de face (repère de la caméra), décalé vers la droite et le haut.
  const carre = [
    { x: -3, y: -2, z: 0 },
    { x: 7, y: -2, z: 0 },
    { x: -3, y: 4, z: 0 },
    { x: 7, y: 4, z: 0 },
  ];

  it('remplit 90 % de la largeur et centre la ferme sous le bandeau', () => {
    const r = cadrer(carre, place)!;
    const ppu = place.hauteur / (2 * Math.tan((FOV_PRAIRIE * Math.PI) / 360) * r.distance);
    expect(10 * ppu).toBeCloseTo(390 * 0.9, 3);
    expect(r.dx).toBeCloseTo(2);
    // Le centre du carré (y = 1) se voit au milieu de la place libre.
    const yEcran = place.yCentre - (1 - r.dy) * ppu;
    expect(yEcran).toBeCloseTo(100 + (844 - 120) / 2, 3);
  });

  it('se règle sur la hauteur si la place libre est trop basse (carte de fin, paysage)', () => {
    const r = cadrer(carre, { ...place, largeur: 1180, hauteur: 820, yCentre: 410, haut: 240 })!;
    const ppu = 820 / (2 * Math.tan((FOV_PRAIRIE * Math.PI) / 360) * r.distance);
    expect(6 * ppu).toBeCloseTo((820 - 260) * 0.9, 3);
    expect(10 * ppu).toBeLessThan(1180 * 0.9);
  });

  it('tient compte de la perspective (un coin proche paraît plus grand)', () => {
    const proche = carre.map((p, k) => ({ ...p, z: k === 1 ? 5 : 0 }));
    const plat = cadrer(carre, place)!;
    const r = cadrer(proche, place)!;
    expect(r.distance).toBeGreaterThan(plat.distance);
  });

  it('ne cadre rien sans points', () => {
    expect(cadrer([], place)).toBeNull();
  });
});

describe('zoom au plus près', () => {
  it('permet toujours le gros plan sur un cochon, même quand l’île est grande', () => {
    expect(distanceMinimale(220)).toBe(DISTANCE_GROS_PLAN);
    expect(distanceMinimale(40)).toBe(DISTANCE_GROS_PLAN);
  });
  it('garde le zoom relatif quand la vue de départ est déjà très proche', () => {
    expect(distanceMinimale(10)).toBeCloseTo(10 / ZOOM_MAX);
  });
});

describe('inclinaison selon le zoom', () => {
  const depart = 40;
  const min = distanceMinimale(depart);
  it('ne change rien à la distance de départ', () => {
    expect(inclinaisonZoom(depart, depart, min)).toBe(0);
  });
  it('penche vers l’avant en zoomant, sans dépasser INCLINAISON_PRES', () => {
    const vues = [30, 20, 12, min].map((d) => inclinaisonZoom(d, depart, min));
    expect(vues.every((v, i) => v > 0 && (i === 0 || v > (vues[i - 1] ?? 0)))).toBe(true);
    expect(inclinaisonZoom(min, depart, min)).toBeCloseTo(INCLINAISON_PRES);
    expect(inclinaisonZoom(min / 2, depart, min)).toBeCloseTo(INCLINAISON_PRES);
  });
  it('se redresse en reculant, sans dépasser INCLINAISON_LOIN', () => {
    const loin = depart / ZOOM_MIN;
    expect(inclinaisonZoom(depart * 1.2, depart, min)).toBeLessThan(0);
    expect(inclinaisonZoom(loin, depart, min)).toBeCloseTo(-INCLINAISON_LOIN);
    expect(inclinaisonZoom(loin * 2, depart, min)).toBeCloseTo(-INCLINAISON_LOIN);
  });
  it('reste douce : jamais plus de 15° de plus ni 10° de moins', () => {
    expect(INCLINAISON_PRES).toBeLessThanOrEqual((15 * Math.PI) / 180);
    expect(INCLINAISON_LOIN).toBeLessThanOrEqual((10 * Math.PI) / 180);
  });
  it('vaut 0 sans distance de départ connue', () => {
    expect(inclinaisonZoom(10, Number.NaN, 5)).toBe(0);
  });
});
