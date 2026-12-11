import { Component, Suspense, useMemo, type JSX, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  Box3,
  Color,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { textureFibres } from './partage';
import { COULEURS_PELAGE, TYPES_ROBE, variationCochon, type Variation } from './variation';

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
   * Cochon d'Inde : couleurs du héros et graine de sa variation unique (robe, proportions).
   * Une graine qui n'est pas celle d'un héros tire une robe au hasard.
   */
  cochon?: { pelage: string; taches: string; graine: string } | undefined;
}

/** Bruit 3D doux (valeur) et robe du pelage, dans le repère du modèle. */
const GLSL_ROBE = `
uniform float uType;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec3 uBlanc;
uniform float uListe;
uniform vec3 uDecalage;
uniform float uFrequence;
uniform float uSeuil;
uniform vec3 uOeil;
uniform float uRayonOeil;
uniform float uFlou;
uniform vec3 uRosePale;
uniform vec3 uRoseJoue;
varying vec3 vPosModele;
varying vec3 vTrait;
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
float taches(vec3 p) { return 0.65 * bruit(p) + 0.35 * bruit(p * 2.3 + 7.1); }
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 robe(vec3 q) {
  // Bords des zones ondulés, jamais des traits droits.
  vec3 d = uDecalage;
  vec3 w = q + 0.12 * (vec3(bruit(q * 2.0 + d), bruit(q * 2.0 + d + 11.0), bruit(q * 2.0 + d + 23.0)) - 0.5);
  float n1 = taches(q * uFrequence + d);
  float n2 = taches(q * uFrequence * 1.3 + d + 31.0);
  float t1 = smoothstep(uSeuil, uSeuil + 0.06, n1);
  vec3 c = uC1;
  if (uType < 0.5) {
    // unicolore
  } else if (uType < 1.5) {
    c = mix(uC1, uC2, t1);
  } else if (uType < 2.5) {
    c = mix(uC1, uC2, t1);
    c = mix(c, uC3, smoothstep(uSeuil + 0.04, uSeuil + 0.1, n2) * (1.0 - t1));
  } else if (uType < 3.5) {
    // agouti : poil tiqueté, ventre clair
    float tic = 0.6 * bruit(q * 70.0 + d) + 0.4 * bruit(q * 160.0 + d);
    c = mix(mix(uC1, uC2, 0.55), uC1, smoothstep(0.25, 0.6, tic));
    c = mix(c, uC3, smoothstep(-0.15, -0.55, w.y));
  } else if (uType < 4.5) {
    // masque : dessus de la tête et tour des yeux
    float tete = smoothstep(0.28, 0.42, w.z) * smoothstep(-0.04, 0.1, w.y);
    c = mix(uC1, uC2, tete);
  } else if (uType < 5.5) {
    // ceinture : couleur partout sauf une bande claire au milieu du corps
    float bande = 1.0 - smoothstep(0.2, 0.28, abs(w.z + 0.05 - 0.3 * (uSeuil - 0.5)));
    c = mix(uC2, uC1, bande);
  } else {
    // rouan : petits points blancs
    float pt = smoothstep(0.7, 0.74, bruit(q * 26.0 + d));
    c = mix(uC1, uC2, pt * 0.85);
  }
  // Liste blanche : du front au nez, au milieu.
  // Plus fine entre les yeux, plus large sur le museau, pas au-delà du dessus de la tête.
  float largeur = mix(0.13, 0.07, smoothstep(-0.1, 0.35, q.y));
  float liste = uListe * (1.0 - smoothstep(largeur, largeur + 0.05, abs(w.x)))
    * smoothstep(0.45, 0.62, q.z) * (1.0 - smoothstep(0.45, 0.6, q.y));
  c = mix(c, uBlanc, liste);
  // Légères variations de ton, comme un vrai pelage (jamais tout à fait uni).
  return c * (0.94 + 0.12 * bruit(q * 3.0 + d + 47.0));
}
`;

/**
 * Œil droit dans le repère de la géométrie de popcorn.glb (l'autre est symétrique en x),
 * mesuré sur les sommets dont la texture est noire. Rayon un peu plus grand que la pupille.
 */
/** Flou de la texture pour reconnaître le tour des pupilles (biais de mipmap : 3 ≈ 8 texels). */
const FLOU_TRAITS = 3.0;

/** Roses des traits (nez, oreilles, pattes / joues), en aplats doux. */
const ROSES = { pale: '#f0b3ba', joue: '#e8737d' };

const OEIL = { centre: [0.37, 0.17, 0.82] as const, rayon: 0.16 };

/**
 * Pelage entièrement dessiné par le shader (robe du cochon + grain du poil) : aucune couleur du
 * pelage n'est lue dans la texture, donc aucun liseré ni contour hérité du modèle d'origine.
 * Les traits roses viennent de l'attribut de sommet _TRAIT (aplats de deux roses) ; la texture ne
 * sert plus qu'aux yeux (noir et reflet).
 */
