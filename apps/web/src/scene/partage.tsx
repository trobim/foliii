import {
  BoxGeometry,
  CanvasTexture,
  CapsuleGeometry,
  Color,
  SRGBColorSpace,
  ConeGeometry,
  CylinderGeometry,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RingGeometry,
  SphereGeometry,
  SpriteMaterial,
  TorusGeometry,
  type BufferGeometry,
} from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FEUTRE_LEGER, matFeutreLeger } from './feutreLeger';

/** Corolle de cinq pétales ronds fusionnés en une seule géométrie (un seul appel de dessin). */
function corolle(): BufferGeometry {
  const petales = [0, 1, 2, 3, 4].map((k) => {
    const a = (k / 5) * Math.PI * 2;
    return new SphereGeometry(0.5, 10, 6)
      .scale(0.5, 0.25, 0.5)
      .translate(Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32);
  });
  return mergeGeometries(petales) ?? new SphereGeometry(0.5, 10, 6);
}

/**
 * Géométries et matériaux partagés par toute la scène : chaque forme simple n'existe
 * qu'une fois en mémoire et on la met à l'échelle. Bon pour les tablettes anciennes.
 * Formes arrondies et lisses (assez de segments, normales lissées) : rendu « jouet doux ».
 */
export const GEO = {
  /** Cube brut : seulement pour les zones d'appui invisibles. */
  cube: new BoxGeometry(1, 1, 1),
  /** Bloc aux arêtes arrondies (rayon 0,12 pour un cube de 1). */
  bloc: new RoundedBoxGeometry(1, 1, 1, 4, 0.16),
  /** Bloc très arrondi (galet, coussin). */
  galet: new RoundedBoxGeometry(1, 1, 1, 5, 0.3),
  boule: new SphereGeometry(0.5, 36, 24),
  /** Petite boule pour les détails (yeux, joues, pattes) : moins de triangles. */
  bille: new SphereGeometry(0.5, 20, 14),
  capsule: new CapsuleGeometry(0.5, 1, 8, 24),
  cylindre: new CylinderGeometry(0.5, 0.5, 1, 28),
  pot: new CylinderGeometry(0.5, 0.38, 1, 28),
  cone: new ConeGeometry(0.5, 1, 24),
  /** Demi-anneau (sourire), à plat dans le plan xy, ouvert vers le haut. */
  sourire: new TorusGeometry(0.5, 0.16, 12, 24, Math.PI).rotateZ(Math.PI),
  tore: new TorusGeometry(0.5, 0.12, 12, 36).rotateX(Math.PI / 2),
  corolle: corolle(),
  anneau: new RingGeometry(0.62, 0.8, 64).rotateX(-Math.PI / 2),
  plan: new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
} satisfies Record<string, BufferGeometry>;

const boites = new Map<string, RoundedBoxGeometry>();

/**
 * Boîte arrondie à ses vraies mesures (l'arrondi ne se déforme pas) : murs, tuiles, planches.
 * Une seule géométrie par jeu de mesures, partagée.
 */
export function boite(
  l: number,
  h: number,
  p: number,
  rayon: number,
  segments = 4,
): RoundedBoxGeometry {
  const cle = `${l}|${h}|${p}|${rayon}|${segments}`;
  let g = boites.get(cle);
  if (!g) {
    g = new RoundedBoxGeometry(l, h, p, segments, Math.min(rayon, l / 2, h / 2, p / 2) * 0.999);
    boites.set(cle, g);
  }
  return g;
}

const materiaux = new Map<string, MeshStandardMaterial>();

/**
 * Matériau mat et doux (comme du bois peint ou de la pâte à modeler), sans reflet de plastique :
 * un seul par couleur dans toute la scène.
 */
export function mat(couleur: string): MeshStandardMaterial {
  let m = materiaux.get(couleur);
  if (!m) {
    // Essai `?leger` : diffuse simple (Lambert), même rendu mat pour bien moins de calcul.
    m = FEUTRE_LEGER
      ? (new MeshLambertMaterial({ color: couleur }) as unknown as MeshStandardMaterial)
      : new MeshStandardMaterial({ color: couleur, roughness: 0.93, metalness: 0 });
    materiaux.set(couleur, m);
  }
  return m;
}

let fibres: CanvasTexture | null = null;

/**
 * Petites fibres de feutrine (bruit fin, toujours le même) : relief très léger des peluches et
 * de l'herbe en feutre. Une seule texture 128 × 128 pour toute la scène.
 */
