import { useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CapsuleGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
} from 'three';
import { MAT_SOMMETS, fusion, parPalette, piece, profil, tube } from './formesFusion';
import { MEUBLE, type AllureMeuble } from './culturesPlan';
import { GEO, boite } from './partage';
import type { Palette } from './palettes';

/*
 * Les allures améliorées (dessins choisis par Fabio, 28 décembre 2026) : le meuble du garde-manger
 * (allures 2 à 5), l'abreuvoir et la mangeoire (allures 3 à 5). Formes en code, fusionnées : un
 * appel de dessin par objet, un de plus pour ce qui tourne (roue à eau, ailes du moulin). Chacun
 * garde l'emprise de l'objet d'avant (rien ne bouge dans les fermes) et grandit en hauteur. Pas
 * d'ombre en direct : l'ombre douce au sol vient d'`ObjetPose` ou des cultures.
 */

type Couleurs = Palette['ameliorations'];
type V3 = readonly [number, number, number];
type Pieces = BufferGeometry[];

const COUCHE_X: V3 = [0, 0, Math.PI / 2];
const COUCHE_Z: V3 = [Math.PI / 2, 0, 0];
/** Petite boule légère (granulés). */
const PERLE = new SphereGeometry(0.5, 8, 6);
/** Un brin de foin. */
const BRIN = new CylinderGeometry(0.014, 0.01, 0.2, 4);

const planche = (l: number, h: number, p: number, c: string, a: V3, r?: V3, rayon = 0.05) =>
  piece(boite(l, h, p, rayon, 3), c, a, r);
/** Barre ronde de longueur totale `l`. */
const barre = (rayon: number, l: number, c: string, a: V3, r?: V3) =>
  piece(new CapsuleGeometry(rayon, Math.max(0.01, l - 2 * rayon), 5, 12), c, a, r);
const boule = (c: string, a: V3, s: V3, r?: V3) => piece(GEO.bille, c, a, r, s);

/** Des granulés éparpillés sur un rectangle (toujours les mêmes). */
function granules(c: Couleurs, n: number, a: V3, l: number, p: number, haut = 0): Pieces {
  return Array.from({ length: n }, (_, k) => {
    const u = (k * 0.618) % 1;
    const v = (k * 0.381 + 0.17 * (k % 3)) % 1;
    const w = (k * 0.27) % 1;
    return piece(
      PERLE,
      c.granules[k % c.granules.length]!,
      [a[0] + (u - 0.5) * l, a[1] + w * haut, a[2] + (v - 0.5) * p],
      [0, k, 0],
      [0.1, 0.075, 0.085],
    );
  });
}

/** Un tas de foin : une boule dodue couverte de brins couchés dans tous les sens. */
function foin(c: Couleurs, a: V3, l: number, h: number, p: number): Pieces {
  const n = Math.min(90, Math.round(40 + 90 * l * Math.max(h, p)));
  return [
    boule(c.foin, a, [l * 0.94, h * 0.9, p * 0.94]),
    ...Array.from({ length: n }, (_, k) => {
      // Des points bien répartis sur la moitié du tas qu'on voit (dessus et devant).
      const y = 1 - (1.25 * (k + 0.5)) / n;
      const t = k * 2.4;
      const r = Math.sqrt(1 - y * y);
      return piece(
        BRIN,
        k % 3 === 0 ? c.foin : k % 3 === 1 ? c.foinClair : c.foinFonce,
        [a[0] + (Math.cos(t) * r * l) / 2, a[1] + (y * h) / 2, a[2] + (Math.sin(t) * r * p) / 2],
        [Math.PI / 2 - 0.5 * y + ((k * 7) % 5) * 0.12, t * 1.7, ((k * 3) % 7) * 0.12 - 0.36],
      );
    }),
  ];
}

/** Une carotte couchée, fanes comprises, et une feuille de salade. */
const carotte = (c: Couleurs, a: V3, tourne: number, k = 1): Pieces => [
  piece(GEO.cone, c.carotte, a, [Math.PI / 2, 0, tourne], [0.11 * k, 0.26 * k, 0.11 * k]),
  boule(
    c.feuille,
    [a[0] + Math.sin(tourne) * 0.15 * k, a[1] + 0.01, a[2] - Math.cos(tourne) * 0.15 * k],
    [0.1 * k, 0.06 * k, 0.1 * k],
  ),
];

/** Un store à rayures : toile penchée vers l'avant, bord en festons. */
function store(
  c: Couleurs,
  couleur: string,
  { l, p, y, z, n = 7 }: { l: number; p: number; y: number; z: number; n?: number },
): Pieces {
  const w = l / n;
  const pente = 0.42;
  const feston = new Shape();
  feston.moveTo(-w / 2, 0.06);
  feston.lineTo(w / 2, 0.06);
  feston.lineTo(w / 2, -0.12);
  feston.absarc(0, -0.12, w / 2, 0, -Math.PI, true);
  feston.closePath();
  const bord = new ExtrudeGeometry(feston, {
    depth: 0.03,
    bevelEnabled: true,
    bevelSize: 0.01,
    bevelThickness: 0.015,
    bevelSegments: 2,
    curveSegments: 10,
  });
  const avant = (p / 2) * Math.cos(pente);
  const chute = (p / 2) * Math.sin(pente);
  const pieces = Array.from({ length: n }, (_, k) => {
    const x = (k + 0.5) * w - l / 2;
    const teinte = k % 2 === 0 ? couleur : c.creme;
    return [
      planche(w + 0.004, 0.07, p, teinte, [x, y, z], [pente, 0, 0], 0.03),
      piece(bord, teinte, [x, y - chute - 0.03, z + avant - 0.02]),
    ];
  }).flat();
  bord.dispose();
  return pieces;
}

