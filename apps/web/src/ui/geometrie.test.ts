import { describe, expect, it } from 'vitest';
import {
  anglesSurArc,
  agrandir,
  basDeLaCarte,
  boiteMenu,
  chevauche,
  decaler,
  piecesMenu,
  placerEnEvitant,
  rectsMenu,
  type Rect,
  pointSurAnneau,
  pointSurCercle,
  pointsSurArc,
  rayonXPourLargeur,
  recalerDansEcran,
  type Boite,
} from './geometrie';
import { NOURRITURES } from '@foliii/content';
import {
  ANGLES_ADULTE,
  ANGLES_BEBE,
  dispositionMenu,
  HAUT_RESERVE,
  MESURES_MENU,
  ORDRE_MENU,
  RAYON_X_MIN,
  type BoutonMenu,
} from './MenuCochon';
import { POINTS_EVENTAIL, RAYON_EVENTAIL } from './MenuPlus';
import { TI } from './textes';

/** Largeur d'un libellé de 16 px en gras, large (10 px par lettre + 16 px de bord). */
const largeur = (texte: string) => texte.length * 10 + 16;

/** Aucun disque ni libellé ne touche un autre élément (son propre libellé mis à part). */
function sansChevauchement(rects: { disque: Rect; libelle: Rect }[], autres: Rect[] = []) {
  for (let i = 0; i < rects.length; i++) {
    const a = rects[i]!;
    for (const o of autres) {
      expect(chevauche(a.disque, o)).toBe(false);
      expect(chevauche(a.libelle, o)).toBe(false);
    }
    for (let j = i + 1; j < rects.length; j++) {
      const b = rects[j]!;
      for (const x of [a.disque, a.libelle])
        for (const y of [b.disque, b.libelle]) expect(chevauche(x, y), `${i} / ${j}`).toBe(false);
    }
  }
}

describe('pointSurCercle', () => {
  it('0° en haut, 90° à droite, 180° en bas, 270° à gauche', () => {
    expect(pointSurCercle(0, 10)).toEqual({ x: 0, y: -10 });
    expect(pointSurCercle(90, 10)).toEqual({ x: 10, y: 0 });
    expect(pointSurCercle(180, 10)).toEqual({ x: 0, y: 10 });
    expect(pointSurCercle(270, 10)).toEqual({ x: -10, y: 0 });
  });

  it('ne donne jamais -0', () => {
    expect(Object.is(pointSurCercle(180, 10).x, -0)).toBe(false);
  });
});

describe('anglesSurArc', () => {
  it('répartit les points bornes comprises', () => {
    expect(anglesSurArc(3, 0, 90)).toEqual([0, 45, 90]);
    expect(anglesSurArc(3, 360, 270)).toEqual([360, 315, 270]);
  });

  it('un seul point au milieu, aucun pour zéro', () => {
    expect(anglesSurArc(1, 60, 300)).toEqual([180]);
    expect(anglesSurArc(0, 0, 90)).toEqual([]);
  });
});

describe('recalerDansEcran', () => {
  const boite: Boite = { gauche: 100, droite: 100, haut: 200, bas: 150 };
  const ecran = { largeur: 412, hauteur: 915 };

  it('ne bouge pas une boîte qui tient déjà', () => {
    expect(recalerDansEcran({ x: 206, y: 450 }, boite, ecran, 8)).toEqual({ x: 206, y: 450 });
  });

  it('la recale contre chaque bord, à la marge', () => {
    expect(recalerDansEcran({ x: 10, y: 10 }, boite, ecran, 8)).toEqual({ x: 108, y: 208 });
    expect(recalerDansEcran({ x: 500, y: 2000 }, boite, ecran, 8)).toEqual({ x: 304, y: 757 });
  });

  it('centre une boîte plus grande que l’écran', () => {
    const p = recalerDansEcran(
      { x: 0, y: 0 },
      { gauche: 300, droite: 300, haut: 10, bas: 10 },
      ecran,
    );
    expect(p.x).toBe(206);
  });
});

/** Largeur de chaque libellé du menu. */
const texteBouton: Record<BoutonMenu, string> = {
  foin: 'Foin',
  legumes: 'Légumes',
  granules: 'Granulés',
  'champignons-exotiques': TI.champis,
  eau: TI.eau,
  calin: TI.calin,
  bebes: TI.bebes,
};

