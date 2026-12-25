import { useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferAttribute,
  CapsuleGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  MeshStandardMaterial,
  Object3D,
  Path,
  QuadraticBezierCurve3,
  Shape,
  TorusGeometry,
  TubeGeometry,
  CatmullRomCurve3,
  Vector2,
  Vector3,
  DoubleSide,
  type BufferGeometry,
  type Group,
  type Sprite,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { GrandObjetId } from './constructionsScene';
import { textureEnvie } from './iconesMarche';
import type { SerreEnScene } from './marcheScene';
import { GEO, boite, matBrillant } from './partage';
import type { Palette } from './palettes';

/*
 * Les grands objets (rendus OBJET-17, OBJET-20 et OBJET-23 choisis par Fabio, 25 décembre 2026) :
 * la fontaine carotte (3 × 3 cases), la grande roue (3 × 2) et la serre à champignons (2 × 2), à la
 * taille des cochons d'Inde qui s'en servent (`jeuxScene.ts`).
 *
 * Formes en code, sans modèle à télécharger. Tout ce qui ne bouge pas est fusionné en une seule
 * géométrie par objet, ses couleurs dans les sommets : un appel de dessin, une matière partagée.
 * Pas d'ombre en direct (briques du monde) : l'ombre douce au sol vient d'`ObjetPose`.
 */

type Couleurs = Palette['grandsObjets'];

/** Feutrine et bois peint : mat, couleur par sommet. Une seule matière pour les trois objets. */
const MAT_SOMMETS = new MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.9,
  metalness: 0,
});

/** Une pièce : sa forme (à elle), sa couleur, sa place. */
function piece(
  g: BufferGeometry,
  couleur: string,
  p: readonly [number, number, number] = [0, 0, 0],
  r: readonly [number, number, number] = [0, 0, 0],
  s: readonly [number, number, number] = [1, 1, 1],
): BufferGeometry {
  const o = new Object3D();
  o.position.set(...p);
  o.rotation.set(...r);
  o.scale.set(...s);
  o.updateMatrix();
  // Copie sans index : les formes extrudées n'en ont pas, et la fusion les veut toutes pareilles.
  const copie = g.index ? g.toNonIndexed() : g.clone();
  copie.deleteAttribute('uv');
  copie.applyMatrix4(o.matrix);
  peindre(copie, () => couleur);
  return copie;
}

/** Couleur de chaque sommet, selon sa hauteur. */
function peindre(g: BufferGeometry, couleurDe: (y: number) => string | Color): void {
  const pos = g.getAttribute('position');
  const t = new Float32Array(pos.count * 3);
  const c = new Color();
  for (let k = 0; k < pos.count; k++) c.set(couleurDe(pos.getY(k))).toArray(t, k * 3);
  g.setAttribute('color', new BufferAttribute(t, 3));
}

function fusion(pieces: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(pieces);
  for (const p of pieces) p.dispose();
  if (!g) throw new Error('Grands objets : formes incompatibles');
  g.computeBoundingSphere();
  return g;
}

/** Une géométrie construite une seule fois par palette, partagée par toutes les scènes. */
function parPalette<T>(faire: (c: Couleurs) => T): (c: Couleurs) => T {
  const faites = new WeakMap<Couleurs, T>();
  return (c) => {
    let g = faites.get(c);
    if (!g) faites.set(c, (g = faire(c)));
    return g;
  };
}

const profil = (points: readonly (readonly [number, number])[], segments = 48) =>
  new LatheGeometry(
    points.map(([r, y]) => new Vector2(r, y)),
    segments,
  );

/** Un tube dodu le long de points (arches, jets d'eau). */
const tube = (points: Vector3[], rayon: number, segments = 28) =>
  new TubeGeometry(new CatmullRomCurve3(points), segments, rayon, 10, false);

interface PropsObjet {
  palette: Palette;
  immobile: boolean;
}
type EnAction = RefObject<Map<string, number>> | undefined;

/** Le jeu en cours sur cet objet : son sens (±1), ou 0. Les places au bord ne comptent pas. */
function actionDe(enAction: EnAction, id: GrandObjetId): number {
  if (!enAction) return 0;
  for (const [cle, sens] of enAction.current) {
    if (cle.startsWith(`${id}@`) && !cle.endsWith('@bord')) return sens;
  }
  return 0;
}

