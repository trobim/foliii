import { Component, Suspense, useMemo, type JSX, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  Box3,
  CanvasTexture,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  Vector3,
  type Object3D,
  type Texture,
} from 'three';
import { textureFibres } from './partage';
import { recolorerPixels } from './recolorer';

/**
 * Modèles 3D générés avec Meshy (image → 3D) à partir des images de référence Gemini,
 * allégés (8 à 10 k triangles, textures WebP 1024, compression meshopt).
 * Sources et réglages : `tools/meshy/`. Tous regardent vers +z (vers la caméra).
 */
export const MODELES = {
  // Un seul cochon d'Inde (celui de Popcorn, au duvet préféré de Fabio), recoloré pour chacun.
  cochon: '/modeles/popcorn.glb',
  piquou: '/modeles/piquou.glb',
  cabane: '/modeles/cabane.glb',
  cloture: '/modeles/cloture.glb',
  foin: '/modeles/foin.glb',
  gamelle: '/modeles/gamelle.glb',
  biberon: '/modeles/biberon.glb',
} as const;

export type NomModele = keyof typeof MODELES;

export function estModele(nom: string): nom is NomModele {
  return Object.hasOwn(MODELES, nom);
}

/** Dimension du modèle à ramener à `taille` : x (largeur), y (hauteur), z (profondeur) ou la plus grande. */
export type Axe = 'x' | 'y' | 'z' | 'max';

/**
 * Échelle et décalage qui posent un objet de boîte `min`/`max` au sol (y = 0), centré en x et z,
 * avec sa dimension `axe` égale à `taille`.
 */
export function cadrer(
  min: readonly [number, number, number],
  max: readonly [number, number, number],
  taille: number,
  axe: Axe,
): { echelle: number; decalage: [number, number, number] } {
  const dims = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as const;
  const ref = axe === 'max' ? Math.max(...dims) : dims[axe === 'x' ? 0 : axe === 'y' ? 1 : 2];
  const echelle = ref > 0 ? taille / ref : 1;
  return {
    echelle,
    decalage: [
      (-(min[0] + max[0]) / 2) * echelle,
      -min[1] * echelle,
      (-(min[2] + max[2]) / 2) * echelle,
    ],
  };
}

/**
 * Matière mate « feutrine » : on retire tout effet métal ou brillant hérité du modèle. Le décor
 * (pas le cochon d'Inde, qui a déjà son duvet) reçoit en plus un velours clair (sheen) et un grain
 * de fibres : bois, foin, toit et clôture ont l'air en feutre doux, comme les peluches.
 */
function rendreMat(objet: Object3D, velours: boolean) {
  objet.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = true;
    o.receiveShadow = true;
    const mats: unknown[] = Array.isArray(o.material) ? o.material : [o.material];
    const nouveaux = mats.map((m) => {
      if (!(m instanceof MeshStandardMaterial)) return m;
      if (!velours || m instanceof MeshPhysicalMaterial) {
        m.metalness = 0;
        m.roughness = 0.92;
        return m;
      }
      const f = new MeshPhysicalMaterial({
        map: m.map,
        color: m.color,
        normalMap: m.normalMap,
        roughness: 0.95,
        metalness: 0,
        sheen: 1,
        sheenColor: '#fff3df',
        sheenRoughness: 0.5,
        bumpMap: textureFibres(),
        bumpScale: 0.6,
      });
      m.dispose();
      return f;
    });
    o.material = Array.isArray(o.material) ? nouveaux : nouveaux[0];
  });
}

interface PropsModele {
  nom: NomModele;
  /** Taille voulue (unités de la scène) de la dimension `axe`. */
  taille: number;
  axe?: Axe;
  /** Couleurs du pelage (cochons d'Inde) : le blanc et le gris-bleu du modèle sont remplacés. */
  teinte?: { pelage: string; taches: string } | undefined;
}

/** Textures recolorées, une par jeu de couleurs (partagées entre tous les clones). */
const TEXTURES = new Map<string, Texture>();

function textureRecoloree(source: Texture, pelage: string, taches: string): Texture {
  const cle = `${source.uuid}:${pelage}:${taches}`;
  const deja = TEXTURES.get(cle);
  if (deja) return deja;
  const image = source.image as CanvasImageSource & { width: number; height: number };
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return source;
  ctx.drawImage(image, 0, 0);
  const donnees = ctx.getImageData(0, 0, canvas.width, canvas.height);
  recolorerPixels(donnees.data, pelage, taches, canvas.width, canvas.height);
  ctx.putImageData(donnees, 0, 0);
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.flipY = source.flipY;
  t.wrapS = source.wrapS;
  t.wrapT = source.wrapT;
  t.anisotropy = 4;
  TEXTURES.set(cle, t);
  return t;
}

/** Clone l'objet avec des matières dont la texture est recolorée. */
function cloneTeint(scene: Object3D, pelage: string, taches: string): Object3D {
  const o = scene.clone(true);
  o.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial)) return;
    const mat = m.material.clone();
    if (mat.map) mat.map = textureRecoloree(mat.map, pelage, taches);
    m.material = mat;
  });
  return o;
}

function ModeleCharge({ nom, taille, axe = 'max', teinte }: PropsModele): JSX.Element {
  const { scene } = useGLTF(MODELES[nom], false, true);
  const { objet, echelle, decalage } = useMemo(() => {
    rendreMat(scene, nom !== 'cochon');
    const boite = new Box3().setFromObject(scene);
    const v = (p: Vector3) => [p.x, p.y, p.z] as const;
    const cadre = cadrer(v(boite.min), v(boite.max), taille, axe);
    // Les clones partagent géométries et matières : un seul chargement par modèle.
    const objet = teinte ? cloneTeint(scene, teinte.pelage, teinte.taches) : scene.clone(true);
    return { objet, ...cadre };
  }, [scene, taille, axe, teinte, nom]);
  return (
    <group position={decalage}>
      <primitive object={objet} scale={echelle} />
    </group>
  );
}

interface PropsSecours {
  secours: ReactNode;
  children: ReactNode;
}

/** Si le fichier ne se charge pas (réseau, WebGL…), on garde le modèle construit en code. */
class SecoursSiErreur extends Component<PropsSecours, { erreur: boolean }> {
  override state = { erreur: false };
  static getDerivedStateFromError() {
    return { erreur: true };
  }
  override render() {
    return this.state.erreur ? this.props.secours : this.props.children;
  }
}

/**
 * Un modèle Meshy, avec un modèle de secours (construit en code) affiché pendant le chargement
 * ou si le fichier ne se charge pas.
 */
export function Modele({
  secours,
  enveloppe = (m) => m,
  ...props
}: PropsModele & {
  secours: ReactNode;
  /** Ce qui entoure le modèle chargé (position, ombre…) ; le secours porte déjà les siens. */
  enveloppe?: (modele: ReactNode) => ReactNode;
}): JSX.Element {
  return (
    <SecoursSiErreur secours={secours}>
      <Suspense fallback={secours}>{enveloppe(<ModeleCharge {...props} />)}</Suspense>
    </SecoursSiErreur>
  );
}

/** Hauteur du cochon d'Inde Meshy, dans le repère du modèle construit en code (avant ECHELLE_COCHON). */
export const HAUT_MODELE_COCHON = 0.78;
