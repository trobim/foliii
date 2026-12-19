import { useEffect, useMemo, useRef, type JSX, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture,
  CapsuleGeometry,
  Color,
  MeshBasicMaterial,
  Shape,
  ShapeGeometry,
  Euler,
  Matrix4,
  Mesh,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Intersection,
  type Raycaster,
  type Sprite,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TEXTES_CACHE_CACHE, type ObjetId, type TypeId } from '@foliii/content';
import type { PartieCacheCache } from '@foliii/game-core';
import { unitesParPixel } from './BarreSante';
import { CochonModele } from './CochonModele';
import { DUREE_JOIE, ECHELLE_COCHON, SEUIL_GLISSE, poseJoie } from './CochonPromeneur';
import {
  BOTTE,
  DUREE_JAILLIT,
  MAX_EMPREINTES,
  RANGEMENT_BOTTES,
  VIE_BRIN,
  brin,
  cachettesEnScene,
  echelleBotte,
  empreintes,
  hache,
  momentPouf,
  opaciteEmpreinte,
  poseBout,
  poseCourse,
  poseJaillit,
  poseSortie,
  ressort,
  secousse,
  traceCourse,
  type CachetteEnScene,
  type Empreinte,
  type EtatCacheCacheScene,
  type Limites,
  type Point,
  type TraceCourse,
} from './cacheCacheScene';
import { GEO, MAT_INVISIBLE, OmbreDouce, boite, mat, matOmbreDouce, matPelage } from './partage';
import type { Palette } from './palettes';
import type { SecoussesObjets } from './Placement3D';
import type { Positions } from './voisins';

/**
 * Ce que l'interface donne à la Prairie pendant une partie de cache-cache (prop `cacheCache`) :
 * la partie de game-core, l'état du mini-jeu (`useCacheCache(...).etat`) et le toucher d'une
 * cachette (`useCacheCache(...).toucher`). `chocolat` : l'id du cochon d'Inde qui se cache
 * (« chocolat » par défaut).
 */
export interface CacheCacheEnScene {
  partie: PartieCacheCache;
  etat: EtatCacheCacheScene;
  onToucher: (index: number) => void;
  chocolat?: string | undefined;
}

export interface CacheCache3DProps {
  partie: PartieCacheCache;
  etat: EtatCacheCacheScene;
  /** Toucher la cachette `index` pendant la recherche (jamais une cachette déjà fouillée). */
  onToucher: (index: number) => void;
  palette: Palette;
  /** Côté de la grille de la ferme (`tailleGrille(ferme)`). */
  taille: number;
  /** Hauteur du modèle de la cabane affichée (`cabaneLocale(niveau).hauteur`). */
  hauteurCabane?: number | undefined;
  /** Ligne de la clôture (`planDe(...).cloture`) : Chocolat sort toujours dans l'enclos. */
  limites?: Limites | undefined;
  /** Cases prises (clés « i,j », bottes comprises) : Chocolat les contourne en courant. */
  obstacles: ReadonlySet<string>;
  /** Positions des cochons d'Inde de la ferme : Chocolat part de là où elle était. */
  positions?: RefObject<Positions> | undefined;
  /** Chocolat : son id (graine de sa robe) et sa race. */
  chocolat: { id: string; type?: TypeId | undefined };
  /** Les objets posés qui tremblent (lus par `ObjetPose`, ContexteSecousses). */
  secousses?: RefObject<SecoussesObjets> | undefined;
  mouvementReduit?: boolean | undefined;
  /** Appelé une fois par course (démo) avec le point d'où part Chocolat : cadrage de la démo. */
  onDepart?: ((depart: Point) => void) | undefined;
}

/** Les zones de toucher des cachettes passent devant tout le reste (cochons, nid, cabane…). */
const PRIORITE = 1000;
function raycastPrioritaire(this: Mesh, r: Raycaster, hits: Intersection[]): void {
  const n = hits.length;
  Mesh.prototype.raycast.call(this, r, hits);
  for (let k = n; k < hits.length; k++) hits[k]!.distance -= PRIORITE;
}

/** Brins de paille en vol en même temps, au plus (gerbes de la fin et « pouf » des bottes). */
const MAX_BRINS = 120;
/** Brins d'une gerbe : jaillissement de Chocolat, « pouf » d'une botte. */
const BRINS_JAILLIT = 40;
const BRINS_POUF = 7;

interface Gerbe {
  x: number;
  y: number;
  z: number;
  debut: number;
  force: number;
  nombre: number;
  graine: number;
}