/* ============================================================================
 * Fontaine carotte (OBJET-17)
 * ========================================================================== */

/** Niveau de l'eau, et rayon du bassin. */
const EAU = { y: 0.38, rayon: 1.1 } as const;
/** Les jets partent du haut de la carotte et retombent à cette distance du centre. */
const JETS = [0, 1, 2, 3].map((k) => {
  const a = Math.PI / 4 + (k * Math.PI) / 2;
  const [x, z] = [Math.cos(a), Math.sin(a)];
  return new QuadraticBezierCurve3(
    new Vector3(x * 0.06, 1.56, z * 0.06),
    new Vector3(x * 0.62, 2.36, z * 0.62),
    new Vector3(x * 0.64, EAU.y, z * 0.64),
  );
});

const formeFontaine = parPalette((c) => {
  const pieces: BufferGeometry[] = [
    // Socle bombé, puis gros bord rond ; l'intérieur descend sous l'eau.
    piece(
      profil([
        [0, 0],
        [1.18, 0],
        [1.27, 0.04],
        [1.31, 0.14],
        [1.27, 0.25],
        [1.2, 0.32],
      ]),
      c.pierre,
    ),
    piece(new TorusGeometry(1.23, 0.19, 16, 56), c.pierreClaire, [0, 0.42, 0], [Math.PI / 2, 0, 0]),
    // Pied à deux étages.
    piece(new CylinderGeometry(0.27, 0.31, 0.4, 32), c.pierre, [0, 0.4, 0]),
    piece(new TorusGeometry(0.25, 0.09, 12, 32), c.pierreClaire, [0, 0.62, 0], [Math.PI / 2, 0, 0]),
    piece(new CylinderGeometry(0.27, 0.27, 0.16, 32), c.pierreClaire, [0, 0.63, 0]),
    // La carotte de pierre, pointe en bas.
    piece(
      profil(
        [
          [0, 0.68],
          [0.09, 0.71],
          [0.15, 0.85],
          [0.2, 1.05],
          [0.235, 1.25],
          [0.22, 1.38],
          [0.13, 1.46],
          [0, 1.48],
        ],
        32,
      ),
      c.carotte,
    ),
  ];
  // Ses petites rides, puis ses fanes en pétales.
  for (const [y, r, a] of [
    [0.88, 0.158, 0.4],
    [1.04, 0.195, 2.6],
    [1.2, 0.222, 4.4],
    [1.12, 0.21, 0.9],
  ] as const) {
    pieces.push(
      piece(
        new TorusGeometry(r, 0.014, 6, 16, 1.3),
        c.carotteFoncee,
        [0, y, 0],
        [Math.PI / 2, 0, a],
      ),
    );
  }
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * Math.PI * 2;
    pieces.push(
      piece(
        new CapsuleGeometry(0.05, 0.12, 6, 12),
        c.carotte,
        [Math.cos(a) * 0.1, 1.53, Math.sin(a) * 0.1],
        [Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7],
      ),
    );
  }
  return fusion(pieces);
});

/** L'eau : le disque du bassin, les quatre jets et le bouillon là où ils retombent. */
const formeEau = parPalette((c) => {
  const pieces = [
    piece(new CircleGeometry(EAU.rayon, 48), c.eau, [0, EAU.y, 0], [-Math.PI / 2, 0, 0]),
  ];
  for (const jet of JETS) {
    pieces.push(piece(new TubeGeometry(jet, 26, 0.055, 10, false), c.eau));
    const { x, z } = jet.v2;
    pieces.push(
      piece(
        new TorusGeometry(0.12, 0.022, 8, 24),
        c.eauClaire,
        [x, EAU.y + 0.01, z],
        [Math.PI / 2, 0, 0],
      ),
      piece(
        new TorusGeometry(0.2, 0.012, 6, 28),
        c.eauClaire,
        [x, EAU.y + 0.005, z],
        [Math.PI / 2, 0, 0],
      ),
    );
  }
  return fusion(pieces);
});