/** Un toit bombé (tranche d'arche) de largeur `l`, posé sur `y`, profond de `p`. */
function toitBombe(c: string, l: number, haut: number, y: number, p: number): BufferGeometry {
  const s = new Shape();
  const e = 0.13;
  s.moveTo(-l / 2, 0);
  s.bezierCurveTo(-l / 2, haut * 0.75, -l / 4, haut, 0, haut);
  s.bezierCurveTo(l / 4, haut, l / 2, haut * 0.75, l / 2, 0);
  s.lineTo(l / 2 - e, -0.02);
  s.bezierCurveTo(l / 2 - e, haut * 0.55, l / 4 - e / 2, haut - e, 0, haut - e);
  s.bezierCurveTo(-l / 4 + e / 2, haut - e, -l / 2 + e, haut * 0.55, -l / 2 + e, -0.02);
  s.closePath();
  const g = new ExtrudeGeometry(s, {
    depth: p - 0.1,
    bevelEnabled: true,
    bevelSize: 0.05,
    bevelThickness: 0.05,
    bevelSegments: 4,
    curveSegments: 16,
  });
  const r = piece(g, c, [0, y, -p / 2 + 0.05]);
  g.dispose();
  return r;
}

/** Une plaque découpée dans le plan (x, y), épaisse de `e`. */
function decoupe(s: Shape, e: number, c: string, a: V3, r?: V3): BufferGeometry {
  const g = new ExtrudeGeometry(s, {
    depth: e,
    bevelEnabled: true,
    bevelSize: 0.025,
    bevelThickness: 0.025,
    bevelSegments: 3,
    curveSegments: 16,
  });
  const p = piece(g, c, a, r);
  g.dispose();
  return p;
}

/** Une porte ronde ou une niche : arche pleine de demi-largeur `d`, côtés droits `droit`. */
function arche(d: number, droit: number): Shape {
  const s = new Shape();
  s.moveTo(-d, 0);
  s.lineTo(d, 0);
  s.lineTo(d, droit);
  s.absarc(0, droit, d, 0, Math.PI, false);
  s.closePath();
  return s;
}
const contourArche = (c: string, d: number, droit: number, rayon: number, a: V3) => {
  const points = [new Vector3(-d, 0, 0), new Vector3(-d, droit * 0.6, 0)];
  for (let k = 0; k <= 10; k++) {
    const t = Math.PI - (k / 10) * Math.PI;
    points.push(new Vector3(Math.cos(t) * d, droit + Math.sin(t) * d, 0));
  }
  points.push(new Vector3(d, droit * 0.6, 0), new Vector3(d, 0, 0));
  return piece(tube(points, rayon, 32), c, a);
};

/* ============================================================================
 * Garde-manger : le meuble (ce qu'il range est dessiné avec les cultures)
 * ========================================================================== */

/** 2 : le buffet et son étagère à fronton. */
function meuble2(c: Couleurs): Pieces {
  const m = MEUBLE[2];
  const [bas, haut, dessus] = m.etageres;
  const l = m.largeur;
  const p = m.profondeur;
  const fronton = new Shape();
  fronton.moveTo(-l / 2 + 0.06, 0);
  fronton.lineTo(l / 2 - 0.06, 0);
  fronton.lineTo(l / 2 - 0.06, 0.12);
  fronton.bezierCurveTo(l / 4, 0.14, l / 5, 0.38, 0, 0.38);
  fronton.bezierCurveTo(-l / 5, 0.38, -l / 4, 0.14, -l / 2 + 0.06, 0.12);
  fronton.closePath();
  return [
    planche(l - 0.04, dessus!, 0.07, c.creux, [0, dessus! / 2, -p / 2 + 0.05]),
    decoupe(fronton, 0.05, c.boisClair, [0, dessus! - 0.02, -p / 2 + 0.03]),
    ...[-1, 1].flatMap((s) => [
      planche(0.13, haut!, p, c.bois, [s * (l / 2 - 0.06), haut! / 2, 0]),
      planche(0.12, dessus! - haut! + 0.16, 0.38, c.bois, [
        s * (l / 2 - 0.08),
        (haut! + dessus!) / 2 + 0.05,
        -p / 2 + 0.21,
      ]),
    ]),
    planche(l - 0.02, bas!, p + 0.02, c.boisFonce, [0, bas! / 2, 0.01]),
    planche(l + 0.08, 0.1, p + 0.06, c.boisClair, [0, haut! - 0.05, 0]),
    planche(l - 0.1, 0.08, 0.4, c.boisClair, [0, dessus! - 0.04, -p / 2 + 0.21]),
    planche(0.08, haut! - bas!, p - 0.1, c.bois, [0, (bas! + haut!) / 2, -0.03]),
  ];
}

