import { Component, Suspense, useMemo, type JSX, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  Box3,
  CanvasTexture,
  Color,
  Group,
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
import { variationCochon, type Variation } from './variation';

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
  /**
   * Cochon d'Inde : couleurs du pelage (le blanc et le gris-bleu du modèle sont remplacés) et
   * graine de sa variation unique (taches en plus, proportions).
   */
  cochon?: { pelage: string; taches: string; graine: string } | undefined;
}

/** Bruit 3D doux (valeur) pour dessiner les taches en plus, dans le repère du modèle. */
const GLSL_BRUIT = `
uniform vec3 uDecalage;
uniform float uFrequence;
uniform float uSeuil;
uniform vec3 uCouleurMotif;
uniform vec3 uPelage;
uniform vec3 uTaches;
uniform sampler2D uMapOrigine;
uniform vec3 uOeil;
uniform float uRayonOeil;
varying vec3 vPosModele;
float hachage(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float bruit(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hachage(i), hachage(i + vec3(1, 0, 0)), f.x),
        mix(hachage(i + vec3(0, 1, 0)), hachage(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hachage(i + vec3(0, 0, 1)), hachage(i + vec3(1, 0, 1)), f.x),
        mix(hachage(i + vec3(0, 1, 1)), hachage(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
`;

/**
 * Ajoute à la matière les taches propres à ce cochon d'Inde : un bruit 3D (graine = variation)
 * dessine des taches douces sur le duvet seulement (alpha 255 de la texture recolorée), en
 * gardant le grain du poil. Les yeux, les reflets et les roses (alpha 250) ne sont jamais couverts.
 */
/**
 * Œil droit dans le repère de la géométrie de popcorn.glb (l'autre est symétrique en x),
 * mesuré sur les sommets dont la texture est noire. Rayon un peu plus grand que la pupille.
 */
const OEIL = { centre: [0.37, 0.17, 0.82] as const, rayon: 0.16 };

function ajouterTaches(
  mat: MeshStandardMaterial,
  origine: Texture,
  v: Variation,
  pelage: string,
  taches: string,
  tailleGeo: number,
) {
  const cP = new Color(pelage);
  const cT = new Color(taches);
  const motif =
    v.motif.couleur === 'taches'
      ? cT.clone()
      : v.motif.couleur === 'pelage'
        ? cP.clone().lerp(cT, 0.25)
        : cP.clone().lerp(cT, 0.55);
  // Si la couleur des taches est presque celle du pelage, on fonce un peu pour qu'on les voie.
  if (v.motif.couleur === 'pelage') motif.multiplyScalar(0.8);
  const uniformes = {
    uDecalage: { value: new Vector3(...v.motif.decalage) },
    uFrequence: { value: v.motif.frequence / Math.max(tailleGeo, 1e-3) },
    uSeuil: { value: v.motif.seuil },
    uCouleurMotif: { value: motif },
    uPelage: { value: cP },
    uTaches: { value: cT },
    uMapOrigine: { value: origine },
    uOeil: { value: new Vector3(...OEIL.centre) },
    uRayonOeil: { value: OEIL.rayon },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPosModele;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPosModele = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_BRUIT}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          float duvet = step(0.99, sampledDiffuseColor.a);
          vec3 p = vPosModele * uFrequence + uDecalage;
          float b = 0.65 * bruit(p) + 0.35 * bruit(p * 2.3 + 7.1);
          float w = smoothstep(uSeuil, uSeuil + 0.05, b) * duvet;
          vec3 t = sampledDiffuseColor.rgb;
          float ref = distance(t, uPelage) < distance(t, uTaches) ? lum(uPelage) : lum(uTaches);
          float relief = clamp(lum(t) / max(ref, 0.02), 0.6, 1.4);
          diffuseColor.rgb = mix(diffuseColor.rgb, uCouleurMotif * relief, w);
          // Les yeux gardent leurs couleurs d'origine (pupille noire, reflet blanc).
          vec3 q = vec3(abs(vPosModele.x), vPosModele.yz);
          if (distance(q, uOeil) < uRayonOeil) {
            vec3 o = texture2D(uMapOrigine, vMapUv).rgb;
            float lo = lum(o);
            if (lo < 0.05 || lo > 0.6) diffuseColor.rgb = o * diffuse;
          }
          diffuseColor.a = 1.0;
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'foliii-taches';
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

/** Clone l'objet avec des matières recolorées et les taches propres à ce cochon d'Inde. */
function cloneCochon(scene: Object3D, pelage: string, taches: string, v: Variation): Object3D {
  const o = scene.clone(true);
  o.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial)) return;
    const mat = m.material.clone();
    const origine = mat.map;
    if (!origine) return;
    mat.map = textureRecoloree(origine, pelage, taches);
    m.geometry.computeBoundingBox();
    const g = m.geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3(1, 1, 1);
    ajouterTaches(mat, origine, v, pelage, taches, Math.max(g.x, g.y, g.z));
    m.material = mat;
  });
  return o;
}

function ModeleCharge({ nom, taille, axe = 'max', cochon }: PropsModele): JSX.Element {
  const { scene } = useGLTF(MODELES[nom], false, true);
  const pelage = cochon?.pelage;
  const taches = cochon?.taches;
  const graine = cochon?.graine;
  const cadre = useMemo(() => {
    rendreMat(scene, nom !== 'cochon');
    const boite = new Box3().setFromObject(scene);
    const v3 = (p: Vector3) => [p.x, p.y, p.z] as const;
    const { echelle, decalage } = cadrer(v3(boite.min), v3(boite.max), taille, axe);
    const variation = graine !== undefined ? variationCochon(graine) : undefined;
    // Les clones partagent les géométries : un seul chargement par modèle.
    const objet =
      variation && pelage && taches
        ? cloneCochon(scene, pelage, taches, variation)
        : scene.clone(true);
    objet.scale.setScalar(echelle);
    const cadre = new Group();
    cadre.position.set(...decalage);
    cadre.add(objet);
    if (variation) cadre.scale.set(...variation.echelle);
    cadre.updateMatrixWorld(true);
    return cadre;
  }, [scene, taille, axe, pelage, taches, graine, nom]);
  return <primitive object={cadre} />;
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