const MAT_EAU = new MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0 });
const PERLES_PAR_JET = 3;
const GOUTTES_BAIN = 10;
const NB_GOUTTES = JETS.length * PERLES_PAR_JET + GOUTTES_BAIN;

/** Perles claires qui filent dans les jets, et gerbe de gouttes quand un cochon d'Inde se baigne. */
function Gouttes({
  palette,
  immobile,
  enAction,
}: PropsObjet & { enAction: EnAction }): JSX.Element {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  const temps = useRef(0);
  const gerbe = useRef(0);
  const p = useMemo(() => new Vector3(), []);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (!immobile) temps.current += Math.min(dt, 0.1);
    const t = temps.current;
    let n = 0;
    const poser = (taille: number) => {
      o.position.copy(p);
      o.scale.setScalar(taille);
      o.updateMatrix();
      m.setMatrixAt(n++, o.matrix);
    };
    JETS.forEach((jet, k) => {
      for (let q = 0; q < PERLES_PAR_JET; q++) {
        const u = (t * 0.55 + q / PERLES_PAR_JET + k * 0.13) % 1;
        jet.getPoint(u, p);
        poser(0.15 * Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.05)) ** 0.5 || 0.0001);
      }
    });
    // La gerbe suit le bain (elle s'éteint en douceur, jamais en mouvement réduit).
    const voulu = !immobile && actionDe(enAction, 'fontaine') !== 0 ? 1 : 0;
    gerbe.current += (voulu - gerbe.current) * (1 - Math.exp(-dt * 4));
    for (let k = 0; k < GOUTTES_BAIN; k++) {
      const u = (t * 0.9 + k * 0.37) % 1;
      const a = k * 2.4;
      const d = 0.45 + 0.55 * u;
      p.set(Math.cos(a) * d, EAU.y + 1.9 * u * (1 - u) * (0.7 + (k % 3) * 0.2), Math.sin(a) * d);
      poser(Math.max(0.0001, gerbe.current * 0.11 * (1 - 0.4 * u)));
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[GEO.bille, matBrillant(palette.grandsObjets.eauClaire), NB_GOUTTES]}
      frustumCulled={false}
      raycast={() => null}
    />
  );
}

function Fontaine({ palette, immobile, enAction }: PropsObjet & { enAction: EnAction }) {
  const c = palette.grandsObjets;
  return (
    <>
      <mesh geometry={formeFontaine(c)} material={MAT_SOMMETS} receiveShadow />
      <mesh geometry={formeEau(c)} material={MAT_EAU} receiveShadow />
      <Gouttes palette={palette} immobile={immobile} enAction={enAction} />
    </>
  );
}

/* ============================================================================
 * Grande roue (OBJET-20)
 * ========================================================================== */

/** Centre du tambour, rayon de la piste, demi-profondeur. */
const ROUE = { y: 1.42, piste: 1.06, coque: 1.17, demi: 0.68 } as const;

/** Un cylindre ouvert vu de l'intérieur (faces et normales retournées), couché selon z. */
function pisteInterieure(rayon: number, long: number): BufferGeometry {
  const g = new CylinderGeometry(rayon, rayon, long, 56, 1, true).toNonIndexed();
  g.applyMatrix4(new Matrix4().makeScale(-1, 1, 1));
  const normales = g.getAttribute('normal');
  for (let k = 0; k < normales.count; k++) {
    normales.setXYZ(k, -normales.getX(k), -normales.getY(k), -normales.getZ(k));
  }
  return g;
}