/** 3 : la haute armoire au toit bombé, portes ouvertes, guirlande de carottes. */
function meuble3(c: Couleurs): Pieces {
  const m = MEUBLE[3];
  const { largeur: l, profondeur: p, hauteur: h } = m;
  const dos = -p / 2 + 0.05;
  const battant = (x: number, y: number, haut: number, angle: number, bord: number): Pieces => {
    const large = 0.42;
    const dx = Math.cos(angle) * (large / 2) * bord;
    const dz = Math.sin(angle) * (large / 2);
    return [
      planche(large, haut, 0.07, c.boisClair, [x + dx, y, p / 2 + dz], [0, -angle * bord, 0]),
      boule(
        c.boisFonce,
        [x + dx * 1.7, y + haut * 0.1, p / 2 + dz * 1.7 + 0.03],
        [0.07, 0.07, 0.07],
      ),
    ];
  };
  return [
    planche(l - 0.04, h - 0.1, 0.07, c.creux, [0, h / 2, dos]),
    ...[-1, 1].map((s) => planche(0.13, h, p, c.bois, [s * (l / 2 - 0.06), h / 2, 0])),
    ...m.etageres.map((y, k) =>
      planche(l - 0.06, k === 0 ? y : 0.08, p, k === 0 ? c.boisFonce : c.boisClair, [
        0,
        k === 0 ? y / 2 : y - 0.04,
        0,
      ]),
    ),
    planche(l + 0.02, 0.1, p + 0.04, c.boisClair, [0, h - 0.02, 0]),
    toitBombe(c.tuile, l + 0.3, 0.42, h + 0.02, p + 0.22),
    decoupe(arche(l / 2 - 0.12, 0.02), 0.02, c.bois, [0, h, p / 2 - 0.05]),
    ...battant(-l / 2 + 0.03, 0.4, 0.56, 0.5, -1),
    ...battant(l / 2 - 0.03, 0.4, 0.56, 0.5, 1),
    // La guirlande de carottes, pendue au côté droit.
    barre(0.025, 0.2, c.boisFonce, [l / 2 + 0.07, h - 0.22, 0.12], COUCHE_X),
    ...[0, 1, 2, 3].flatMap((k) => {
      const y = h - 0.36 - k * 0.13;
      const x = l / 2 + 0.13 + (k % 2) * 0.06;
      const z = 0.1 + (k % 2) * 0.08;
      return [
        piece(GEO.cone, c.carotte, [x, y - 0.1, z], [Math.PI, 0, 0.15], [0.13, 0.28, 0.13]),
        boule(c.feuille, [x, y + 0.05, z], [0.09, 0.11, 0.09]),
      ];
    }),
  ];
}

/** 4 : le kiosque : store à rayures, tiroirs, tonneau de granulés. */
function meuble4(c: Couleurs): Pieces {
  const m = MEUBLE[4];
  const { largeur: l, profondeur: p, hauteur: h, etageres } = m;
  const x0 = m.decale;
  const [comptoir, tablette] = etageres as readonly [number, number];
  const tiroir = (x: number, y: number, w: number, haut: number, z: number): Pieces => [
    planche(w, haut, 0.06, c.boisClair, [x, y, z]),
    barre(0.025, 0.13, c.creme, [x, y, z + 0.045], COUCHE_X),
  ];
  const w3 = (l - 0.2) / 3;
  return [
    // Le comptoir et ses deux rangées de tiroirs.
    planche(l, comptoir - 0.04, p, c.bois, [x0, comptoir / 2, 0]),
    planche(l + 0.1, 0.09, p + 0.1, c.boisClair, [x0, comptoir - 0.045, 0.01]),
    ...[-1, 0, 1].flatMap((k) => tiroir(x0 + k * (w3 + 0.02), comptoir - 0.23, w3, 0.2, p / 2)),
    ...[-1, 1].flatMap((k) => tiroir(x0 + k * 0.29, comptoir - 0.48, 0.54, 0.22, p / 2)),
    // Le rayon du haut, porté par quatre poteaux, avec ses petits tiroirs.
    ...[-1, 1].flatMap((sx) => [
      barre(0.05, h - 0.1, c.bois, [x0 + sx * (l / 2 - 0.05), h / 2 + 0.05, -p / 2 + 0.06]),
      barre(0.045, h - 0.25, c.bois, [x0 + sx * (l / 2 - 0.05), h / 2, p / 2 - 0.05]),
    ]),
    planche(l - 0.06, h - comptoir - 0.05, 0.05, c.creux, [
      x0,
      (h + comptoir) / 2 - 0.05,
      -p / 2 + 0.05,
    ]),
    planche(l, 0.2, p * 0.6, c.bois, [x0, tablette - 0.14, -p * 0.17]),
    planche(l + 0.02, 0.07, p * 0.68, c.boisClair, [x0, tablette - 0.035, -p * 0.14]),
    ...[-1, 0, 1].flatMap((k) =>
      tiroir(x0 + k * (w3 + 0.02), tablette - 0.15, w3 - 0.02, 0.14, p * 0.13),
    ),
    ...store(c, c.vert, { l: l + 0.24, p: p + 0.36, y: h + 0.12, z: 0.06 }),
    // Le tonneau de granulés, à gauche.
    piece(
      profil(
        [
          [0, 0],
          [0.2, 0],
          [0.245, 0.24],
          [0.2, 0.5],
          [0.16, 0.5],
          [0.15, 0.44],
          [0, 0.44],
        ],
        24,
      ),
      c.boisFonce,
      [-0.77, 0, 0.12],
    ),
    ...[0.13, 0.37].map((y) =>
      piece(new TorusGeometry(0.235, 0.022, 6, 24), c.creme, [-0.77, y, 0.12], COUCHE_Z),
    ),
    ...granules(c, 16, [-0.77, 0.47, 0.12], 0.22, 0.22, 0.04),
  ];
}