export function textureFibres(): CanvasTexture {
  if (fibres) return fibres;
  const n = 128;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const img = ctx.createImageData(n, n);
    for (let k = 0; k < n * n; k++) {
      // Hasard fixe (pas de Math.random) : le même grain à chaque chargement.
      const v = Math.sin(k * 12.9898 + (k % n) * 78.233) * 43758.5453;
      const g = 110 + Math.floor((v - Math.floor(v)) * 120);
      img.data[k * 4] = g;
      img.data[k * 4 + 1] = g;
      img.data[k * 4 + 2] = g;
      img.data[k * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }
  fibres = new CanvasTexture(toile);
  fibres.wrapS = RepeatWrapping;
  fibres.wrapT = RepeatWrapping;
  fibres.repeat.set(3, 2);
  return fibres;
}

const pelages = new Map<string, MeshPhysicalMaterial>();

/**
 * Pelage en feutrine (cochons d'Inde, Piquou) : très mat, avec un « velours » (sheen) plus clair
 * qui accroche la lumière sur les bords, comme une peluche. Un seul par couleur.
 */
export function matPelage(couleur: string, clair: string): MeshPhysicalMaterial {
  const cle = `${couleur}|${clair}`;
  let m = pelages.get(cle);
  if (!m && FEUTRE_LEGER) {
    // Essai `?leger` : velours et grain cuits dans deux textures Gemini.
    m = matFeutreLeger(
      { color: couleur },
      { velours: melange(couleur, clair, 0.65), grain: 0.25, repetition: 3 },
    ) as unknown as MeshPhysicalMaterial;
    pelages.set(cle, m);
  }
  if (!m) {
    m = new MeshPhysicalMaterial({
      color: couleur,
      roughness: 0.88,
      metalness: 0,
      sheen: 1,
      sheenColor: melange(couleur, clair, 0.65),
      sheenRoughness: 0.45,
      bumpMap: textureFibres(),
      bumpScale: 0.8,
    });
    pelages.set(cle, m);
  }
  return m;
}

const brillants = new Map<string, MeshStandardMaterial>();

/** Matériau brillant (yeux, vitres, gamelle vernie) : un seul par couleur. */
export function matBrillant(couleur: string): MeshStandardMaterial {
  let m = brillants.get(couleur);
  if (!m) {
    m = new MeshStandardMaterial({ color: couleur, roughness: 0.22, metalness: 0 });
    brillants.set(couleur, m);
  }
  return m;
}

const lumineux = new Map<string, MeshBasicMaterial>();

/** Matériau qui ne prend pas la lumière (reflets des yeux, étincelles) : toujours vif. */
export function matLumineux(couleur: string): MeshBasicMaterial {
  let m = lumineux.get(couleur);
  if (!m) {
    m = new MeshBasicMaterial({ color: couleur, toneMapped: false });
    lumineux.set(couleur, m);
  }
  return m;
}

const ombres = new Map<string, MeshBasicMaterial>();

/**
 * Ombre douce posée au sol (fausse occlusion) : un disque flou, sans calcul de lumière.
 * Un seul matériau par couleur, partagé par toute la scène.
 */
export function matOmbreDouce(couleur: string, opacite = 0.4): MeshBasicMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = ombres.get(cle);
  if (!m) {
    const taille = 64;
    const toile = document.createElement('canvas');
    toile.width = taille;
    toile.height = taille;
    const ctx = toile.getContext('2d');
    if (ctx) {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, taille, taille);
    }
    const t = new CanvasTexture(toile);
    m = new MeshBasicMaterial({
      color: couleur,
      alphaMap: t,
      transparent: true,
      depthWrite: false,
      opacity: opacite,
    });
    ombres.set(cle, m);
  }
  return m;
}

/**
 * Matériau invisible qui reçoit quand même les appuis (zones d'appui élargies) :
 * le mesh reste `visible`, mais ne dessine rien et n'écrit pas dans la profondeur.
 */
export const MAT_INVISIBLE = new MeshBasicMaterial({
  colorWrite: false,
  depthWrite: false,
});

const melanges = new Map<string, string>();

/**
 * Couleur intermédiaire entre deux couleurs de palette (t = 0 : `a`, t = 1 : `b`).
 * Sert à adoucir une couleur sans en écrire une nouvelle en dur.
 */
export function melange(a: string, b: string, t: number): string {
  const cle = `${a}|${b}|${t}`;
  let m = melanges.get(cle);
  if (!m) {
    m = `#${new Color(a).lerp(new Color(b), t).getHexString()}`;
    melanges.set(cle, m);
  }
  return m;
}