/** Ce qui reste fixe : la coque, ses deux bords dodus, le socle, les fanions. */
const formeRoueFixe = parPalette((c) => {
  const { y, coque, demi } = ROUE;
  const couche = [Math.PI / 2, 0, 0] as const;
  const pieces: BufferGeometry[] = [
    piece(new CylinderGeometry(coque, coque, demi * 2, 56, 1, true), c.bois, [0, y, 0], couche),
    piece(new TorusGeometry(1.14, 0.13, 16, 60), c.boisClair, [0, y, demi]),
    piece(new TorusGeometry(1.14, 0.12, 16, 60), c.boisClair, [0, y, -demi]),
    piece(new CircleGeometry(coque, 48), c.bois, [0, y, -demi - 0.02], [0, Math.PI, 0]),
    // Moyeu derrière et socle : un cadre arrondi et deux pieds penchés.
    piece(GEO.bille, c.boisFonce, [0, y, -demi - 0.03], [0, 0, 0], [0.4, 0.4, 0.2]),
    piece(new CapsuleGeometry(0.1, 2.2, 8, 16), c.bois, [0, 0.1, 0.86], [0, 0, Math.PI / 2]),
    piece(new CapsuleGeometry(0.1, 2.2, 8, 16), c.bois, [0, 0.1, -0.86], [0, 0, Math.PI / 2]),
  ];
  for (const cote of [-1, 1]) {
    pieces.push(
      piece(new CapsuleGeometry(0.1, 1.72, 8, 16), c.bois, [cote * 1.1, 0.1, 0], couche),
      piece(
        new CapsuleGeometry(0.1, 1.35, 8, 16),
        c.boisFonce,
        [cote * 0.52, 0.74, -0.86],
        [0, 0, cote * 0.72],
      ),
    );
  }
  // Trois fanions à queue d'aronde sur le bord de devant.
  const fanion = new Shape();
  fanion.moveTo(-0.1, 0);
  fanion.lineTo(0.1, 0);
  fanion.lineTo(0.1, -0.32);
  fanion.lineTo(0, -0.23);
  fanion.lineTo(-0.1, -0.32);
  fanion.closePath();
  const forme = new ExtrudeGeometry(fanion, {
    depth: 0.02,
    bevelEnabled: true,
    bevelSize: 0.015,
    bevelThickness: 0.015,
    bevelSegments: 2,
  });
  c.fanions.forEach((couleur, k) => {
    const a = (k - 1) * 0.36;
    pieces.push(
      piece(
        forme,
        couleur,
        [Math.sin(a) * 1.2, y + Math.cos(a) * 1.2, demi + 0.12],
        [-0.08, 0, -a * 0.6],
      ),
    );
  });
  return fusion(pieces);
});

/** Ce qui tourne (centré sur l'axe) : la piste, ses taquets, le fond et ses rayons. */
const formeRoueMobile = parPalette((c) => {
  const { piste, demi } = ROUE;
  const pieces: BufferGeometry[] = [
    piece(pisteInterieure(piste, demi * 2), c.piste, [0, 0, 0], [Math.PI / 2, 0, 0]),
    piece(new CircleGeometry(piste, 48), c.bois, [0, 0, -demi + 0.03]),
    piece(GEO.bille, c.boisClair, [0, 0, -demi + 0.05], [0, 0, 0], [0.42, 0.42, 0.18]),
  ];
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    pieces.push(
      piece(
        boite(0.1, 0.045, demi * 1.9, 0.02, 2),
        c.boisClair,
        [Math.cos(a) * (piste - 0.015), Math.sin(a) * (piste - 0.015), 0],
        [0, 0, a + Math.PI / 2],
      ),
    );
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    pieces.push(
      piece(
        GEO.bille,
        c.boisFonce,
        [Math.cos(a) * 0.62, Math.sin(a) * 0.62, -demi + 0.03],
        [0, 0, 0],
        [0.17, 0.17, 0.08],
      ),
    );
  }
  return fusion(pieces);
});

/** Vitesse de la roue quand un cochon d'Inde court dedans (rad/s), et sa douceur à changer. */
const TOURNE = { vitesse: 2.6, douceur: 2.5 } as const;

function GrandeRoue({ palette, immobile, enAction }: PropsObjet & { enAction: EnAction }) {
  const c = palette.grandsObjets;
  const mobile = useRef<Group>(null);
  const vitesse = useRef(0);
  useFrame((_, delta) => {
    if (!mobile.current || immobile) return;
    const dt = Math.min(delta, 0.1);
    // Il court vers la droite (sens 1) : le bas du tambour file vers la gauche.
    const visee = -actionDe(enAction, 'grandeRoue') * TOURNE.vitesse;
    vitesse.current += (visee - vitesse.current) * (1 - Math.exp(-dt * TOURNE.douceur));
    mobile.current.rotation.z += vitesse.current * dt;
  });
  return (
    <>
      <mesh geometry={formeRoueFixe(c)} material={MAT_SOMMETS} receiveShadow />
      <group ref={mobile} name="roue-mobile" position={[0, ROUE.y, 0]}>
        <mesh geometry={formeRoueMobile(c)} material={MAT_SOMMETS} receiveShadow />
      </group>
    </>
  );
}

