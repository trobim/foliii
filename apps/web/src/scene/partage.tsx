import {
  BoxGeometry,
  CanvasTexture,
  Color,
  SRGBColorSpace,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  MeshBasicMaterial,
  MeshStandardMaterial,
  RingGeometry,
  SpriteMaterial,
} from 'three';

/**
 * Géométries et matériaux partagés par toute la scène : chaque forme simple n'existe
 * qu'une fois en mémoire et on la met à l'échelle. Bon pour les tablettes anciennes.
 */
export const GEO = {
  cube: new BoxGeometry(1, 1, 1),
  boule: new IcosahedronGeometry(0.5, 1),
  caillou: new DodecahedronGeometry(0.5, 0),
  cylindre: new CylinderGeometry(0.5, 0.5, 1, 8),
  pot: new CylinderGeometry(0.5, 0.38, 1, 8),
  cone: new ConeGeometry(0.5, 1, 6),
  anneau: new RingGeometry(0.62, 0.8, 24).rotateX(-Math.PI / 2),
};

const materiaux = new Map<string, MeshStandardMaterial>();

/** Matériau à facettes, un seul par couleur dans toute la scène. */
export function mat(couleur: string): MeshStandardMaterial {
  let m = materiaux.get(couleur);
  if (!m) {
    m = new MeshStandardMaterial({ color: couleur, flatShading: true, roughness: 0.85 });
    materiaux.set(couleur, m);
  }
  return m;
}

/**
 * Matériau invisible qui reçoit quand même les appuis (zones d'appui élargies) :
 * le mesh reste `visible`, mais ne dessine rien et n'écrit pas dans la profondeur.
 */
export const MAT_INVISIBLE = new MeshBasicMaterial({
  transparent: true,
  opacity: 0,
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
  /** Forme partagée (cube par défaut). */
  g?: keyof typeof GEO;
  ombre?: boolean;
}

/** Un volume simple : la brique de base de tous les modèles. */
export function Bloc({
  c,
  p = [0, 0, 0],
  s = [1, 1, 1],
  r = [0, 0, 0],
  g = 'cube',
  ombre = false,
}: BlocProps) {
  return (
    <mesh
      geometry={GEO[g]}
      material={mat(c)}
      position={p as [number, number, number]}
      scale={s as [number, number, number]}
      rotation={r as [number, number, number]}
      castShadow={ombre}
      receiveShadow={ombre}
    />
  );
}