/** 5 : la tour des récoltes : toit pointu, carotte dorée, balcon, échelle, poulie. */
function meuble5(c: Couleurs): Pieces {
  const m = MEUBLE[5];
  const h = m.hauteur;
  const r = m.largeur / 2;
  const z0 = -0.06;
  const niche = m.etageres[0]!;
  const balcon = 1.24;
  return [
    piece(
      profil([
        [0, 0],
        [r + 0.02, 0],
        [r + 0.03, 0.08],
        [r - 0.02, 0.5],
        [r - 0.06, 1.1],
        [r - 0.08, h],
        [0, h],
      ]),
      c.creme,
      [0, 0, z0],
    ),
    piece(new TorusGeometry(r, 0.05, 8, 40), c.bois, [0, 0.06, z0], COUCHE_Z),
    piece(new TorusGeometry(r - 0.03, 0.045, 8, 40), c.bois, [0, balcon - 0.04, z0], COUCHE_Z),
    // Le toit pointu et sa carotte dorée.
    piece(
      profil([
        [0, h - 0.06],
        [r + 0.1, h - 0.08],
        [r + 0.16, h - 0.02],
        [r + 0.12, h + 0.08],
        [r * 0.55, h + 0.42],
        [0.09, h + 0.72],
        [0, h + 0.75],
      ]),
      c.tuile,
      [0, 0, z0],
    ),
    barre(0.022, 0.5, c.or, [0, h + 0.86, z0]),
    barre(0.018, 0.42, c.or, [0, h + 0.88, z0], COUCHE_X),
    piece(GEO.cone, c.or, [-0.24, h + 0.88, z0], COUCHE_X, [0.1, 0.12, 0.1]),
    piece(GEO.cone, c.or, [-0.09, h + 1.1, z0], COUCHE_X, [0.19, 0.42, 0.19]),
    boule(c.or, [0.11, h + 1.1, z0], [0.17, 0.19, 0.19]),
    ...[-0.5, 0, 0.5].map((a) =>
      barre(0.03, 0.2, c.or, [0.24, h + 1.1 + a * 0.12, z0], [0, 0, Math.PI / 2 + a]),
    ),
    // La grande niche ronde où l'on range, et la lucarne du balcon.
    decoupe(arche(0.36, 0.42), 0.1, c.creux, [0, niche, r - 0.16]),
    contourArche(c.bois, 0.38, 0.42, 0.05, [0, niche - 0.02, r - 0.02]),
    planche(0.86, niche, 0.32, c.boisFonce, [0, niche / 2, r - 0.06]),
    planche(0.74, 0.06, 0.24, c.boisClair, [0, m.etageres[1]! - 0.03, r - 0.06]),
    decoupe(arche(0.1, 0.1), 0.06, c.creux, [0, balcon + 0.12, r - 0.14]),
    contourArche(c.bois, 0.11, 0.1, 0.03, [0, balcon + 0.11, r - 0.06]),
    // Le balcon, ses barreaux et ses deux sacs.
    planche(0.92, 0.07, 0.34, c.boisClair, [0, balcon, r + 0.02]),
    barre(0.03, 0.92, c.bois, [0, balcon + 0.24, r + 0.17], COUCHE_X),
    ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) =>
      barre(0.02, 0.22, c.bois, [x, balcon + 0.13, r + 0.17]),
    ),
    ...[-0.26, 0.26].flatMap((x) => [
      boule(c.toile, [x, balcon + 0.16, r + 0.03], [0.26, 0.26, 0.2]),
      boule(c.toile, [x, balcon + 0.31, r + 0.03], [0.11, 0.09, 0.1]),
    ]),
    // L'échelle, à gauche.
    ...[-0.13, 0.13].map((dx) =>
      barre(0.03, 1.28, c.boisClair, [-0.62 + dx, 0.6, r - 0.02], [-0.22, 0, -0.14]),
    ),
    ...[0.18, 0.38, 0.58, 0.78, 0.98].map((y) =>
      barre(0.022, 0.3, c.bois, [-0.7 + y * 0.14, y, r + 0.1 - y * 0.22], COUCHE_X),
    ),
    // La poulie et son panier, à droite.
    barre(0.035, 0.42, c.bois, [r + 0.1, 1.62, z0 + 0.16], COUCHE_X),
    piece(new TorusGeometry(0.075, 0.03, 8, 18), c.boisFonce, [r + 0.24, 1.55, z0 + 0.16]),
    barre(0.012, 0.75, c.toile, [r + 0.24, 1.2, z0 + 0.16]),
    piece(GEO.pot, c.boisFonce, [r + 0.24, 0.8, z0 + 0.16], undefined, [0.3, 0.16, 0.3]),
    ...granules(c, 9, [r + 0.24, 0.88, z0 + 0.16], 0.16, 0.16, 0.03),
    // Un sac au pied de la tour.
    boule(c.toile, [r + 0.2, 0.15, r - 0.16], [0.32, 0.32, 0.3]),
    piece(new TorusGeometry(0.09, 0.035, 8, 18), c.toile, [r + 0.2, 0.32, r - 0.16], COUCHE_Z),
    ...granules(c, 6, [r + 0.2, 0.33, r - 0.16], 0.1, 0.1),
  ];
}

const formesMeubles: Record<AllureMeuble, (c: Couleurs) => BufferGeometry> = {
  2: parPalette((c: Couleurs) => fusion(meuble2(c))),
  3: parPalette((c: Couleurs) => fusion(meuble3(c))),
  4: parPalette((c: Couleurs) => fusion(meuble4(c))),
  5: parPalette((c: Couleurs) => fusion(meuble5(c))),
};