/* ============================================================================
 * Serre à champignons (OBJET-23)
 * ========================================================================== */

/** Berceau : demi-largeur, hauteur des côtés droits, arches du fond à l'avant. */
const SERRE_3D = { demi: 0.86, droit: 0.5, fond: -0.88, milieu: -0.14, avant: 0.6 } as const;
const PORTE = { demi: 0.36, droit: 0.42 } as const;

/** Le contour d'une arche (côtés droits et demi-cercle), de la gauche à la droite. */
function contour(demi: number, droit: number, n = 18): [number, number][] {
  const points: [number, number][] = [
    [-demi, 0.05],
    [-demi, droit * 0.5],
  ];
  for (let k = 0; k <= n; k++) {
    const a = Math.PI - (k / n) * Math.PI;
    points.push([Math.cos(a) * demi, droit + Math.sin(a) * demi]);
  }
  points.push([demi, droit * 0.5], [demi, 0.05]);
  return points;
}
const arche = (demi: number, droit: number, rayon: number) =>
  tube(
    contour(demi, droit).map(([x, y]) => new Vector3(x, y, 0)),
    rayon,
    48,
  );

const formeSerre = parPalette((c) => {
  const { demi, droit, fond, milieu, avant } = SERRE_3D;
  const long = avant - fond;
  const centre = (avant + fond) / 2;
  const enZ = [Math.PI / 2, 0, 0] as const;
  const enX = [0, 0, Math.PI / 2] as const;
  const barre = (l: number, r = 0.06) => new CapsuleGeometry(r, l, 6, 12);
  const pieces: BufferGeometry[] = [
    // Terreau, bombé et sombre.
    piece(boite(demi * 2, 0.16, long, 0.07, 3), c.terreau, [0, 0.08, centre]),
    ...[fond, milieu, avant].map((z) => piece(arche(demi, droit, 0.075), c.bois, [0, 0, z])),
    // Seuils et longerons.
    piece(barre(demi * 2 - 0.1, 0.07), c.bois, [0, 0.08, fond], enX),
    piece(
      barre(demi - PORTE.demi - 0.1, 0.07),
      c.bois,
      [-(demi + PORTE.demi) / 2, 0.08, avant],
      enX,
    ),
    piece(
      barre(demi - PORTE.demi - 0.1, 0.07),
      c.bois,
      [(demi + PORTE.demi) / 2, 0.08, avant],
      enX,
    ),
    // L'encadrement de la porte ronde, un montant au-dessus et une traverse de chaque côté.
    piece(arche(PORTE.demi, PORTE.droit, 0.07), c.boisClair, [0, 0, avant + 0.02]),
    piece(barre(droit + demi - PORTE.droit - PORTE.demi - 0.12, 0.05), c.bois, [0, 1.07, avant]),
    piece(barre(demi - PORTE.demi - 0.14, 0.05), c.bois, [-0.61, 0.52, avant], enX),
    piece(barre(demi - PORTE.demi - 0.14, 0.05), c.bois, [0.61, 0.52, avant], enX),
  ];
  for (const cote of [-1, 1]) {
    pieces.push(
      piece(barre(long, 0.07), c.bois, [cote * demi, 0.08, centre], enZ),
      piece(barre(long, 0.055), c.boisClair, [cote * demi, droit, centre], enZ),
      piece(
        barre(long, 0.055),
        c.boisClair,
        [cote * demi * Math.cos(Math.PI / 3.4), droit + demi * Math.sin(Math.PI / 3.4), centre],
        enZ,
      ),
    );
  }
  // La petite porte en bois, grande ouverte contre la façade, et son bouton rose.
  const porte = new Shape();
  const l = PORTE.demi * 2 - 0.1;
  porte.moveTo(0, 0.06);
  porte.lineTo(l, 0.06);
  porte.lineTo(l, PORTE.droit);
  porte.absarc(l / 2, PORTE.droit, l / 2, 0, Math.PI, false);
  porte.closePath();
  const battant = new ExtrudeGeometry(porte, {
    depth: 0.05,
    bevelEnabled: true,
    bevelSize: 0.02,
    bevelThickness: 0.02,
    bevelSegments: 3,
    curveSegments: 20,
  });
  const ouverture = -Math.PI * 0.84;
  const gond = [-PORTE.demi, 0, avant + 0.1] as const;
  pieces.push(
    piece(battant, c.boisClair, gond, [0, ouverture, 0]),
    piece(
      GEO.bille,
      c.bouton,
      [
        gond[0] + Math.cos(ouverture) * (l - 0.1),
        0.42,
        gond[2] - Math.sin(ouverture) * (l - 0.1) + 0.05,
      ],
      [0, 0, 0],
      [0.1, 0.1, 0.1],
    ),
  );
  battant.dispose();
  return fusion(pieces);
});