/** Géométries propres au cache-cache (libérées au démontage). */
function creerGeometries() {
  const { largeur: l, hauteur: h, rayon } = BOTTE;
  const corps = boite(l, h, l, rayon, 5)
    .clone()
    .translate(0, h / 2, 0);
  // Ficelle corail en croix : deux bandes à peine plus grandes que la botte, qui l'entourent.
  const bande = boite(l + 0.035, h + 0.03, 0.075, 0.037, 3);
  const ficelle =
    mergeGeometries([
      bande.clone().translate(0, h / 2, 0),
      bande
        .clone()
        .rotateY(Math.PI / 2)
        .translate(0, h / 2, 0),
    ]) ?? corps.clone();
  // Quelques brins qui dépassent du dessus (hasard fixe : toujours les mêmes).
  const brins: BufferGeometry[] = [];
  for (let k = 0; k < 9; k++) {
    const a = hache(k, 21) * Math.PI * 2;
    const d = 0.12 + hache(k, 22) * 0.2;
    brins.push(
      new CapsuleGeometry(0.022, 0.15, 3, 6)
        .rotateZ((hache(k, 23) - 0.5) * 1.6)
        .rotateY(a)
        .translate(Math.cos(a) * d, h + 0.03, Math.sin(a) * d),
    );
  }
  const touffes = mergeGeometries(brins) ?? corps.clone();
  for (const b of brins) b.dispose();
  // Trace de patte : un coussinet et trois doigts, tout plats.
  const morceaux = [
    new SphereGeometry(0.5, 12, 6).scale(0.12, 0.02, 0.13).translate(0, 0, -0.02),
    new SphereGeometry(0.5, 10, 5).scale(0.05, 0.02, 0.055).translate(-0.06, 0, 0.07),
    new SphereGeometry(0.5, 10, 5).scale(0.05, 0.02, 0.055).translate(0, 0, 0.095),
    new SphereGeometry(0.5, 10, 5).scale(0.05, 0.02, 0.055).translate(0.06, 0, 0.07),
  ];
  const patte = mergeGeometries(morceaux) ?? morceaux[0]!.clone();
  for (const m of morceaux) m.dispose();
  const brin = new CapsuleGeometry(0.02, 0.12, 3, 6);
  return { corps, ficelle, touffes, patte, brin };
}

/** Multiplicateur de couleur (instanceColor) qui fait passer d'une couleur de palette à une autre. */
function versCouleur(de: string, vers: string): Color {
  const a = new Color(de);
  const b = new Color(vers);
  return new Color(b.r / Math.max(a.r, 1e-3), b.g / Math.max(a.g, 1e-3), b.b / Math.max(a.b, 1e-3));
}