/** Le meuble du garde-manger (allures 2 à 5), ouvert vers +z, centré sur ses 2 × 1 cases. */
export function MeubleGardeManger({
  allure,
  palette,
}: {
  allure: AllureMeuble;
  palette: Palette;
}): JSX.Element {
  return (
    <mesh
      name={`meuble-${allure}`}
      geometry={formesMeubles[allure](palette.ameliorations)}
      material={MAT_SOMMETS}
      receiveShadow
      raycast={() => null}
    />
  );
}

/* ============================================================================
 * Abreuvoir (1 × 1 case, on boit devant, vers +z)
 * ========================================================================== */

/** 3 : deux bouteilles sous un toit rond, une auge pour deux. */
function eau3(c: Couleurs): Pieces {
  return [
    planche(0.84, 1.1, 0.12, c.boisFonce, [0, 0.7, -0.3]),
    // Le toit : gros coussin de bois.
    piece(GEO.galet, c.boisClair, [0, 1.36, -0.06], undefined, [1.12, 0.36, 0.72]),
    ...[-0.22, 0.22].flatMap((x) => [
      piece(boite(0.38, 0.52, 0.36, 0.13, 5), c.bleu, [x, 0.94, -0.06]),
      piece(boite(0.29, 0.31, 0.06, 0.06, 3), c.bleuClair, [x, 0.95, 0.115]),
      piece(boite(0.26, 0.2, 0.06, 0.05, 3), c.eau, [x, 0.9, 0.125]),
      boule(c.creme, [x + 0.06, 0.93, 0.16], [0.045, 0.045, 0.02]),
      boule(c.creme, [x + 0.02, 0.88, 0.16], [0.03, 0.03, 0.02]),
      piece(new CylinderGeometry(0.075, 0.09, 0.08, 16), c.metal, [x, 0.66, 0]),
      barre(0.028, 0.2, c.metal, [x, 0.56, 0.03], [-0.25, 0, 0]),
    ]),
    ...auge(c, 0.94, 0.46, 0.1, [0, 0.12, 0.12], c.eau),
    ...[-0.32, 0.32].map((x) => planche(0.16, 0.14, 0.36, c.boisFonce, [x, 0.07, 0.08])),
  ];
}

/** Une auge en bois à bord dodu, pleine de `plein`, posée en `a`. */
function auge(
  c: Couleurs,
  l: number,
  p: number,
  bord: number,
  a: V3,
  plein: string,
  haut = 0.26,
): Pieces {
  const y = a[1] + haut;
  return [
    planche(l, haut, p, c.bois, [a[0], a[1] + haut / 2, a[2]], undefined, 0.09),
    ...[-1, 1].flatMap((s) => [
      barre(bord / 2, l, c.boisClair, [a[0], y, a[2] + s * (p / 2 - bord / 2)], COUCHE_X),
      barre(bord / 2, p, c.boisClair, [a[0] + s * (l / 2 - bord / 2), y, a[2]], COUCHE_Z),
    ]),
    planche(l - bord, 0.03, p - bord, plein, [a[0], y + 0.005, a[2]], undefined, 0.01),
  ];
}

/** Rigole : une gouttière en bois le long de points, l'eau dedans. */
function rigole(bois: string, eau: string, points: V3[], rayon: number): Pieces {
  const p = points.map((q) => new Vector3(...q));
  const dessus = points.map(([x, y, z]) => new Vector3(x, y + rayon * 0.5, z));
  return [piece(tube(p, rayon, 32), bois), piece(tube(dessus, rayon * 0.72, 32), eau)];
}

const ROUE_EAU = { x: 0.2, y: 0.6, z: -0.06, rayon: 0.31, large: 0.2 } as const;

/** 4 : la tour, la rigole et le bassin rond (la roue tourne à part). */
function eau4(c: Couleurs): Pieces {
  const w = ROUE_EAU;
  return [
    planche(0.46, 1.42, 0.14, c.bois, [w.x, 0.71, -0.4]),
    ...[-1, 1].map((s) => planche(0.09, 1.5, 0.2, c.boisClair, [w.x + s * 0.22, 0.75, -0.38])),
    // Le bec, et l'eau qui tombe sur la roue.
    planche(0.28, 0.08, 0.3, c.boisClair, [w.x, 1.2, -0.26], [0.25, 0, 0]),
    planche(0.18, 0.05, 0.32, c.eau, [w.x, 1.25, -0.24], [0.25, 0, 0], 0.02),
    barre(0.07, 0.36, c.eau, [w.x, 1.07, -0.08]),
    // Les montants de la roue.
    ...[-1, 1].map((s) =>
      planche(0.08, 0.66, 0.16, c.boisClair, [w.x + s * (w.large / 2 + 0.09), 0.33, w.z]),
    ),
    // La rigole descend par la gauche.
    ...rigole(
      c.boisClair,
      c.eau,
      [
        [0.0, 0.86, -0.36],
        [-0.26, 0.82, -0.34],
        [-0.36, 0.72, -0.12],
        [-0.3, 0.58, 0.12],
        [-0.12, 0.42, 0.26],
      ],
      0.11,
    ),
    barre(0.05, 0.8, c.bois, [-0.36, 0.38, -0.22]),
    boule(c.bleuClair, [-0.09, 0.36, 0.28], [0.2, 0.12, 0.2]),
    // Le bassin.
    piece(
      profil([
        [0, 0],
        [0.33, 0],
        [0.37, 0.06],
        [0.37, 0.28],
        [0.33, 0.34],
        [0.28, 0.32],
        [0.27, 0.27],
        [0, 0.27],
      ]),
      c.bois,
      [0, 0, 0.24],
    ),
    piece(new TorusGeometry(0.325, 0.045, 10, 36), c.boisClair, [0, 0.31, 0.24], COUCHE_Z),
    piece(new CylinderGeometry(0.29, 0.29, 0.02, 32), c.eau, [0, 0.29, 0.24]),
    piece(new TorusGeometry(0.14, 0.012, 6, 24), c.bleuClair, [-0.08, 0.305, 0.27], COUCHE_Z),
  ];
}