/** Les vitres laiteuses : le berceau, le fond, et la façade percée de sa porte. */
const formeVitres = (() => {
  let faite: BufferGeometry | null = null;
  return () => {
    if (faite) return faite;
    const { demi, droit, fond, avant } = SERRE_3D;
    const bord = contour(demi - 0.01, droit);
    // Berceau : le contour tiré du fond à l'avant.
    const positions: number[] = [];
    for (let k = 0; k + 1 < bord.length; k++) {
      const [xa, ya] = bord[k]!;
      const [xb, yb] = bord[k + 1]!;
      positions.push(xa, ya, avant, xb, yb, avant, xb, yb, fond);
      positions.push(xa, ya, avant, xb, yb, fond, xa, ya, fond);
    }
    const berceau = new CircleGeometry(1, 3).toNonIndexed();
    berceau.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
    berceau.deleteAttribute('uv');
    berceau.computeVertexNormals();
    const plaque = (percee: boolean) => {
      const s = new Shape(bord.map(([x, y]) => new Vector2(x, y)));
      if (percee) {
        const trou = new Path(contour(PORTE.demi, PORTE.droit).map(([x, y]) => new Vector2(x, y)));
        s.holes.push(trou);
      }
      const g = new ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: false });
      g.deleteAttribute('uv');
      return g;
    };
    faite = fusion([
      berceau,
      plaque(false).translate(0, 0, fond),
      plaque(true).translate(0, 0, avant - 0.01),
    ]);
    return faite;
  };
})();

const vitres = new Map<string, MeshStandardMaterial>();
function matVitre(couleur: string): MeshStandardMaterial {
  let m = vitres.get(couleur);
  if (!m) {
    m = new MeshStandardMaterial({
      color: couleur,
      roughness: 0.35,
      metalness: 0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: DoubleSide,
    });
    vitres.set(couleur, m);
  }
  return m;
}

/** Un champignon exotique (hauteur 1) : pied dodu, chapeau corail au sommet, violet au bord. */
const formeChampignon = parPalette((c) => {
  const chapeau = profil(
    [
      [0, 0.5],
      [0.3, 0.47],
      [0.44, 0.47],
      [0.49, 0.54],
      [0.47, 0.65],
      [0.37, 0.82],
      [0.2, 0.94],
      [0, 0.98],
    ],
    36,
  ).toNonIndexed();
  chapeau.deleteAttribute('uv');
  const [haut, bas] = [new Color(c.chapeau[0]), new Color(c.chapeau[1])];
  const melange = new Color();
  peindre(chapeau, (y) => {
    const u = Math.min(1, Math.max(0, (y - 0.52) / 0.36));
    return melange.copy(bas).lerp(haut, u * u * (3 - 2 * u));
  });
  const pieces = [
    piece(
      profil(
        [
          [0, 0],
          [0.17, 0.01],
          [0.21, 0.1],
          [0.16, 0.3],
          [0.15, 0.52],
        ],
        24,
      ),
      c.pied,
    ),
    chapeau,
  ];
  for (const [a, r, y, t] of [
    [0.3, 0.33, 0.86, 0.15],
    [1.7, 0.44, 0.71, 0.13],
    [2.9, 0.3, 0.88, 0.12],
    [4.1, 0.43, 0.73, 0.15],
    [5.3, 0.38, 0.81, 0.12],
    [0, 0, 0.98, 0.13],
  ] as const) {
    pieces.push(
      piece(GEO.bille, c.pied, [Math.cos(a) * r, y, Math.sin(a) * r], [0, 0, 0], [t, t * 0.7, t]),
    );
  }
  return fusion(pieces);
});