/** Bulle de texte dessinée (crème, liseré blanc, texte brun, petite queue en bas). */
function textureBulle(texte: string, palette: Palette): CanvasTexture {
  const l = 320;
  const h = 150;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const m = palette.marche;
  if (ctx) {
    const corps = () => {
      ctx.beginPath();
      ctx.roundRect(14, 12, l - 28, h - 52, 46);
      ctx.moveTo(l / 2 - 22, h - 42);
      ctx.lineTo(l / 2, h - 14);
      ctx.lineTo(l / 2 + 22, h - 42);
      ctx.closePath();
    };
    ctx.fillStyle = m.bulleOmbre;
    ctx.save();
    ctx.translate(0, 6);
    corps();
    ctx.fill();
    ctx.restore();
    corps();
    ctx.fillStyle = m.bulleBord;
    ctx.fill();
    ctx.save();
    ctx.translate(l / 2, (h - 40) / 2);
    ctx.scale(0.94, 0.88);
    ctx.translate(-l / 2, -(h - 40) / 2);
    corps();
    ctx.fillStyle = m.bulle;
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = m.trait;
    ctx.font = '800 50px "Nunito Variable", Nunito, "Baloo 2", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texte, l / 2, (h - 40) / 2 + 3, l - 60);
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/**
 * Pastille au-dessus d'une cachette (rendu CACHE-E), lisible de loin sur téléphone : un jeton
 * de feutrine rond (liseré blanc épais, petite épaisseur brune dessous comme les boutons
 * « jouet ») avec une petite pointe vers la cachette.
 * - `question` : crème avec un « ? » brun : « cachette à fouiller » ;
 * - `vide` : gris avec une croix douce aux bouts ronds : « fouillée, personne ».
 */
function texturePastille(sorte: 'question' | 'vide', palette: Palette): CanvasTexture {
  const l = 128;
  const h = 150;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  const r = l / 2 - 10;
  const cx = l / 2;
  const cy = r + 8;
  const p = palette.cacheCache;
  const m = palette.marche;
  if (ctx) {
    const forme = (dy: number, rayon: number) => {
      ctx.beginPath();
      ctx.arc(cx, cy + dy, rayon, 0, Math.PI * 2);
      // La pointe vers la cachette, sous le jeton.
      const a = rayon * 0.42;
      ctx.moveTo(cx - a, cy + dy + rayon * 0.86);
      ctx.lineTo(cx, cy + dy + rayon + 22 * (rayon / r));
      ctx.lineTo(cx + a, cy + dy + rayon * 0.86);
      ctx.closePath();
    };
    // Épaisseur du jeton (dessous), liseré blanc, puis le fond.
    ctx.fillStyle = m.bulleOmbre;
    forme(6, r);
    ctx.fill();
    ctx.fillStyle = m.bulleBord;
    forme(0, r);
    ctx.fill();
    ctx.fillStyle = sorte === 'question' ? m.bulle : p.pastilleVide;
    forme(0, r - 8);
    ctx.fill();
    // Reflet doux en haut.
    ctx.fillStyle = m.bulleBord;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(cx - 12, cy - r * 0.55, r * 0.36, r * 0.12, -0.35, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    if (sorte === 'question') {
      ctx.fillStyle = p.question;
      ctx.font = '900 84px "Nunito Variable", Nunito, "Baloo 2", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', cx, cy + 5);
    } else {
      const d = r * 0.38;
      ctx.strokeStyle = p.marque;
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - d, cy - d);
      ctx.lineTo(cx + d, cy + d);
      ctx.moveTo(cx + d, cy - d);
      ctx.lineTo(cx - d, cy + d);
      ctx.stroke();
    }
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Inclinaison du gant (radians) : l'index pointe vers le bas et la gauche. */
const ANGLE_GANT = (35 * Math.PI) / 180;
/** Toile du gant (px) et bout de l'index dans le repère du gant (centre, index vers +y). */
const TOILE_GANT = 160;
const BOUT_INDEX = 64;
/** Point de la texture du gant posé sur la cachette (bout de l'index), en fraction (u, v). */
export const ANCRE_GANT: readonly [number, number] = [
  (TOILE_GANT / 2 - BOUT_INDEX * Math.sin(ANGLE_GANT)) / TOILE_GANT,
  1 - (TOILE_GANT / 2 + BOUT_INDEX * Math.cos(ANGLE_GANT)) / TOILE_GANT,
];

/**
 * Le doigt de la première partie : un gant blanc cassé de dessin animé (liseré brun clair,
 * index tendu), dessiné en code. Il pointe vers le bas et la gauche ; `ANCRE_GANT` est le bout
 * de l'index.
 */
function textureGant(palette: Palette): CanvasTexture {
  const n = TOILE_GANT;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  const p = palette.cacheCache;
  if (ctx) {
    ctx.translate(n / 2, n / 2);
    ctx.rotate(ANGLE_GANT);
    ctx.lineJoin = 'round';
    const morceau = (trace: () => void, couleur = p.gant) => {
      ctx.beginPath();
      trace();
      ctx.fillStyle = couleur;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = p.gantTrait;
      ctx.stroke();
    };
    // Ombre douce portée.
    ctx.save();
    ctx.translate(5, 5);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = palette.lumiere.ombre;
    ctx.beginPath();
    ctx.roundRect(-34, -52, 66, 62, 24);
    ctx.roundRect(-15, -12, 22, BOUT_INDEX + 10, 11);
    ctx.fill();
    ctx.restore();
    // Manchette, paume, doigts repliés, pouce, puis l'index tendu (devant).
    morceau(() => ctx.roundRect(-30, -74, 58, 26, 12));
    morceau(() => ctx.roundRect(-34, -54, 66, 64, 24));
    morceau(() => ctx.arc(20, 6, 12, 0, Math.PI * 2));
    morceau(() => ctx.arc(28, -8, 11, 0, Math.PI * 2));
    morceau(() => ctx.ellipse(-36, -14, 11, 20, 0.5, 0, Math.PI * 2));
    morceau(() => ctx.roundRect(-14, -14, 24, BOUT_INDEX + 14, 12));
    // Deux coutures sur le dos de la main.
    ctx.strokeStyle = p.gantTrait;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-8, -44);
    ctx.lineTo(-8, -28);
    ctx.moveTo(8, -44);
    ctx.lineTo(8, -28);
    ctx.stroke();
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Taille à l'écran (px CSS) des bulles « Couic ! » / « Personne ! », des pastilles et du gant. */
export const PX_BULLE = { largeur: 128, hauteur: 60 } as const;
export const PX_PASTILLE = { largeur: 48, hauteur: 56 } as const;
export const PX_GANT = 96;

/**
 * Contour au sol d'une cachette (rectangle aux coins ronds, trait de largeur fixe), autour de son
 * emprise avec une petite marge. Une géométrie par cachette (8 au plus).
 */
function geometrieContour(c: CachetteEnScene): ShapeGeometry {
  const marge = 0.14;
  const trait = 0.11;
  const rect = (dx: number, dz: number, r: number, trou = false) => {
    const f = new Shape();
    const rr = Math.min(r, dx, dz);
    // Sens inverse pour le trou.
    const pts: Array<[number, number]> = trou
      ? [
          [-dx, -dz],
          [-dx, dz],
          [dx, dz],
          [dx, -dz],
        ]
      : [
          [-dx, -dz],
          [dx, -dz],
          [dx, dz],
          [-dx, dz],
        ];
    const n = pts.length;
    for (let k = 0; k < n; k++) {
      const [x0, z0] = pts[(k + n - 1) % n]!;
      const [x1, z1] = pts[k]!;
      const [x2, z2] = pts[(k + 1) % n]!;
      const a = Math.hypot(x0 - x1, z0 - z1);
      const b = Math.hypot(x2 - x1, z2 - z1);
      const debut: [number, number] = [x1 + ((x0 - x1) / a) * rr, z1 + ((z0 - z1) / a) * rr];
      const finCoin: [number, number] = [x1 + ((x2 - x1) / b) * rr, z1 + ((z2 - z1) / b) * rr];
      if (k === 0) f.moveTo(debut[0], debut[1]);
      else f.lineTo(debut[0], debut[1]);
      f.quadraticCurveTo(x1, z1, finCoin[0], finCoin[1]);
    }
    f.closePath();
    return f;
  };
  const ox = c.dx + marge;
  const oz = c.dz + marge;
  const dehors = rect(ox, oz, 0.32);
  dehors.holes.push(rect(ox - trait, oz - trait, 0.32 - trait, true));
  // Le contour se pose à plat (x, z), face vers le haut : la forme est dessinée puis couchée.
  return new ShapeGeometry(dehors, 6).rotateX(-Math.PI / 2);
}

/**
 * Un sprite toujours face à la caméra qui garde la même taille à l'écran (`px` : largeur et
 * hauteur en pixels), posé sur le point `[x, y, z]` par son `ancre` (fraction de l'image, par
 * défaut le milieu du bas : il se pose au-dessus du point). `leve` : px de plus vers le haut de
 * l'écran. `pop` : il apparaît avec un petit ressort. `tape` : il fait un petit geste de
 * toucher, vers son ancre (le doigt).
 */
function SpriteEcran({
  map,
  point,
  px,
  pop = false,
  tape = false,
  ancre = [0.5, 0],
  leve = 0,
  opacite = 1,
  mouvementReduit,
  ordre,
}: {
  map: CanvasTexture;
  point: readonly [number, number, number];
  px: readonly [number, number];
  pop?: boolean;
  tape?: boolean;
  ancre?: readonly [number, number];
  leve?: number;
  opacite?: number;
  mouvementReduit: boolean;
  ordre: number;
}): JSX.Element {
  const ref = useRef<Sprite>(null);
  const debut = useRef<number | null>(null);
  const [x, y, z] = point;
  useFrame(({ clock, camera, size }) => {
    const sp = ref.current;
    if (!sp) return;
    debut.current ??= clock.elapsedTime;
    const t = clock.elapsedTime - debut.current;
    const r = !pop || mouvementReduit ? 1 : ressort(t, 0.4);
    const loin = Math.hypot(camera.position.x - x, camera.position.y - y, camera.position.z - z);
    const k = unitesParPixel(camera, size.height, loin);
    const l = px[0] * k;
    const h = px[1] * k;
    sp.scale.set(l * r, h * r, 1);
    // Geste de toucher : le gant s'écarte en haut à droite puis revient sur la cachette.
    const recul = tape && !mouvementReduit ? 9 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2.4)) : 0;
    sp.center.set(ancre[0] - recul / px[0], ancre[1] - recul / px[1]);
    sp.position.set(x, y + leve * k, z);
  });
  return (
    <sprite ref={ref} position={[x, y, z]} scale={[0.001, 0.001, 1]} renderOrder={ordre}>
      <spriteMaterial
        map={map}
        transparent
        opacity={opacite}
        depthTest={false}
        toneMapped={false}
      />
    </sprite>
  );
}

/** Une botte fouillée s'affaisse : plus basse et un peu plus large. */
export const AFFAISSE = { haut: 0.72, large: 1.06 } as const;

const ZERO = new Matrix4().makeScale(0, 0, 0);

/** Point juste au-dessus d'une cachette (bulles, marques). */
const dessus = (c: CachetteEnScene, marge: number): [number, number, number] => [
  c.x,
  c.hauteur + marge,
  c.z,
];

/**
 * Le cache-cache dans la ferme (direction A) : bottes de paille temporaires (forme feutrine en
 * code, « pouf » au début, rangées à la fin), zones de toucher des cachettes (prioritaires sur
 * tout le reste de la scène), secousses (bottes ici, objets posés via `secousses`), bulles
 * « Couic ! » et « Personne ! », petite marque sur les cachettes fouillées, et Chocolat : sa
 * course avec traces de pattes pendant la démo, son petit bout qui dépasse pendant une carotte,
 * son jaillissement dans une gerbe de paille (trouvée) ou sa sortie en rigolant (ratée).
 *
 * Seule Chocolat porte une ombre (douce, au sol) ; les bottes n'ont qu'une ombre douce posée.
 * Peu d'appels de dessin : bottes, ficelles, brins, ombres, traces de pattes et gerbes sont
 * chacun un seul InstancedMesh. Géométries et textures libérées au démontage.
 */
export function CacheCache3D({
  partie,
  etat,
  onToucher,
  palette,
  taille,
  hauteurCabane,
  limites,
  obstacles,
  positions,
  chocolat,
  secousses,
  mouvementReduit = false,
  onDepart,
}: CacheCache3DProps): JSX.Element {
  const p = palette.cacheCache;
  const cachettes = useMemo(
    () => cachettesEnScene(partie, taille, hauteurCabane, limites),
    [partie, taille, hauteurCabane, limites],
  );
  const bottes = useMemo(() => cachettes.filter((c) => c.sorte === 'botte'), [cachettes]);
  const contours = useMemo(() => cachettes.map(geometrieContour), [cachettes]);
  useEffect(
    () => () => {
      for (const g of contours) g.dispose();
    },
    [contours],
  );
  const matContour = useMemo(
    () =>
      new MeshBasicMaterial({
        color: p.contour,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    [p.contour],
  );
  useEffect(() => () => matContour.dispose(), [matContour]);
  const geo = useMemo(() => creerGeometries(), []);
  const textes = useMemo(
    () => ({
      couic: textureBulle(TEXTES_CACHE_CACHE.couic, palette),
      vide: textureBulle(TEXTES_CACHE_CACHE.vide, palette),
      question: texturePastille('question', palette),
      marque: texturePastille('vide', palette),
      gant: textureGant(palette),
    }),
    [palette],
  );
  const couleurs = useMemo(
    () => ({
      normale: new Color(1, 1, 1),
      fouillee: versCouleur(p.paille, p.fouillee),
      brins: [
        new Color(1, 1, 1),
        versCouleur(p.pailleClair, p.paille),
        versCouleur(p.pailleClair, p.ficelle),
      ],
    }),
    [p],
  );
  useEffect(
    () => () => {
      for (const g of Object.values(geo)) g.dispose();
    },
    [geo],
  );
  useEffect(
    () => () => {
      for (const t of Object.values(textes)) t.dispose();
    },
    [textes],
  );
  // Plus de partie : plus rien ne tremble.
  useEffect(() => {
    const carte = secousses?.current;
    return () => carte?.clear();
  }, [secousses]);

  const corps = useRef<InstancedMesh>(null);
  const ficelles = useRef<InstancedMesh>(null);
  const touffes = useRef<InstancedMesh>(null);
  const ombres = useRef<InstancedMesh>(null);
  const pattes = useRef<InstancedMesh>(null);
  const brins = useRef<InstancedMesh>(null);
  const chocolatRef = useRef<Group>(null);
  const halo = useRef<Mesh>(null);
  const groupeContours = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const ombreChocolat = useRef<Group>(null);

  const suivi = useRef<{ phase: EtatCacheCacheScene['phase'] | null; debut: number }>({
    phase: null,
    debut: 0,
  });
  const gerbes = useRef<Gerbe[]>([]);
  const course = useRef<{
    cle: string;
    trace: TraceCourse;
    traces: Empreinte[];
    passage: number[];
  } | null>(null);
  /** Dernière position de Chocolat (pour « Rejouer » : elle repart de là). */
  const ici = useRef<Point | null>(null);
  const m4 = useMemo(
    () => ({
      m: new Matrix4(),
      q: new Quaternion(),
      e: new Euler(),
      v: new Vector3(),
      s: new Vector3(),
      d: new Vector3(),
    }),
    [],
  );

  useFrame(({ clock, camera }) => {
    const now = clock.elapsedTime;
    // Contours dorés des cachettes à fouiller : ils pulsent doucement (fixes en mouvement réduit).
    const pouls = mouvementReduit ? 1 : 0.5 + 0.5 * Math.sin(now * 4);
    const gc = groupeContours.current;
    if (gc) {
      for (const enfant of gc.children) {
        const k = 1 + 0.05 * pouls;
        enfant.scale.set(k, 1, k);
        ((enfant as Mesh).material as MeshBasicMaterial).opacity = 0.6 + 0.4 * pouls;
      }
    }
    const bonne = cachettes[etat.bonne];
    const { m, q, e, v, s, d } = m4;

    // Changement de phase : gerbes de paille (apparition des bottes, Chocolat qui jaillit, rangement).
    const sv = suivi.current;
    if (sv.phase !== etat.phase) {
      sv.phase = etat.phase;
      sv.debut = now;
      const nouvelles: Gerbe[] = [];
      const fin = etat.phase === 'trouvee' || etat.phase === 'ratee';
      if (etat.phase === 'demo' || fin) {
        bottes.forEach((b, k) => {
          const t = momentPouf(etat.phase, k);
          if (t === null) return;
          nouvelles.push({
            x: b.x,
            y: BOTTE.hauteur * 0.55,
            z: b.z,
            debut: now + t,
            force: 0.45,
            nombre: BRINS_POUF,
            graine: k * 31 + (fin ? 500 : 0),
          });
        });
      }
      if (etat.phase === 'trouvee' && bonne) {
        nouvelles.push({
          x: bonne.x,
          y: bonne.hauteur * 0.7,
          z: bonne.z,
          debut: now,
          force: 1,
          nombre: BRINS_JAILLIT,
          graine: 900,
        });
      }
      gerbes.current = [...gerbes.current.filter((g) => now - g.debut < VIE_BRIN), ...nouvelles];
    }
    const depuis = now - sv.debut;

    // Les objets posés qui tremblent (ObjetPose les lit).
    const carte = secousses?.current;
    if (carte) {
      carte.clear();
      for (const sc of etat.secousses) {
        const c = cachettes[sc.index];
        if (c?.sorte === 'objet') carte.set(c.id as ObjetId, sc.force);
      }
    }

    // Bottes de paille.
    const fouillees = etat.fouillees;
    bottes.forEach((b, k) => {
      const ech = !mouvementReduit
        ? echelleBotte(etat.phase, depuis, k)
        : etat.phase === 'demo' || etat.phase === 'recherche' || depuis < RANGEMENT_BOTTES
          ? 1
          : 0;
      const force = etat.secousses.find((sc) => sc.index === b.index)?.force ?? null;
      const sec = secousse(force, now + k);
      const vide = fouillees.includes(b.index);
      e.set(sec.rx, (hache(k, 9) - 0.5) * 0.5, sec.rz);
      q.setFromEuler(e);
      v.set(b.x, 0, b.z);
      // Fouillée : la botte s'affaisse (plus basse, un peu plus large), comme vidée.
      const large = vide ? AFFAISSE.large : 1;
      s.set(ech * large, ech * sec.ecrase * (vide ? AFFAISSE.haut : 1), ech * large);
      if (ech <= 0.001) m.copy(ZERO);
      else m.compose(v, q, s);
      for (const ref of [corps, ficelles, touffes]) ref.current?.setMatrixAt(k, m);
      corps.current?.setColorAt(k, vide ? couleurs.fouillee : couleurs.normale);
      e.set(0, 0, 0);
      q.setFromEuler(e);
      s.set(1.15 * ech, 1, 1.15 * ech);
      if (ech <= 0.001) m.copy(ZERO);
      else m.compose(v, q, s);
      ombres.current?.setMatrixAt(k, m);
    });
    for (const ref of [corps, ficelles, touffes, ombres]) {
      if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
    }
    if (corps.current?.instanceColor) corps.current.instanceColor.needsUpdate = true;

    // La course de la démo (calculée une fois par partie, depuis là où était Chocolat).
    const cle = `${partie.bonne}|${etat.demo.parcours.join(',')}|${cachettes.length}`;
    if (!course.current || course.current.cle !== cle || (etat.phase === 'demo' && depuis === 0)) {
      const avant = positions?.current.get(chocolat.id);
      const depart: Point =
        ici.current ?? (avant ? [avant.x, avant.z] : (cachettes[0]?.entree ?? [0, 0]));
      const trace = traceCourse(depart, cachettes, etat.demo.parcours, obstacles, taille);
      const traces = empreintes(trace);
      course.current = { cle, trace, traces, passage: traces.map(() => Number.NaN) };
      onDepart?.(depart);
    }
    const cr = course.current;

    // Chocolat.
    const groupe = chocolatRef.current;
    const mod = modele.current;
    let visible = false;
    let x = 0;
    let z = 0;
    let y = 0;
    let ech = 1;
    let angle = 0;
    let roulis = 0;
    let faceCamera = false;
    let sCourse = -1;
    if (etat.phase === 'demo') {
      const pc = poseCourse(cr.trace, etat.demo.progression);
      visible = pc.echelle > 0.01;
      ({ x, z, angle } = pc);
      ech = pc.echelle;
      sCourse = pc.s;
      y = mouvementReduit ? 0 : Math.abs(Math.sin(pc.s * 6.5)) * 0.1 * ech;
    } else if (etat.phase === 'recherche' && etat.bout && bonne) {
      const pb = poseBout(bonne);
      visible = true;
      ({ x, z } = pb);
      angle = pb.angle + (mouvementReduit ? 0 : Math.sin(now * 18) * 0.14);
      ech = 0.62;
    } else if (etat.phase === 'trouvee' && bonne) {
      const pj = poseJaillit(bonne, mouvementReduit ? DUREE_JAILLIT : depuis);
      visible = true;
      ({ x, z, y } = pj);
      ech = pj.echelle;
      angle = Math.atan2(bonne.sortie[0] - bonne.x, bonne.sortie[1] - bonne.z);
      if (pj.fini) {
        faceCamera = true;
        const joie = mouvementReduit
          ? { hauteur: 0, tour: 0 }
          : poseJoie((depuis - DUREE_JAILLIT) / DUREE_JOIE);
        y = joie.hauteur * ECHELLE_COCHON * 0.6;
        angle = joie.tour;
      }
    } else if (etat.phase === 'ratee' && bonne) {
      const ps = poseSortie(bonne, mouvementReduit ? 10 : depuis);
      visible = true;
      ({ x, z } = ps);
      ech = ps.echelle;
      angle = Math.atan2(
        bonne.sortie[0] - bonne.ouverture[0],
        bonne.sortie[1] - bonne.ouverture[1],
      );
      if (ps.rire > 0) {
        faceCamera = true;
        if (!mouvementReduit) {
          roulis = Math.sin(now * 15) * 0.13;
          y = Math.abs(Math.sin(now * 7.5)) * 0.08;
        }
      }
    }
    if (faceCamera) {
      camera.getWorldDirection(d);
      angle += Math.atan2(-d.x, -d.z);
    }
    if (groupe) {
      groupe.visible = visible;
      groupe.position.set(x, 0, z);
    }
    if (mod) {
      mod.position.y = y;
      mod.rotation.order = 'YXZ';
      mod.rotation.y = angle;
      mod.rotation.z = roulis;
      mod.scale.setScalar(ECHELLE_COCHON * ech);
    }
    // Pendant la course, un halo doux au sol la suit : on ne la perd pas des yeux.
    if (halo.current) {
      halo.current.visible = etat.phase === 'demo' && visible;
      const hl = Math.max(0.01, ech);
      halo.current.scale.set(2.8 * hl, 1, 2.8 * hl);
    }
    if (ombreChocolat.current) {
      const o = Math.max(0.3, ech * (1 - Math.min(0.6, y * 0.4)));
      ombreChocolat.current.scale.set(o, 1, o);
    }
    if (visible) ici.current = [x, z];

    // Traces de pattes : posées au passage de Chocolat, puis elles s'effacent.
    const pm = pattes.current;
    if (pm) {
      cr.traces.forEach((t, k) => {
        if (Number.isNaN(cr.passage[k]!) && sCourse >= t.s) cr.passage[k] = now;
        const o = opaciteEmpreinte(now - cr.passage[k]!);
        if (o <= 0.01) {
          pm.setMatrixAt(k, ZERO);
          return;
        }
        e.set(0, t.angle, 0);
        q.setFromEuler(e);
        v.set(t.x, 0.035, t.z);
        s.set(o, 1, o);
        m.compose(v, q, s);
        pm.setMatrixAt(k, m);
      });
      for (let k = cr.traces.length; k < MAX_EMPREINTES; k++) pm.setMatrixAt(k, ZERO);
      pm.instanceMatrix.needsUpdate = true;
    }

    // Gerbes de paille.
    const bm = brins.current;
    if (bm) {
      let n = 0;
      for (const g of gerbes.current) {
        for (let k = 0; k < g.nombre && n < MAX_BRINS; k++) {
          const b = brin(g.graine + k, now - g.debut, g.force);
          if (!b.visible) continue;
          e.set(b.rx, 0, b.rz);
          q.setFromEuler(e);
          v.set(g.x + b.x, g.y + b.y, g.z + b.z);
          s.set(1, 1, 1);
          m.compose(v, q, s);
          bm.setMatrixAt(n, m);
          bm.setColorAt(n, couleurs.brins[(g.graine + k) % 3]!);
          n++;
        }
      }
      bm.count = n;
      bm.instanceMatrix.needsUpdate = true;
      if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    }
  });

  const curseur = useRef(false);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  const recherche = etat.phase === 'recherche';
  const appui = (index: number) => (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (!recherche || etat.fouillees.includes(index)) return;
    onToucher(index);
  };

  const nb = bottes.length;
  const matCorps = matPelage(p.paille, p.pailleClair);
  const marques = etat.fouillees.filter((i) => i !== etat.vide?.index);
  // Pendant la recherche : une pastille « ? » sur chaque cachette à fouiller (pas sur celle qui
  // tremble « Personne ! », ni sur la bonne pendant un « Couic ! », la bulle est au-dessus).
  const questions = recherche
    ? cachettes.map((c) => c.index).filter((i) => !etat.fouillees.includes(i))
    : [];
  const doigt = recherche ? (etat.doigt ?? null) : null;
  const cibleDoigt = doigt === null ? undefined : cachettes[doigt];
  return (
    <group name="cache-cache">
      {nb > 0 && (
        <>
          <instancedMesh
            ref={corps}
            args={[geo.corps, matCorps, nb]}
            frustumCulled={false}
            name="bottes"
          />
          <instancedMesh
            ref={ficelles}
            args={[geo.ficelle, mat(p.ficelle), nb]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={touffes}
            args={[geo.touffes, mat(p.pailleClair), nb]}
            frustumCulled={false}
          />
          <instancedMesh
            ref={ombres}
            args={[GEO.plan, matOmbreDouce(palette.lumiere.ombre, 0.4), nb]}
            position={[0, 0.03, 0]}
            renderOrder={-1}
            frustumCulled={false}
          />
        </>
      )}
      <instancedMesh
        ref={pattes}
        args={[geo.patte, mat(p.empreinte), MAX_EMPREINTES]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={brins}
        args={[geo.brin, mat(p.pailleClair), MAX_BRINS]}
        frustumCulled={false}
      />
      {/* Zones de toucher : l'emprise de chaque cachette, un peu plus large et plus haute. */}
      {cachettes.map((c) => (
        <mesh
          key={`${c.id}@${c.x},${c.z}`}
          name={`cachette-${c.index}`}
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          position={[c.zone.x, c.zone.hauteur / 2, c.zone.z]}
          scale={[c.zone.largeur, c.zone.hauteur, c.zone.profondeur]}
          raycast={raycastPrioritaire}
          userData={{ cachette: c.index }}
          onClick={appui(c.index)}
          onPointerOver={(ev) => {
            ev.stopPropagation();
            if (!recherche || etat.fouillees.includes(c.index)) return;
            document.body.style.cursor = 'pointer';
            curseur.current = true;
          }}
          onPointerOut={() => {
            if (curseur.current) document.body.style.cursor = '';
            curseur.current = false;
          }}
        />
      ))}
      {/* Contours dorés au sol des cachettes à fouiller (éteints une fois fouillées). */}
      <group ref={groupeContours} name="contours-cachettes">
        {cachettes.map((c, k) => (
          <mesh
            key={`contour-${c.index}`}
            geometry={contours[k]!}
            material={matContour}
            position={[c.x, 0.045, c.z]}
            renderOrder={-1}
            visible={recherche && !etat.fouillees.includes(c.index)}
            raycast={() => null}
          />
        ))}
      </group>
      {/* Chocolat (course, petit bout, jaillissement, sortie) : seule à porter une ombre. */}
      <group ref={chocolatRef} name="chocolat-cache-cache" visible={false}>
        <mesh
          ref={halo}
          geometry={GEO.plan}
          material={matOmbreDouce(p.halo, 0.95)}
          position={[0, 0.025, 0]}
          renderOrder={-2}
          visible={false}
          raycast={() => null}
        />
        <group ref={ombreChocolat}>
          <OmbreDouce c={palette.lumiere.ombre} s={[1.25 * ECHELLE_COCHON, 1.4 * ECHELLE_COCHON]} />
        </group>
        <group ref={modele}>
          <CochonModele graine={chocolat.id} type={chocolat.type} palette={palette} />
        </group>
      </group>
      {etat.couic && cachettes[etat.couic.index] && (
        <SpriteEcran
          key={`couic-${etat.couic.index}-${etat.couic.jusqua ?? ''}`}
          point={dessus(cachettes[etat.couic.index]!, 0.08)}
          leve={recherche ? PX_PASTILLE.hauteur + 2 : 0}
          px={[PX_BULLE.largeur, PX_BULLE.hauteur]}
          map={textes.couic}
          pop
          mouvementReduit={mouvementReduit}
          ordre={13}
        />
      )}
      {etat.vide && cachettes[etat.vide.index] && (
        <SpriteEcran
          key={`vide-${etat.vide.index}`}
          point={dessus(cachettes[etat.vide.index]!, 0.1)}
          px={[PX_BULLE.largeur, PX_BULLE.hauteur]}
          map={textes.vide}
          pop
          mouvementReduit={mouvementReduit}
          ordre={13}
        />
      )}
      {questions.map((i) => {
        const c = cachettes[i];
        if (!c) return null;
        return (
          <SpriteEcran
            key={`question-${i}`}
            point={dessus(c, 0.08)}
            px={[PX_PASTILLE.largeur, PX_PASTILLE.hauteur]}
            map={textes.question}
            pop
            mouvementReduit={mouvementReduit}
            ordre={12}
          />
        );
      })}
      {(recherche || etat.phase === 'ratee') &&
        marques.map((i) => {
          const c = cachettes[i];
          if (!c) return null;
          return (
            <SpriteEcran
              key={`marque-${i}`}
              point={dessus(c, 0.08)}
              px={[PX_PASTILLE.largeur, PX_PASTILLE.hauteur]}
              map={textes.marque}
              pop
              mouvementReduit={mouvementReduit}
              ordre={12}
            />
          );
        })}
      {cibleDoigt && (
        <SpriteEcran
          key={`doigt-${cibleDoigt.index}`}
          point={[cibleDoigt.x + cibleDoigt.dx * 0.25, cibleDoigt.hauteur * 0.6, cibleDoigt.z]}
          px={[PX_GANT, PX_GANT]}
          ancre={ANCRE_GANT}
          map={textes.gant}
          pop
          tape
          mouvementReduit={mouvementReduit}
          ordre={14}
        />
      )}
    </group>
  );
}