describe.each([
  { cas: 'adulte (sept boutons, avec Bébés)', avecBebes: true, angles: ANGLES_ADULTE },
  { cas: 'bébé (six boutons de soin)', avecBebes: false, angles: ANGLES_BEBE },
])('menu en cercle : $cas', ({ avecBebes, angles }) => {
  const disposition = dispositionMenu(avecBebes);
  const ANGLES_MENU = disposition.map((d) => d.angle);
  const largeurs = disposition.map((d) => largeur(texteBouton[d.bouton]));

  it('ouverture en haut pour la fiche, symétrique', () => {
    expect(ANGLES_MENU).toEqual(angles);
    expect(ANGLES_MENU).toHaveLength(avecBebes ? 7 : 6);
    const n = ANGLES_MENU.length;
    const points = ANGLES_MENU.map((a) => pointSurCercle(a, MESURES_MENU.rayon));
    for (let i = 0; i < n; i++) {
      expect(points[i]?.x).toBeCloseTo(-(points[n - 1 - i]?.x ?? 0), 5);
      expect(points[i]?.y).toBeCloseTo(points[n - 1 - i]?.y ?? 0, 5);
    }
  });

  it('tous les soins sont là, et « Bébés » seulement pour un adulte', () => {
    const boutons = disposition.map((d) => d.bouton);
    expect(NOURRITURES.every((x) => boutons.includes(x.id))).toBe(true);
    expect(boutons.includes('eau') && boutons.includes('calin')).toBe(true);
    expect(boutons.includes('bebes')).toBe(avecBebes);
    expect(boutons).toEqual(ORDRE_MENU.filter((b) => avecBebes || b !== 'bebes'));
  });

  it('les boutons voisins ne se touchent pas (cibles de 64 px espacées de 8 px)', () => {
    const points = ANGLES_MENU.map((a) => pointSurCercle(a, MESURES_MENU.rayon));
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!;
      const b = points[i]!;
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(MESURES_MENU.bouton + 8);
    }
  });

  it('aucun libellé ne tombe sur un autre bouton, ni sur la fiche', () => {
    const rects = rectsMenu(ANGLES_MENU, MESURES_MENU, largeurs);
    const bas = basDeLaCarte(ANGLES_MENU, MESURES_MENU);
    const demi = MESURES_MENU.carte.largeur / 2;
    sansChevauchement(rects, [
      { gauche: -demi, droite: demi, haut: bas - MESURES_MENU.carte.hauteur, bas },
    ]);
  });

  it('de l’air partout : disques et libellés à 8 px au moins les uns des autres et de la fiche', () => {
    const rects = rectsMenu(ANGLES_MENU, MESURES_MENU, largeurs).map(({ disque, libelle }) => ({
      disque: agrandir(disque, 4),
      libelle: agrandir(libelle, 4),
    }));
    const bas = basDeLaCarte(ANGLES_MENU, MESURES_MENU);
    const demi = MESURES_MENU.carte.largeur / 2;
    sansChevauchement(rects, [
      agrandir({ gauche: -demi, droite: demi, haut: bas - MESURES_MENU.carte.hauteur, bas }, 4),
    ]);
  });

  it('le cochon d’Inde a de la place au milieu, et la fiche est bien au-dessus', () => {
    // Retour de Fabio : les boutons chevauchaient le cochon d'Inde et la fiche.
    expect(MESURES_MENU.rayon - MESURES_MENU.bouton / 2).toBeGreaterThanOrEqual(100);
    expect(MESURES_MENU.ecart).toBeGreaterThanOrEqual(16);
    const bas = basDeLaCarte(ANGLES_MENU, MESURES_MENU);
    const plusHaut = Math.min(...ANGLES_MENU.map((a) => pointSurCercle(a, MESURES_MENU.rayon).y));
    expect(bas).toBeLessThan(plusHaut - MESURES_MENU.bouton / 2);
  });

  it.each([
    { nom: 'petit téléphone', largeur: 390, hauteur: 844 },
    { nom: 'téléphone', largeur: 412, hauteur: 915 },
    { nom: 'tablette paysage', largeur: 1024, hauteur: 768 },
  ])('tient en entier sur $nom, même autour d’un cochon au bord', ({ largeur, hauteur }) => {
    // Libellés à leur largeur réelle (comme placerMenu, qui les mesure à l'écran).
    const boite = boiteMenu(ANGLES_MENU, MESURES_MENU, largeurs);
    expect(boite.gauche + boite.droite).toBeLessThanOrEqual(largeur - 16);
    expect(boite.haut + boite.bas).toBeLessThanOrEqual(hauteur - HAUT_RESERVE - 16);
    for (const coin of [
      { x: 0, y: 0 },
      { x: largeur, y: hauteur },
      { x: -50, y: hauteur / 2 },
    ]) {
      const c = recalerDansEcran(coin, boite, { largeur, hauteur }, 8);
      expect(c.x - boite.gauche).toBeGreaterThanOrEqual(8);
      expect(c.x + boite.droite).toBeLessThanOrEqual(largeur - 8);
      expect(c.y - boite.haut).toBeGreaterThanOrEqual(8);
      expect(c.y + boite.bas).toBeLessThanOrEqual(hauteur - 8);
    }
  });
  describe('anneau resserré pour les petits téléphones', () => {
    const SERRE = { ...MESURES_MENU, rayonX: RAYON_X_MIN };

    it('au rayon minimal : cochon d’Inde à l’aise, voisins espacés, rien ne se chevauche', () => {
      expect(RAYON_X_MIN - SERRE.bouton / 2).toBeGreaterThanOrEqual(100);
      const points = ANGLES_MENU.map((a) => pointSurAnneau(a, SERRE));
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1]!;
        const b = points[i]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThanOrEqual(SERRE.bouton + 8);
      }
      const rects = rectsMenu(ANGLES_MENU, SERRE, largeurs).map(({ disque, libelle }) => ({
        disque: agrandir(disque, 4),
        libelle: agrandir(libelle, 4),
      }));
      const bas = basDeLaCarte(ANGLES_MENU, SERRE);
      const demi = SERRE.carte.largeur / 2;
      sansChevauchement(rects, [
        agrandir({ gauche: -demi, droite: demi, haut: bas - SERRE.carte.hauteur, bas }, 4),
      ]);
    });

    it.each([
      { largeur: 360, hauteur: 740 },
      { largeur: 390, hauteur: 844 },
      { largeur: 412, hauteur: 915 },
      { largeur: 768, hauteur: 1024 },
      { largeur: 1024, hauteur: 768 },
    ])(
      '$largeur px de large : disques et libellés tiennent à 8 px des bords',
      ({ largeur, hauteur }) => {
        const rayonX = rayonXPourLargeur(
          ANGLES_MENU,
          MESURES_MENU,
          largeur,
          RAYON_X_MIN,
          largeurs,
          8,
        );
        expect(rayonX).toBeGreaterThanOrEqual(RAYON_X_MIN);
        expect(rayonX).toBeLessThanOrEqual(MESURES_MENU.rayon);
        // Le rayon prévu est gardé dès qu'il tient (tablette, grands téléphones).
        if (largeur >= 412) expect(rayonX).toBe(MESURES_MENU.rayon);
        const boite = boiteMenu(ANGLES_MENU, { ...MESURES_MENU, rayonX }, largeurs);
        for (const coin of [
          { x: 0, y: 0 },
          { x: largeur, y: hauteur },
        ]) {
          const c = recalerDansEcran(coin, boite, { largeur, hauteur }, 8);
          expect(c.x - boite.gauche).toBeGreaterThanOrEqual(8);
          expect(c.x + boite.droite).toBeLessThanOrEqual(largeur - 8);
        }
      },
    );
  });
});