/** Les trois places du terreau : x, z, taille d'un champignon prêt, quart de tour. */
const PLACES_CHAMPIGNON = [
  [0.12, -0.42, 0.98, 0.4],
  [-0.5, -0.02, 0.74, 2.1],
  [0.44, 0.16, 0.66, 4],
] as const;
/** Taille d'une pousse qui sort à peine de terre, et juste avant d'être prête (fraction). */
const POUSSE = { debut: 0.22, fin: 0.72 } as const;
const TAILLE_BULLE = 0.78;

/**
 * Taille (fraction) du champignon de la place n° `n` : entier s'il est prêt, en train de pousser
 * pour le suivant, simple bouton pour les autres.
 */
export function tailleChampignon(serre: SerreEnScene | null, n: number): number {
  if (!serre) return POUSSE.debut;
  if (n < serre.prets) return 1;
  if (n > serre.prets) return POUSSE.debut;
  return POUSSE.debut + (POUSSE.fin - POUSSE.debut) * serre.pousse;
}

function Serre({
  palette,
  immobile,
  serre,
  bulle: avecBulle,
}: PropsObjet & { serre: SerreEnScene | null; bulle: boolean }) {
  const c = palette.grandsObjets;
  const bulle = useRef<Sprite>(null);
  const plants = useRef<(Group | null)[]>([]);
  useFrame(({ clock }, dt) => {
    // Les champignons grandissent (et repartent de rien après la cueillette) en douceur.
    PLACES_CHAMPIGNON.forEach(([, , taille], n) => {
      const g = plants.current[n];
      if (!g) return;
      const voulue = taille * tailleChampignon(serre, n);
      const k = immobile ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * 5);
      g.scale.setScalar(g.scale.x + (voulue - g.scale.x) * k);
    });
    if (bulle.current && !immobile) {
      bulle.current.position.y = 1.95 + 0.05 * Math.sin(clock.elapsedTime * 1.8);
    }
  });
  return (
    <>
      <mesh geometry={formeSerre(c)} material={MAT_SOMMETS} receiveShadow />
      {PLACES_CHAMPIGNON.map(([x, z, taille, angle], n) => (
        <group
          key={n}
          ref={(g) => {
            plants.current[n] = g;
          }}
          position={[x, 0.14, z]}
          rotation={[0, angle, 0]}
          scale={taille * POUSSE.debut}
        >
          <mesh geometry={formeChampignon(c)} material={MAT_SOMMETS} />
        </group>
      ))}
      <mesh geometry={formeVitres()} material={matVitre(c.vitre)} renderOrder={1} />
      {avecBulle && serre && serre.prets > 0 && (
        <sprite
          ref={bulle}
          name="bulle-serre"
          position={[0, 1.95, 0]}
          scale={[TAILLE_BULLE, TAILLE_BULLE, 1]}
          renderOrder={2}
        >
          <spriteMaterial
            map={textureEnvie('champignons-exotiques', palette)}
            transparent
            depthWrite={false}
            toneMapped={false}
          />
        </sprite>
      )}
    </>
  );
}

/** Un grand objet à la rotation 0 (il regarde vers +z), centré sur son emprise, posé à y = 0. */
export function GrandObjet({
  id,
  palette,
  immobile,
  serre,
  enAction,
  bulle = true,
}: PropsObjet & {
  id: GrandObjetId;
  serre: SerreEnScene | null;
  /** Serre : la bulle « prêt » (la vignette du catalogue s'en passe). */
  bulle?: boolean;
  enAction?: EnAction;
}): JSX.Element {
  if (id === 'fontaine') {
    return <Fontaine palette={palette} immobile={immobile} enAction={enAction} />;
  }
  if (id === 'grandeRoue') {
    return <GrandeRoue palette={palette} immobile={immobile} enAction={enAction} />;
  }
  return <Serre palette={palette} immobile={immobile} serre={serre} bulle={bulle} />;
}