/** La roue à eau, centrée sur son axe (couché selon x). */
const formeRoue = parPalette((c: Couleurs) => {
  const { rayon, large } = ROUE_EAU;
  const versX: V3 = [0, Math.PI / 2, 0];
  return fusion([
    ...[-1, 1].map((s) =>
      piece(
        new TorusGeometry(rayon - 0.03, 0.035, 8, 30),
        c.boisFonce,
        [(s * large) / 2, 0, 0],
        versX,
      ),
    ),
    barre(0.05, large + 0.28, c.boisClair, [0, 0, 0], COUCHE_X),
    ...Array.from({ length: 8 }, (_, k) => {
      const a = (k / 8) * Math.PI * 2;
      return planche(
        large,
        0.03,
        0.2,
        c.bois,
        [0, Math.sin(a) * (rayon - 0.08), -Math.cos(a) * (rayon - 0.08)],
        [a, 0, 0],
        0.01,
      );
    }),
    ...[0, 1, 2].map((k) =>
      barre(0.02, rayon * 1.9, c.boisFonce, [0, 0, 0], [(k * Math.PI) / 3, 0, 0]),
    ),
  ]);
});

/** 5 : le château d'eau et son toboggan. */
function eau5(c: Couleurs): Pieces {
  const z0 = -0.16;
  const [r, bas, haut] = [0.37, 0.98, 1.72];
  return [
    ...[
      [-1, -1],
      [1, -1],
      [-1, 0.75],
      [1, 0.75],
    ].flatMap(([sx, sz]) => [
      barre(
        0.055,
        1.0,
        c.bois,
        [sx! * 0.33, 0.47, z0 + sz! * 0.27],
        [sz! * 0.12 * -1, 0, sx! * 0.12],
      ),
    ]),
    barre(0.035, 0.62, c.boisFonce, [0, 0.55, z0 - 0.26], COUCHE_X),
    ...[-1, 1].map((s) => barre(0.035, 0.46, c.boisFonce, [s * 0.33, 0.55, z0], COUCHE_Z)),
    piece(new CylinderGeometry(r + 0.07, r + 0.05, 0.12, 40), c.boisClair, [0, bas - 0.04, z0]),
    piece(new CylinderGeometry(r, r + 0.02, haut - bas, 40), c.bleu, [0, (bas + haut) / 2, z0]),
    // Le toit en champignon et la goutte dorée.
    piece(
      profil([
        [0, haut - 0.03],
        [r + 0.06, haut - 0.03],
        [r + 0.1, haut + 0.04],
        [r + 0.03, haut + 0.16],
        [r * 0.6, haut + 0.3],
        [0, haut + 0.36],
      ]),
      c.tuile,
      [0, 0, z0],
    ),
    piece(
      profil(
        [
          [0, 0],
          [0.09, 0.02],
          [0.125, 0.1],
          [0.1, 0.19],
          [0.04, 0.3],
          [0, 0.38],
        ],
        24,
      ),
      c.or,
      [0, haut + 0.32, z0],
    ),
    // Le toboggan qui tourne jusqu'au bassin.
    ...rigole(
      c.bleu,
      c.eau,
      [
        [0.3, 1.24, z0 + 0.12],
        [0.47, 1.16, z0 + 0.22],
        [0.5, 0.96, 0.22],
        [0.36, 0.74, 0.36],
        [0.14, 0.54, 0.34],
        [0.06, 0.38, 0.27],
      ],
      0.1,
    ),
    // Le bassin de pierre crème.
    piece(
      profil([
        [0, 0],
        [0.32, 0],
        [0.36, 0.05],
        [0.34, 0.2],
        [0, 0.2],
      ]),
      c.pierre,
      [0, 0, 0.24],
    ),
    piece(new TorusGeometry(0.33, 0.06, 12, 36), c.pierre, [0, 0.2, 0.24], COUCHE_Z),
    piece(new CylinderGeometry(0.29, 0.29, 0.03, 32), c.eau, [0, 0.21, 0.24]),
    boule(c.bleuClair, [0.05, 0.24, 0.26], [0.18, 0.1, 0.18]),
    ...[-0.9, 0.15, 1.2].map((a) =>
      piece(
        new TorusGeometry(0.06, 0.02, 6, 14, Math.PI),
        c.metal,
        [Math.sin(a - 0.15) * 0.29, 0.25, 0.24 + Math.cos(a - 0.15) * 0.29],
        [0, a + Math.PI / 2, 0],
      ),
    ),
  ];
}

/* ============================================================================
 * Mangeoire (2 × 1 cases, on mange devant et derrière)
 * ========================================================================== */