describe('éventail du « + »', () => {
  it('trois entrées, du haut vers la gauche, toutes au-dessus ou à gauche du « + »', () => {
    expect(POINTS_EVENTAIL).toEqual(pointsSurArc(3, RAYON_EVENTAIL, 360, 270));
    expect(POINTS_EVENTAIL[2]).toEqual({ x: -RAYON_EVENTAIL, y: 0 });
    for (const p of POINTS_EVENTAIL) {
      expect(p.x).toBeLessThanOrEqual(0);
      expect(p.y).toBeLessThanOrEqual(0);
    }
  });

  it('les disques (icônes seules, sans libellé) ne se touchent pas, ni le « + »', () => {
    const disques = [
      ...POINTS_EVENTAIL.map((p) => ({
        gauche: p.x - 32,
        droite: p.x + 32,
        haut: p.y - 32,
        bas: p.y + 32,
      })),
      { gauche: -32, droite: 32, haut: -32, bas: 32 },
    ];
    for (let a = 0; a < disques.length; a++) {
      for (let b = a + 1; b < disques.length; b++) {
        const ra = disques[a];
        const rb = disques[b];
        if (ra && rb) expect(chevauche(ra, rb), JSON.stringify({ ra, rb })).toBe(false);
      }
    }
    // Serré (pas de libellé) : deux disques voisins sont près les uns des autres,
    // mais jamais à moins de 8 px (ni à plus de 40 px).
    const centres = [{ x: 0, y: 0 }, ...POINTS_EVENTAIL];
    for (const [i, p] of POINTS_EVENTAIL.entries()) {
      const voisin = i === 0 ? centres[0] : POINTS_EVENTAIL[i - 1];
      const ecart = Math.hypot(p.x - (voisin?.x ?? 0), p.y - (voisin?.y ?? 0)) - 64;
      expect(ecart).toBeGreaterThanOrEqual(8);
      expect(ecart).toBeLessThanOrEqual(40);
    }
    // Le « + » est à 12 px du bord droit : aucun disque ne dépasse ce bord.
    for (const r of disques) expect(r.droite).toBeLessThanOrEqual(32 + 12);
  });
});