const textures = new Map<string, CanvasTexture>();

/**
 * Texture d'un émoji (avec une bulle ronde en fond si `fond` est donné), pour un sprite.
 * Une seule texture par émoji et par fond, partagée par toute la scène.
 */
export function textureEmoji(emoji: string, fond?: string): CanvasTexture {
  const cle = `${emoji}|${fond ?? ''}`;
  let t = textures.get(cle);
  if (!t) {
    const taille = 128;
    const toile = document.createElement('canvas');
    toile.width = taille;
    toile.height = taille;
    const ctx = toile.getContext('2d');
    if (ctx) {
      if (fond) {
        ctx.fillStyle = fond;
        ctx.beginPath();
        ctx.arc(taille / 2, taille / 2, taille / 2 - 2, 0, Math.PI * 2);
        ctx.fill();
      }
      const police = fond ? 84 : 104;
      ctx.font = `${police}px "Noto Color Emoji", "Apple Color Emoji", "Segoe UI Emoji", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(emoji, taille / 2, taille / 2 + police * 0.06);
    }
    t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    textures.set(cle, t);
  }
  return t;
}

const pilules = new Map<string, SpriteMaterial>();

/**
 * Matériau de sprite en forme de pilule (rectangle aux bouts arrondis) d'une couleur de palette :
 * fond et remplissage des barres de santé. Un seul par couleur, partagé par toute la scène.
 * Dessiné par-dessus le décor (jamais caché derrière la cabane).
 */
export function matPilule(couleur: string): SpriteMaterial {
  let m = pilules.get(couleur);
  if (!m) {
    const toile = document.createElement('canvas');
    toile.width = 64;
    toile.height = 16;
    const ctx = toile.getContext('2d');
    if (ctx) {
      ctx.fillStyle = couleur;
      ctx.beginPath();
      ctx.roundRect(0, 0, 64, 16, 8);
      ctx.fill();
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    m = new SpriteMaterial({ map: t, depthTest: false, toneMapped: false });
    pilules.set(couleur, m);
  }
  return m;
}

type V3 = readonly [number, number, number];

interface BlocProps {
  /** Couleur (venue d'une palette). */
  c: string;
  /** Position. */
  p?: V3;
  /** Échelle (taille du bloc). */
  s?: V3;
  /** Rotation. */
  r?: V3;
  /** Forme partagée (bloc arrondi par défaut). */
  g?: keyof typeof GEO;
  ombre?: boolean;
  /** Finition : mate (défaut), brillante, lumineuse (sans ombrage) ou pelage (feutrine). */
  f?: 'mat' | 'brillant' | 'lumineux' | 'pelage';
  /** Pelage seulement : teinte claire du velours sur les bords (venue d'une palette). */
  v?: string;
}

/** Un volume simple : la brique de base de tous les modèles. */
export function Bloc({
  c,
  p = [0, 0, 0],
  s = [1, 1, 1],
  r = [0, 0, 0],
  g = 'bloc',
  ombre = false,
  f = 'mat',
  v,
}: BlocProps) {
  const materiau =
    f === 'brillant'
      ? matBrillant(c)
      : f === 'lumineux'
        ? matLumineux(c)
        : f === 'pelage'
          ? matPelage(c, v ?? c)
          : mat(c);
  return (
    <mesh
      geometry={GEO[g]}
      material={materiau}
      position={p as [number, number, number]}
      scale={s as [number, number, number]}
      rotation={r as [number, number, number]}
      castShadow={ombre}
      receiveShadow={ombre}
    />
  );
}

/**
 * Ombre douce au sol sous un objet (fausse occlusion ambiante) : un disque flou à plat,
 * très peu coûteux, qui pose les objets sur l'herbe comme dans les rendus de référence.
 */
export function OmbreDouce({
  c,
  p = [0, 0, 0],
  s = [1, 1],
  opacite,
}: {
  c: string;
  p?: V3;
  /** Largeur (x) et profondeur (z). */
  s?: readonly [number, number];
  opacite?: number;
}) {
  const m = matOmbreDouce(c, opacite);
  return (
    <mesh
      geometry={GEO.plan}
      material={m}
      // Au-dessus des dalles les plus hautes (0,015) : sinon l'ombre disparaît sous certaines
      // dalles, qui ressortent en carrés plus clairs (retour de Fabio).
      position={[p[0], p[1] + 0.03, p[2]]}
      scale={[s[0], 1, s[1]]}
      renderOrder={-1}
    />
  );
}