/** 3 : l'auge, le râtelier plein de foin et le toit. */
function repas3(c: Couleurs): Pieces {
  const haut = 1.42;
  return [
    ...auge(c, 1.76, 0.78, 0.12, [0, 0, 0], c.creux, 0.36),
    ...granules(c, 34, [-0.42, 0.4, 0.17], 0.66, 0.3, 0.03),
    ...foin(c, [0.42, 0.4, 0.16], 0.72, 0.2, 0.36),
    ...carotte(c, [-0.3, 0.46, 0.2], 0.9),
    ...carotte(c, [-0.02, 0.45, 0.22], -0.7),
    boule(c.feuille, [-0.62, 0.45, 0.2], [0.2, 0.07, 0.15], [0.2, 0.4, 0]),
    // Le râtelier : arche de barreaux, foin derrière.
    ...foin(c, [0, 0.62, -0.18], 1.3, 0.46, 0.26),
    contourArche(c.boisClair, 0.68, 0.06, 0.04, [0, 0.36, -0.02]),
    ...[-0.45, -0.22, 0, 0.22, 0.45].map((x) => {
      const y = 0.42 + Math.sqrt(0.68 ** 2 - x ** 2);
      return barre(0.026, y - 0.36, c.boisClair, [x, (y + 0.36) / 2, -0.02]);
    }),
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) => barre(0.055, haut, c.bois, [sx * 0.79, haut / 2, sz * 0.27])),
    ),
    // Deux pans de feutrine.
    planche(1.98, 0.13, 0.62, c.tuile, [0, haut + 0.07, 0.24], [0.5, 0, 0], 0.06),
    planche(1.98, 0.13, 0.62, c.tuile, [0, haut + 0.07, -0.24], [-0.5, 0, 0], 0.06),
    barre(0.075, 1.98, c.tuileFoncee, [0, haut + 0.22, 0], COUCHE_X),
  ];
}

/** 4 : le distributeur : réservoir à hublot, goulotte, store, râtelier sur le côté. */
function repas4(c: Couleurs): Pieces {
  const haut = 1.76;
  return [
    ...auge(c, 1.5, 0.8, 0.12, [0.12, 0, 0], c.creux, 0.3),
    ...granules(c, 40, [0.12, 0.33, 0.22], 1.2, 0.26, 0.04),
    // Le gros réservoir rond.
    planche(0.8, 0.3, 0.5, c.boisFonce, [0.12, 0.42, -0.1]),
    piece(boite(1.12, 0.98, 0.62, 0.3, 8), c.bois, [0.12, 1.0, -0.08]),
    piece(boite(0.84, 0.5, 0.08, 0.16, 6), c.boisClair, [0.12, 1.06, 0.22]),
    piece(boite(0.72, 0.38, 0.06, 0.12, 6), c.creme, [0.12, 1.06, 0.25]),
    ...granules(c, 46, [0.12, 0.92, 0.275], 0.6, 0.02, 0.22),
    // La goulotte, les granulés en cascade.
    decoupe(arche(0.13, 0.16), 0.05, c.creux, [0.12, 0.44, 0.2]),
    contourArche(c.boisClair, 0.15, 0.17, 0.045, [0.12, 0.42, 0.26]),
    ...granules(c, 16, [0.12, 0.44, 0.3], 0.16, 0.06, 0.2),
    ...granules(c, 14, [0.12, 0.38, 0.33], 0.3, 0.16, 0.06),
    // Les poteaux et le store.
    ...[-1, 1].flatMap((sx) =>
      [-1, 1].map((sz) =>
        barre(0.05, haut, c.boisClair, [0.12 + sx * 0.66, haut / 2 + 0.02, -0.02 + sz * 0.3]),
      ),
    ),
    ...store(c, c.orange, { l: 1.62, p: 0.8, y: haut + 0.1, z: -0.06 }).map((g) =>
      g.translate(0.12, 0, 0),
    ),
    // Le râtelier, à gauche.
    ...foin(c, [-0.76, 0.84, 0.02], 0.24, 0.6, 0.46),
    ...[0.6, 0.94].map((y) =>
      barre(0.028, 0.56, c.boisFonce, [-0.78 - (y - 0.6) * 0.32, y, 0.02], COUCHE_Z),
    ),
    ...[-0.24, 0, 0.24].map((z) =>
      barre(0.026, 0.62, c.boisFonce, [-0.8, 0.74, 0.02 + z], [0, 0, 0.3]),
    ),
  ];
}

const MOULIN = { y: 1.72, z: 0.4, aile: 0.82 } as const;