describe('placerEnEvitant (le menu ne couvre aucun contrôle fixe)', () => {
  const disposition = dispositionMenu(true);
  const angles = disposition.map((d) => d.angle);
  const largeurs = disposition.map((d) => largeur(texteBouton[d.bouton]));
  const boite = boiteMenu(angles, MESURES_MENU, largeurs);
  const pieces = piecesMenu(angles, MESURES_MENU, largeurs);
  /** Le menu posé en `c` : chaque partie dans l'écran et loin de chaque obstacle. */
  function verifier(
    c: { x: number; y: number },
    ecran: { largeur: number; hauteur: number },
    obstacles: Rect[],
  ) {
    for (const p of pieces.map((r) => decaler(r, c))) {
      expect(p.gauche).toBeGreaterThanOrEqual(0);
      expect(p.haut).toBeGreaterThanOrEqual(0);
      expect(p.droite).toBeLessThanOrEqual(ecran.largeur);
      expect(p.bas).toBeLessThanOrEqual(ecran.hauteur);
      for (const o of obstacles) expect(chevauche(p, o), JSON.stringify({ p, o })).toBe(false);
    }
  }

  it('sans obstacle, fait comme recalerDansEcran', () => {
    const ecran = { largeur: 412, hauteur: 835 };
    const voulu = { x: 380, y: 100 };
    expect(placerEnEvitant(voulu, boite, pieces, ecran, [])).toEqual(
      recalerDansEcran(voulu, boite, ecran, 8),
    );
  });

  it('ne bouge pas un menu qui ne touche rien', () => {
    const ecran = { largeur: 1024, hauteur: 688 };
    const voulu = { x: 500, y: 340 };
    expect(
      placerEnEvitant(voulu, boite, pieces, ecran, [
        { gauche: 0, droite: 60, haut: 600, bas: 688 },
      ]),
    ).toEqual(voulu);
  });

  it('Pixel 7 (412 × 915) : la fiche ne couvre pas un contrôle en haut à droite', () => {
    // Écran sous la ligne du haut (HAUT_RESERVE), obstacles dans ce repère.
    const ecran = { largeur: 412, hauteur: 915 - HAUT_RESERVE };
    const obstacles: Rect[] = [
      // Panneau en haut à droite (comme l'ancienne carte de la cabane, ou Nettoyer au focus).
      { gauche: 268, droite: 400, haut: 72 - HAUT_RESERVE, bas: 200 - HAUT_RESERVE },
      { gauche: 12, droite: 76, haut: 12 - HAUT_RESERVE, bas: 76 - HAUT_RESERVE }, // Aide de Piquou
      { gauche: 344, droite: 400, haut: 12 - HAUT_RESERVE, bas: 68 - HAUT_RESERVE }, // Réglages
      { gauche: 12, droite: 68, haut: 847 - HAUT_RESERVE, bas: 903 - HAUT_RESERVE }, // Recentrer
      { gauche: 332, droite: 400, haut: 803 - HAUT_RESERVE, bas: 887 - HAUT_RESERVE }, // « + »
    ];
    // Poupi en haut à droite de la prairie : recalé seulement dans l'écran, la fiche couvrait la cabane.
    const voulu = { x: 330, y: 260 };
    const ancien = recalerDansEcran(voulu, boite, ecran, 8);
    expect(pieces.some((p) => chevauche(decaler(p, ancien), obstacles[0]!))).toBe(true);
    const c = placerEnEvitant(voulu, boite, pieces, ecran, obstacles);
    verifier(c, ecran, obstacles);
    // Et partout dans la prairie, le menu trouve une place.
    for (let x = 0; x <= 412; x += 40)
      for (let y = 0; y <= ecran.hauteur; y += 60)
        verifier(placerEnEvitant({ x, y }, boite, pieces, ecran, obstacles), ecran, obstacles);
  });

  it('si la boîte entière ne peut pas passer, garde au moins chaque bouton et la fiche à l’écart', () => {
    const ecran = { largeur: 412, hauteur: 600 };
    // Un petit contrôle au milieu de l'écran : la boîte entière le couvre toujours.
    const obstacles: Rect[] = [{ gauche: 196, droite: 216, haut: 290, bas: 310 }];
    const c = placerEnEvitant({ x: 206, y: 300 }, boite, pieces, ecran, obstacles);
    verifier(c, ecran, obstacles);
  });
});