function ajouterRobe(mat: MeshStandardMaterial, v: Variation, tailleGeo: number) {
  const r = v.robe;
  const uniformes = {
    uType: { value: TYPES_ROBE.indexOf(r.type) },
    uC1: { value: new Color(r.couleurs[0]) },
    uC2: { value: new Color(r.couleurs[1]) },
    uC3: { value: new Color(r.couleurs[2]) },
    uBlanc: { value: new Color(COULEURS_PELAGE.blanc) },
    uListe: { value: r.liste ? 1 : 0 },
    uDecalage: { value: new Vector3(...r.decalage) },
    uFrequence: { value: r.frequence / Math.max(tailleGeo / 2, 1e-3) },
    uSeuil: { value: r.seuil },
    uOeil: { value: new Vector3(...OEIL.centre) },
    uRayonOeil: { value: OEIL.rayon },
    uFlou: { value: FLOU_TRAITS },
    uRosePale: { value: new Color(ROSES.pale) },
    uRoseJoue: { value: new Color(ROSES.joue) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPosModele;\nattribute vec3 _trait;\nvarying vec3 vTrait;',
      )
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvPosModele = position;\nvTrait = _trait;',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${GLSL_ROBE}`)
      .replace(
        '#include <map_fragment>',
        `#include <map_fragment>
        {
          // Traits roses (nez, bouche, joues, oreilles, pattes) : lus une fois dans la texture par
          // sommet, puis lissés sur le maillage (tools/meshy/lisser.mjs, attribut _TRAIT). Le
          // seuil anticrénelé suit la surface : bords ronds, sans points ni bords rugueux.
          float fw = max(fwidth(vTrait.x), 1e-4);
          float rose = smoothstep(0.5 - fw, 0.5 + fw, vTrait.x);
          // Texture floutée : seulement pour reconnaître le tour des pupilles.
          vec3 flou = texture2D(map, vMapUv, uFlou).rgb;
          float l = lum(pow(max(flou, 0.0), vec3(1.0 / 2.2)));
          // Pour les yeux, la texture nette (pupille noire bien découpée).
          vec3 sn = pow(max(sampledDiffuseColor.rgb, 0.0), vec3(1.0 / 2.2));
          float ln = lum(sn);
          // Le noir n'existe que dans les yeux : ailleurs, les taches sombres du modèle sont ignorées.
          vec3 qs = vec3(abs(vPosModele.x), vPosModele.yz);
          float sombre = (1.0 - smoothstep(0.14, 0.22, ln)) * step(distance(qs, uOeil), uRayonOeil * 1.1);
          float trait = max(rose, sombre);
          // Couleur des traits roses : deux aplats (rose pâle du nez, des oreilles, des pattes et
          // rose vif des joues), choisis par la position sur le visage. Le modèle Meshy avait des
          // bords clairs et un grain rugueux peints sur ces formes : on ne les lit plus.
          vec3 pj = vPosModele;
          float joue = smoothstep(0.24, 0.3, abs(pj.x)) * smoothstep(-0.45, -0.35, pj.y)
            * (1.0 - smoothstep(0.08, 0.16, pj.y)) * smoothstep(0.4, 0.5, pj.z);
          vec3 vgrain = vPosModele * 60.0;
          vec3 couleurRose = mix(uRosePale, uRoseJoue, joue) * (0.97 + 0.06 * bruit(vgrain));
          vec3 couleurTrait = mix(couleurRose * diffuse, diffuseColor.rgb, sombre);
          vec3 q = vPosModele;
          // L'œil (pupille et reflet blanc) garde les couleurs de la texture.
          vec3 qo = vec3(abs(q.x), q.yz);
          float dOeil = distance(qo, uOeil);
          if (dOeil < uRayonOeil * 0.62 || (dOeil < uRayonOeil && (ln > 0.6 || (l < 0.3 && sn.b - sn.r < 0.04)))) { trait = 1.0; couleurTrait = diffuseColor.rgb; }
          // Grain du poil : bruit 3D très fin (doux, pas de traits).
          vec3 pg = q * 80.0;
          float grain = 1.0 + 0.22 * (0.6 * bruit(pg) + 0.4 * bruit(pg * 2.7) - 0.5);
          vec3 pelage = robe(q) * grain * diffuse;
          diffuseColor.rgb = mix(pelage, couleurTrait, trait);
          diffuseColor.a = 1.0;
        }`,
      );
  };
  mat.customProgramCacheKey = () => 'foliii-robe';
}

/** Clone l'objet avec une matière dont le pelage est la robe propre à ce cochon d'Inde. */
function cloneCochon(scene: Object3D, v: Variation): Object3D {
  const o = scene.clone(true);
  o.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial)) return;
    const mat = m.material.clone();
    if (!mat.map) return;
    m.geometry.computeBoundingBox();
    const g = m.geometry.boundingBox?.getSize(new Vector3()) ?? new Vector3(2, 2, 2);
    ajouterRobe(mat, v, Math.max(g.x, g.y, g.z));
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
    const variation =
      graine !== undefined
        ? variationCochon(graine, pelage && taches ? { pelage, taches } : undefined)
        : undefined;
    // Les clones partagent les géométries : un seul chargement par modèle.
    const objet = variation ? cloneCochon(scene, variation) : scene.clone(true);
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