/** 5 : le grand moulin (les ailes tournent à part) : porte pleine de foin, bancs garnis. */
function repas5(c: Couleurs): Pieces {
  const h = 1.62;
  return [
    piece(
      profil([
        [0, 0],
        [0.47, 0],
        [0.48, 0.06],
        [0.4, 0.8],
        [0.34, h],
        [0, h],
      ]),
      c.bois,
      [0, 0, -0.04],
    ),
    piece(
      profil([
        [0, h - 0.05],
        [0.4, h - 0.05],
        [0.44, h + 0.02],
        [0.42, h + 0.16],
        [0.28, h + 0.36],
        [0, h + 0.44],
      ]),
      c.tuile,
      [0, 0, -0.04],
    ),
    barre(0.05, 0.3, c.boisFonce, [0, MOULIN.y, 0.28], COUCHE_Z),
    // Quelques briques.
    ...(
      [
        [0.14, 0.98, 0.33],
        [0.24, 0.89, 0.3],
        [0.06, 0.88, 0.355],
        [-0.22, 0.62, 0.34],
        [-0.3, 0.52, 0.31],
        [0.32, 0.56, 0.3],
        [-0.14, 1.24, 0.29],
      ] as const
    ).map(([x, y, z]) => planche(0.15, 0.08, 0.07, c.tuile, [x, y, z], [-0.1, x * 2, 0], 0.03)),
    // La porte ronde et le foin qui en sort.
    decoupe(arche(0.19, 0.2), 0.06, c.creux, [0, 0.02, 0.36]),
    contourArche(c.tuileFoncee, 0.21, 0.2, 0.055, [0, 0, 0.42]),
    ...foin(c, [0, 0.12, 0.44], 0.36, 0.32, 0.36),
    // Un banc garni de chaque côté.
    ...[-1, 1].flatMap((s) => [
      ...auge(c, 0.52, 0.86, 0.09, [s * 0.68, 0.16, 0], c.foin, 0.16),
      ...[-0.3, 0.3].map((z) => barre(0.045, 0.24, c.boisFonce, [s * 0.8, 0.12, z])),
      ...foin(c, [s * 0.68, 0.34, -0.2], 0.36, 0.16, 0.34),
      ...carotte(c, [s * 0.66, 0.39, 0.12], s * 0.8),
      ...carotte(c, [s * 0.78, 0.38, 0.24], s * 0.3),
      boule(c.feuille, [s * 0.6, 0.37, 0.28], [0.2, 0.08, 0.16], [0.2, s, 0]),
      ...granules(c, 8, [s * 0.7, 0.35, 0.02], 0.3, 0.16),
    ]),
  ];
}

/** Les quatre ailes de toile, centrées sur leur axe. */
const formeAiles = parPalette((c: Couleurs) => {
  const l = MOULIN.aile;
  return fusion([
    piece(GEO.bille, c.boisClair, [0, 0, 0.05], undefined, [0.18, 0.18, 0.14]),
    ...[0, 1, 2, 3].flatMap((k) => {
      const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
      const vers = (d: number, cote: number): V3 => [
        Math.cos(a) * d - Math.sin(a) * cote,
        Math.sin(a) * d + Math.cos(a) * cote,
        0,
      ];
      const r: V3 = [0, 0, a - Math.PI / 2];
      return [
        barre(0.03, l, c.boisClair, vers(l / 2, 0), r),
        planche(0.26, l * 0.64, 0.045, c.boisClair, vers(l * 0.62, 0.11), r, 0.04),
        planche(0.2, l * 0.57, 0.06, c.creme, vers(l * 0.62, 0.115), r, 0.04),
      ];
    }),
  ]);
});

/* ============================================================================
 * Les composants
 * ========================================================================== */

/** Une allure en code de l'abreuvoir ou de la mangeoire (avant : le modèle d'origine). */
export type AllureCode = 3 | 4 | 5;

const FORMES: Record<
  'abreuvoir' | 'mangeoire',
  Record<AllureCode, (c: Couleurs) => BufferGeometry>
> = {
  abreuvoir: {
    3: parPalette((c: Couleurs) => fusion(eau3(c))),
    4: parPalette((c: Couleurs) => fusion(eau4(c))),
    5: parPalette((c: Couleurs) => fusion(eau5(c))),
  },
  mangeoire: {
    3: parPalette((c: Couleurs) => fusion(repas3(c))),
    4: parPalette((c: Couleurs) => fusion(repas4(c))),
    5: parPalette((c: Couleurs) => fusion(repas5(c))),
  },
};

/** Ce qui tourne doucement : la roue à eau, les ailes du moulin (arrêtés en mouvement réduit). */
function Tourne({
  forme,
  position,
  axe,
  vitesse,
  immobile,
}: {
  forme: BufferGeometry;
  position: V3;
  axe: 'x' | 'z';
  vitesse: number;
  immobile: boolean;
}) {
  const ref = useRef<Group>(null);
  useFrame((_, dt) => {
    if (ref.current && !immobile) ref.current.rotation[axe] += vitesse * Math.min(dt, 0.1);
  });
  return (
    <group ref={ref} position={[...position]}>
      <mesh geometry={forme} material={MAT_SOMMETS} />
    </group>
  );
}

/** L'abreuvoir ou la mangeoire amélioré, à la rotation 0 (« avant » vers +z), posé à y = 0. */
export function ObjetAmeliore({
  objet,
  allure,
  palette,
  immobile = false,
}: {
  objet: 'abreuvoir' | 'mangeoire';
  allure: AllureCode;
  palette: Palette;
  immobile?: boolean;
}): JSX.Element {
  const c = palette.ameliorations;
  return (
    <>
      <mesh geometry={FORMES[objet][allure](c)} material={MAT_SOMMETS} receiveShadow />
      {objet === 'abreuvoir' && allure === 4 && (
        <Tourne
          forme={formeRoue(c)}
          position={[ROUE_EAU.x, ROUE_EAU.y, ROUE_EAU.z]}
          axe="x"
          vitesse={1.1}
          immobile={immobile}
        />
      )}
      {objet === 'mangeoire' && allure === 5 && (
        <Tourne
          forme={formeAiles(c)}
          position={[0, MOULIN.y, MOULIN.z]}
          axe="z"
          vitesse={-0.45}
          immobile={immobile}
        />
      )}
    </>
  );
}
