import { Component, Suspense, useEffect, useMemo, type JSX, type ReactNode } from 'react';
import { useGLTF } from '@react-three/drei';
import {
  Box3,
  Color,
  Euler,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  Quaternion,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Vector3,
  type Object3D,
} from 'three';
import { MANTEAUX, type Manteau, type MondeId, type TypeId } from '@foliii/content';
import { cadrerEmprise, type ReglageCadre } from './constructionsScene';
import { textureFibres } from './partage';
import { COULEURS_PELAGE, TYPES_ROBE, variationCochon, type Variation } from './variation';

/**
 * Modèles 3D générés avec Meshy (image → 3D) à partir des images de référence Gemini,
 * allégés (4 à 20 k triangles, textures WebP 512 à 1024, compression meshopt).
 * Sources et réglages : `tools/meshy/`. Tous regardent vers +z (vers la caméra).
 */
export const MODELES = {
  // Un seul cochon d'Inde (celui de Popcorn, au duvet préféré de Fabio), recoloré pour chacun.
  cochon: '/modeles/popcorn.glb',
  piquou: '/modeles/piquou.glb',
  cabane: '/modeles/cabane.glb',
  // La cabane qui grandit (niveaux 2 à 4, section 9.1) : chargées seulement au besoin.
  cabane2: '/modeles/cabane-2.glb',
  cabane3: '/modeles/cabane-3.glb',
  cabane4: '/modeles/cabane-4.glb',
  cloture: '/modeles/cloture.glb',
  foin: '/modeles/foin.glb',
  gamelle: '/modeles/gamelle.glb',
  biberon: '/modeles/biberon.glb',
  mangeoire: '/modeles/mangeoire.glb',
  abreuvoir: '/modeles/abreuvoir.glb',
  // Porte magique des villageois (et plus tard des voyages vers les mondes).
  porte: '/modeles/porte-arche.glb',
  // Constructions de J6 (constructionsScene.ts) : chargées seulement au besoin.
  cachetteMaison: '/modeles/jeux-maison.glb',
  cachetteFoin: '/modeles/jeux-foin.glb',
  jouets: '/modeles/jeux-jouets.glb',
  tunnel: '/modeles/jeux-tunnel.glb',
  solDoux: '/modeles/jeux-sol.glb',
  aireJeu: '/modeles/jeux-aire.glb',
  // Villageois du marché (rendus Gemini VILLAGEOIS-*, validés par Fabio le 15 décembre 2026).
  villageoisMamieRose: '/modeles/villageois-mamie-rose.glb',
  villageoisInes: '/modeles/villageois-ines.glb',
  villageoisTao: '/modeles/villageois-tao.glb',
  villageoisMarius: '/modeles/villageois-marius.glb',
} as const;

export type NomModele = keyof typeof MODELES;

/**
 * Jeu léger : silhouettes d'ombre allégées (`tools/meshy/ombre.mjs`, 10 à 25 % des triangles,
 * écart de forme sous 0,2 %). Le soleil dessine celles-ci dans sa carte d'ombre (floue) au lieu
 * des modèles complets ; à l'écran, on voit toujours le modèle complet.
 */
const OMBRES: Partial<Record<NomModele, string>> = {
  cochon: '/modeles/popcorn-ombre.glb',
  piquou: '/modeles/piquou-ombre.glb',
  cabane: '/modeles/cabane-ombre.glb',
  cabane2: '/modeles/cabane-2-ombre.glb',
  cabane3: '/modeles/cabane-3-ombre.glb',
  cabane4: '/modeles/cabane-4-ombre.glb',
  cloture: '/modeles/cloture-ombre.glb',
  porte: '/modeles/porte-arche-ombre.glb',
  villageoisMamieRose: '/modeles/villageois-mamie-rose-ombre.glb',
  villageoisInes: '/modeles/villageois-ines-ombre.glb',
  villageoisTao: '/modeles/villageois-tao-ombre.glb',
  villageoisMarius: '/modeles/villageois-marius-ombre.glb',
};

/** Calque des silhouettes d'ombre : la caméra ne le voit pas (ni les appuis), le soleil si. */
export const CALQUE_OMBRE = 1;
/** Calques vus par la caméra d'ombre du soleil : la scène (0) et les silhouettes (1). */
export const CALQUES_SOLEIL = 0b11;
/** Matière des silhouettes : jamais dessinée à l'écran (le passage d'ombre prend la sienne). */
const MAT_SILHOUETTE = new MeshBasicMaterial();

/** Maillages d'une silhouette d'ombre, avec leur place dans le modèle. */
function lireSilhouette(ombre: Object3D): Array<{ mesh: Mesh; matrice: Matrix4 }> {
  ombre.updateMatrixWorld(true);
  const liste: Array<{ mesh: Mesh; matrice: Matrix4 }> = [];
  ombre.traverse((o) => {
    if (o instanceof Mesh) liste.push({ mesh: o, matrice: o.matrixWorld.clone() });
  });
  return liste;
}

/** Le modèle ne porte plus d'ombre lui-même : sa silhouette allégée la porte à sa place. */
function ajouterSilhouette(objet: Object3D, ombre: Object3D) {
  objet.traverse((o) => {
    if (o instanceof Mesh) o.castShadow = false;
  });
  for (const { mesh, matrice } of lireSilhouette(ombre)) {
    const s = new Mesh(mesh.geometry, MAT_SILHOUETTE);
    s.matrixAutoUpdate = false;
    s.matrix.copy(matrice);
    s.layers.set(CALQUE_OMBRE);
    s.castShadow = true;
    s.name = 'silhouette-ombre';
    objet.add(s);
  }
}

/**
 * Modèles chargés seulement quand on en a besoin (les constructions de J6 : achetées ou
 * achetables, voir `prechargerModele`), pas au démarrage. Les cabanes Meshy (cabane, cabane2 à 4)
 * ne servent plus depuis la maison en modules faite en code (19 décembre 2026) : jamais chargées.
 */
const A_LA_DEMANDE: ReadonlySet<NomModele> = new Set([
  'cabane',
  'cabane2',
  'cabane3',
  'cabane4',
  'cachetteMaison',
  'cachetteFoin',
  'jouets',
  'tunnel',
  'solDoux',
  'aireJeu',
]);

// Jeu léger : les autres modèles et leurs silhouettes se téléchargent dès le chargement du code,
// en même temps (et pas l'un après l'autre au fil de l'affichage de la scène).
for (const nom of Object.keys(MODELES) as NomModele[]) {
  if (A_LA_DEMANDE.has(nom)) continue;
  useGLTF.preload(MODELES[nom], false, true);
  const ombre = OMBRES[nom];
  if (ombre) useGLTF.preload(ombre, false, true);
}

/** Télécharge un modèle (et sa silhouette) en avance, sans l'afficher. */
export function prechargerModele(nom: NomModele): void {
  useGLTF.preload(MODELES[nom], false, true);
  const ombre = OMBRES[nom];
  if (ombre) useGLTF.preload(ombre, false, true);
}

/** Fichier chargé pour la silhouette (le modèle lui-même s'il n'en a pas : rien de plus à charger). */
function urlSilhouette(nom: NomModele): string {
  return OMBRES[nom] ?? MODELES[nom];
}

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
 * Cadrage d'une brique de la grille : échelle (x, y, z) de `cadrerEmprise` et décalage qui pose
 * le modèle au sol (y = 0), centré sur son emprise.
 */
function cadrerSol(
  min: readonly [number, number, number],
  max: readonly [number, number, number],
  largeur: number,
  profondeur: number,
  r: ReglageCadre,
): { echelle: readonly [number, number, number]; decalage: [number, number, number] } {
  const dims = [max[0] - min[0], max[1] - min[1], max[2] - min[2]] as const;
  const echelle = cadrerEmprise(dims, largeur, profondeur, r);
  return {
    echelle,
    decalage: [
      (-(min[0] + max[0]) / 2) * echelle[0],
      -min[1] * echelle[1],
      (-(min[2] + max[2]) / 2) * echelle[2],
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
   * Cochon d'Inde : graine de sa variation unique (son identifiant : robe, proportions) et sa
   * race (robes, teintes et pelage du contenu). Une graine de héros garde la robe du héros.
   */
  cochon?: { graine: string; type?: TypeId | undefined } | undefined;
  /**
   * Porte une ombre en direct (par défaut). `false` pour un objet léger qui n'a que son ombre
   * douce au sol (objets déplaçables : foin, gamelle, biberon, mangeoire, abreuvoir).
   */
  ombre?: boolean | undefined;
  /**
   * Brique de la grille (constructions de J6) : le modèle remplit cette emprise (largeur selon x,
   * profondeur selon z, en unités) moins sa marge, sous sa hauteur maximale (`cadrerEmprise`).
   * Remplace `taille` et `axe`.
   */
  emprise?: (ReglageCadre & { largeur: number; profondeur: number }) | undefined;
  /**
   * Recoloration par la clarté de la texture (porte de glace, J7) : les parties sombres du modèle
   * prennent la couleur `sombre`, les claires la couleur `clair`. Le même modèle Meshy (même
   * gabarit) devient une autre matière, sans nouveau fichier.
   */
  teinte?: Teinte | undefined;
}

/** Deux couleurs (palette) : clarté basse de la texture → `sombre`, haute → `clair`. */
export interface Teinte {
  sombre: string;
  clair: string;
}

/** Clone les matières d'un objet en les recolorant par la clarté de leur texture (`Teinte`). */
function teinter(objet: Object3D, t: Teinte) {
  objet.traverse((m) => {
    if (!(m instanceof Mesh) || !(m.material instanceof MeshStandardMaterial)) return;
    const mat = m.material.clone();
    const sombre = new Color(t.sombre);
    const clair = new Color(t.clair);
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uSombre = { value: sombre };
      shader.uniforms.uClair = { value: clair };
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          '#include <common>\nuniform vec3 uSombre;\nuniform vec3 uClair;',
        )
        .replace(
          '#include <map_fragment>',
          `#include <map_fragment>
          {
            float l = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
            diffuseColor.rgb = mix(uSombre, uClair, smoothstep(0.42, 0.82, l));
          }`,
        );
    };
    mat.customProgramCacheKey = () => 'foliii-teinte';
    mat.userData.robePropre = true;
    m.material = mat;
  });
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
uniform float uDuvet;
uniform float uFrise;
uniform float uRosettes;
uniform float uCouronne;
uniform vec3 uFront;
uniform float uBrillant;
uniform int uManteau1;
uniform int uManteau2;
uniform float uEtoiles;
uniform vec3 uEtoile;
uniform vec3 uMilieu1;
uniform vec3 uBord1;
uniform vec3 uDetail1;
uniform vec3 uMilieu2;
uniform vec3 uBord2;
uniform vec3 uDetail2;
uniform float uLong;
uniform float uArriere;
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
vec3 hachage3(vec3 p) {
  return vec3(hachage(p), hachage(p + 17.31), hachage(p + 41.73));
}
// Rosettes de l'Abyssin : cellules rondes (distance au centre de la rosette la plus proche,
// et écart avec la deuxième, qui dessine la petite crête où deux tourbillons se rencontrent).
vec2 cellules(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int x = -1; x <= 1; x++)
  for (int y = -1; y <= 1; y++)
  for (int z = -1; z <= 1; z++) {
    vec3 o = vec3(float(x), float(y), float(z));
    vec3 r = o + 0.15 + 0.7 * hachage3(i + o) - f;
    float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) { d2 = d; }
  }
  return vec2(sqrt(d1), sqrt(d2));
}
float taches(vec3 p) { return 0.65 * bruit(p) + 0.35 * bruit(p * 2.3 + 7.1); }
// Une étoile à cinq branches rondes : distance à son bord (négative dedans), taille r.
float etoile5(vec2 p, float r, float tour) {
  float a = atan(p.x, p.y) + tour;
  float part = 1.2566371;
  a = abs(mod(a + part * 0.5, part) - part * 0.5) / (part * 0.5);
  // Du bout de la branche (a = 0) au creux (a = 1), en douceur.
  return length(p) - r * mix(1.0, 0.5, smoothstep(0.0, 1.0, pow(a, 0.75)));
}
float lum(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// Huit étoiles brodées sur le dos et les flancs (autour du corps, puis le long) : 1 dedans.
float etoiles(vec3 q) {
  vec3 d = uDecalage;
  vec2 u = vec2(atan(q.x, q.y + 0.35) * 0.62, q.z);
  vec2 g = 0.05 * (vec2(bruit(d), bruit(d + 9.0)) - 0.5);
  float e = etoile5(u - vec2(0.02, -0.12) - g, 0.19, d.x);
  e = min(e, etoile5(u - vec2(0.36, 0.16) + g, 0.13, d.y));
  e = min(e, etoile5(u - vec2(-0.4, 0.06) - g, 0.14, d.z));
  e = min(e, etoile5(u - vec2(0.42, -0.36) - g, 0.14, d.y + 1.0));
  e = min(e, etoile5(u - vec2(-0.38, -0.46) + g, 0.12, d.x + 1.0));
  e = min(e, etoile5(u - vec2(-0.04, -0.62) + g, 0.11, d.z + 1.0));
  e = min(e, etoile5(u - vec2(0.7, -0.08) + g, 0.11, d.x + 2.0));
  e = min(e, etoile5(u - vec2(-0.74, -0.2) - g, 0.12, d.z + 2.0));
  return 1.0 - smoothstep(-0.008, 0.012, e);
}
// Le manteau d'un monde (1 glace, 2 lave, 3 feuilles, 4 ciel de nuit), à la hauteur h de son bord.
vec3 manteau(int monde, vec3 milieu, vec3 bord, vec3 detail, vec3 q, float h) {
  vec3 d = uDecalage;
  vec3 g = mix(bord, milieu, smoothstep(0.0, 0.3, h));
  if (monde == 1) return mix(g, detail, 0.9 * smoothstep(0.76, 0.82, bruit(q * 15.0 + d + 5.0)));
  if (monde == 2) {
    // Des veines dorées qui se rejoignent, comme la lave entre deux croûtes.
    float v = abs(bruit(q * 5.5 + d + 3.0) - 0.5) + 0.25 * abs(bruit(q * 12.0 + d) - 0.5);
    return mix(g, detail, 1.0 - smoothstep(0.03, 0.1, v));
  }
  if (monde == 3) {
    // Des feuilles rondes en écailles, une nervure claire, et quelques fleurs.
    vec2 u = vec2(atan(q.x, q.y + 0.35) * 0.62, -q.z) * 5.2 + d.xy;
    float rang = floor(u.y);
    float colonne = u.x + 0.5 * mod(rang, 2.0);
    vec2 f = vec2(fract(colonne) - 0.5, fract(u.y));
    float feuille = length(vec2(f.x * 1.75, f.y - 0.12));
    g *= 1.0 - 0.38 * smoothstep(0.55, 0.95, feuille);
    g = mix(g, milieu * 1.25, 0.5 * (1.0 - smoothstep(0.02, 0.06, abs(f.x))) * step(f.y, 0.7));
    // Une feuille sur sept porte une fleur : cinq pétales ronds et un cœur jaune.
    float sort = hachage(vec3(floor(colonne), rang, 3.0));
    if (sort < 0.86) return g;
    vec2 p = f - vec2(0.0, 0.5);
    g = mix(g, detail, 1.0 - smoothstep(-0.03, 0.03, etoile5(p, 0.46, sort * 40.0)));
    return mix(g, vec3(1.0, 0.72, 0.18), 1.0 - smoothstep(0.1, 0.14, length(p)));
  }
  return mix(g, detail, etoiles(q));
}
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
  // Abyssin : rosettes rondes. Crête plus claire où deux tourbillons se rencontrent (le poil s'y
  // dresse et accroche la lumière), petits cercles de poils, cœur un peu plus sombre.
  if (uRosettes > 0.5) {
    vec2 cl = cellules(q * 3.0 + d * 0.01);
    float crete = 1.0 - smoothstep(0.0, 0.42, cl.y - cl.x);
    float tour = 0.5 + 0.5 * cos(cl.x * 22.0);
    float coeur = 1.0 - smoothstep(0.05, 0.32, cl.x);
    // Sur un poil clair, la crête est un peu plus sombre (ombre douce) ; sur un poil foncé, plus claire.
    vec3 bord = lum(c) > 0.55 ? c * 0.8 : c * 1.5 + 0.07;
    c = mix(c, bord, crete * 0.5);
    c *= (1.0 - 0.08 * (1.0 - tour) * (1.0 - crete)) * (1.0 - 0.14 * coeur);
  }
  // Couronné : une rosette ronde et claire sur le front (bord doux, jamais pointue), avec de
  // petits cercles de poils qui tournent autour de son centre.
  if (uCouronne > 0.5) {
    float df = distance(q, uFront);
    float disque = 1.0 - smoothstep(0.17, 0.24, df);
    float tour = 0.5 + 0.5 * cos(df * 70.0);
    // Petit liseré d'ombre douce autour : la rosette se dresse un peu.
    float anneau = smoothstep(0.15, 0.22, df) * (1.0 - smoothstep(0.22, 0.3, df));
    c *= 1.0 - 0.22 * anneau;
    c = mix(c, uBlanc * (0.93 + 0.07 * tour), disque * 0.95);
  }
  // Doré : petites paillettes qui brillent doucement.
  if (uBrillant > 0.5) {
    float p = smoothstep(0.82, 0.9, bruit(q * 46.0 + d));
    c = mix(c, vec3(1.0, 0.97, 0.82), p * 0.55);
  }
  // Hybride : le manteau de son monde descend du dos en festons ronds, et laisse la tête et le bas
  // du corps aux couleurs de la race. Deux mondes : un de chaque côté, bord ondulé sur le dos.
  if (uManteau1 > 0) {
    float bord = 0.02 + 0.6 * smoothstep(0.2, 0.62, q.z) + 0.55 * (bruit(q * 4.2 + d) - 0.5);
    float h = q.y - bord;
    float pose = smoothstep(-0.03, 0.05, h);
    float relief = 0.88 + 0.2 * smoothstep(0.0, 0.8, lum(c));
    vec3 g = manteau(uManteau1, uMilieu1, uBord1, uDetail1, q, h);
    if (uManteau2 > 0) {
      vec3 g2 = manteau(uManteau2, uMilieu2, uBord2, uDetail2, q, h);
      float cote = q.x + 0.3 * (bruit(vec3(2.0, 2.0, q.z * 4.0) + d) - 0.5);
      g = mix(g, g2, smoothstep(-0.02, 0.02, cote));
    }
    // On garde un peu du relief de la robe (rosettes, taches) sous le manteau.
    c = mix(c, g * relief, pose * 0.94);
  }
  // Comète : des étoiles brodées sur le dos et les flancs.
  if (uEtoiles > 0.5) c = mix(c, uEtoile, etoiles(q));
  // Légères variations de ton, comme un vrai pelage (jamais tout à fait uni).
  return c * (0.94 + 0.12 * bruit(q * 3.0 + d + 47.0));
}
// Relief lumineux du poil selon la race : grain fin (plus ou moins fort selon le duvet),
// bouclettes (Teddy, Rex), rosettes (Abyssin), mèches longues (Péruvien, Sheltie).
float relief(vec3 q) {
  vec3 pg = q * 80.0;
  float amp = min(0.3, 0.06 + 0.6 * uDuvet);
  float g = 1.0 + amp * (0.6 * bruit(pg) + 0.4 * bruit(pg * 2.7) - 0.5);
  if (uFrise > 0.5) {
    // Bouclettes : petites boules douces serrées.
    float b = bruit(q * 34.0 + uDecalage);
    float boucle = abs(2.0 * bruit(q * 58.0 + uDecalage) - 1.0);
    g *= 1.0 + 0.16 * (b - 0.5) + 0.14 * (0.5 - boucle);
  }
  if (uLong > 0.0) {
    // Mèches : bruit étiré le long des poils (vers le bas, ou vers l'arrière pour le Sheltie).
    vec3 e = mix(vec3(24.0, 2.5, 24.0), vec3(24.0, 24.0, 2.5), uArriere);
    float m = 0.6 * bruit(q * e + uDecalage) + 0.4 * bruit(q * e * 2.3 + uDecalage);
    g = mix(g, 1.0 + 0.45 * (m - 0.5), uLong);
  }
  return g;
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

/** Milieu du front (repère de la géométrie de popcorn.glb) : rosette du Couronné. */
const FRONT = [0, 0.42, 0.78] as const;

/** Les manteaux des mondes, dans l'ordre que lit le shader (`manteau` dans GLSL_ROBE). */
const ORDRE_MANTEAUX: readonly MondeId[] = ['neige', 'volcan', 'jungle', 'espace'];
const numeroManteau = (m: MondeId | undefined) => (m ? ORDRE_MANTEAUX.indexOf(m) + 1 : 0);
const teinteManteau = (m: MondeId | undefined, quoi: keyof Manteau) => ({
  value: new Color(m ? MANTEAUX[m][quoi] : COULEURS_PELAGE.blanc),
});

/**
 * Pelage entièrement dessiné par le shader (robe du cochon + grain du poil) : aucune couleur du
 * pelage n'est lue dans la texture, donc aucun liseré ni contour hérité du modèle d'origine.
 * Les traits roses viennent de l'attribut de sommet _TRAIT (aplats de deux roses) ; la texture ne
 * sert plus qu'aux yeux (noir et reflet).
 */
function ajouterRobe(mat: MeshStandardMaterial, v: Variation, boite: Box3) {
  const r = v.robe;
  const p = v.pelage;
  const centre = boite.getCenter(new Vector3());
  const demi = boite.getSize(new Vector3()).multiplyScalar(0.5);
  const tailleGeo = 2 * Math.max(demi.x, demi.y, demi.z);
  if (p.brillant) {
    // Or doux : un peu de brillant, sans devenir du plastique.
    mat.roughness = 0.5;
    mat.metalness = 0.18;
  }
  const [m1, m2] = p.manteaux ?? [];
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
    uDuvet: { value: p.duvet },
    uFrise: { value: p.frise ? 1 : 0 },
    uRosettes: { value: p.rosettes ? 1 : 0 },
    uCouronne: { value: p.couronne ? 1 : 0 },
    uFront: { value: new Vector3(...FRONT) },
    uBrillant: { value: p.brillant ? 1 : 0 },
    uManteau1: { value: numeroManteau(m1) },
    uManteau2: { value: numeroManteau(m2) },
    uMilieu1: teinteManteau(m1, 'milieu'),
    uBord1: teinteManteau(m1, 'bord'),
    uDetail1: teinteManteau(m1, 'detail'),
    uMilieu2: teinteManteau(m2, 'milieu'),
    uBord2: teinteManteau(m2, 'bord'),
    uDetail2: teinteManteau(m2, 'detail'),
    uEtoiles: { value: p.etoiles ? 1 : 0 },
    uEtoile: { value: new Color(p.etoiles ?? COULEURS_PELAGE.blanc) },
    uLong: { value: p.long },
    uArriere: { value: p.arriere ? 1 : 0 },
    uCentre: { value: centre },
    uDemi: { value: demi },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniformes);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vPosModele;
attribute vec3 _trait;
varying vec3 vTrait;
uniform float uLong;
uniform float uArriere;
uniform vec3 uCentre;
uniform vec3 uDemi;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vPosModele = position;
vTrait = _trait;
if (uLong > 0.0) {
  // Poils longs : une jupe de poils plus épaisse en bas du corps (et vers l'arrière pour le
  // Sheltie). Le déplacement ne dépend que de la position : aucune couture ne s'ouvre.
  vec3 rel = (position - uCentre) / uDemi;
  float bas = 1.0 - smoothstep(-0.75, 0.3, rel.y);
  vec2 dir = rel.xz;
  float l = length(dir);
  dir = l > 1e-4 ? dir / l : vec2(0.0);
  transformed.xz += dir * uDemi.xz * uLong * 0.2 * bas * min(l * 2.0, 1.0);
  transformed.z -= uArriere * uLong * uDemi.z * 0.2 * smoothstep(0.0, -1.0, rel.z);
}`,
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
          // Grain du poil selon la race (doux, pas de traits).
          vec3 pelage = robe(q) * relief(q) * diffuse;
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
    const boite = m.geometry.boundingBox ?? new Box3(new Vector3(-1, -1, -1), new Vector3(1, 1, 1));
    ajouterRobe(mat, v, boite);
    mat.userData.robePropre = true;
    m.material = mat;
  });
  return o;
}

function ModeleCharge({
  nom,
  taille,
  axe = 'max',
  cochon,
  ombre: porteOmbre = true,
  emprise,
  teinte,
}: PropsModele): JSX.Element {
  const { scene } = useGLTF(MODELES[nom], false, true);
  const { scene: ombre } = useGLTF(urlSilhouette(nom), false, true);
  const silhouette = OMBRES[nom] ? ombre : null;
  const graine = cochon?.graine;
  const type = cochon?.type;
  // Valeurs simples pour la mémoire (l'objet `emprise` change à chaque rendu).
  const eL = emprise?.largeur;
  const eP = emprise?.profondeur;
  const eM = emprise?.marge;
  const eH = emprise?.hauteurMax;
  const eE = emprise?.etirementMax;
  const tS = teinte?.sombre;
  const tC = teinte?.clair;
  const cadre = useMemo(() => {
    rendreMat(scene, nom !== 'cochon');
    const boite = new Box3().setFromObject(scene);
    const v3 = (p: Vector3) => [p.x, p.y, p.z] as const;
    const { echelle, decalage } =
      eL !== undefined && eP !== undefined
        ? cadrerSol(v3(boite.min), v3(boite.max), eL, eP, {
            marge: eM ?? 0,
            hauteurMax: eH ?? Infinity,
            etirementMax: eE ?? 1,
          })
        : (() => {
            const c = cadrer(v3(boite.min), v3(boite.max), taille, axe);
            return { echelle: [c.echelle, c.echelle, c.echelle] as const, decalage: c.decalage };
          })();
    const variation = graine !== undefined ? variationCochon(graine, type) : undefined;
    // Les clones partagent les géométries : un seul chargement par modèle.
    const objet = variation ? cloneCochon(scene, variation) : scene.clone(true);
    if (tS !== undefined && tC !== undefined) teinter(objet, { sombre: tS, clair: tC });
    if (silhouette) ajouterSilhouette(objet, silhouette);
    if (!porteOmbre) {
      objet.traverse((o) => {
        if (o instanceof Mesh) o.castShadow = false;
      });
    }
    objet.scale.set(...echelle);
    const cadre = new Group();
    cadre.position.set(...decalage);
    cadre.add(objet);
    if (variation) cadre.scale.set(...variation.echelle);
    cadre.updateMatrixWorld(true);
    return cadre;
  }, [scene, silhouette, taille, axe, graine, type, nom, porteOmbre, eL, eP, eM, eH, eE, tS, tC]);
  // Les matières clonées par cochon d'Inde (robe) sont libérées quand il quitte la scène
  // (vacances au Pérou) ou change de robe : sinon elles s'accumulent au fil des naissances.
  useEffect(() => {
    if (graine === undefined && tS === undefined) return;
    return () => {
      cadre.traverse((m) => {
        // Seulement les matières propres à ce cochon : les autres sont partagées.
        if (m instanceof Mesh && m.material instanceof MeshStandardMaterial) {
          if (m.material.userData.robePropre) m.material.dispose();
        }
      });
    };
  }, [cadre, graine, tS]);
  return <primitive object={cadre} />;
}

/** Place d'un exemplaire d'un modèle répété : position au sol et rotation autour de y. */
export interface Placement {
  p: readonly [number, number, number];
  r: number;
}

/**
 * Le même modèle posé à plusieurs endroits (sections de clôture…) : un seul maillage instancié,
 * donc un seul appel de dessin (et un seul pour l'ombre) au lieu d'un par exemplaire. Même
 * géométrie, même matière, mêmes ombres : l'image est la même qu'avec des copies séparées.
 */
function ModeleInstancieCharge({
  nom,
  taille,
  axe = 'max',
  placements,
}: Omit<PropsModele, 'cochon'> & { placements: readonly Placement[] }): JSX.Element {
  const { scene } = useGLTF(MODELES[nom], false, true);
  const { scene: ombre } = useGLTF(urlSilhouette(nom), false, true);
  const silhouette = OMBRES[nom] ? ombre : null;
  const groupe = useMemo(() => {
    rendreMat(scene, nom !== 'cochon');
    scene.updateMatrixWorld(true);
    const boite = new Box3().setFromObject(scene);
    const v3 = (p: Vector3) => [p.x, p.y, p.z] as const;
    const { echelle, decalage } = cadrer(v3(boite.min), v3(boite.max), taille, axe);
    const cadre = new Matrix4()
      .makeTranslation(...decalage)
      .multiply(new Matrix4().makeScale(echelle, echelle, echelle));
    const g = new Group();
    const place = new Matrix4();
    const tourne = new Quaternion();
    const un = new Vector3(1, 1, 1);
    const instancier = (mesh: Mesh, matrice: Matrix4, material: Mesh['material']) => {
      const inst = new InstancedMesh(mesh.geometry, material, placements.length);
      // Matrice d'un exemplaire = sa place × le cadrage du modèle × la place du maillage dans le modèle.
      const local = cadre.clone().multiply(matrice);
      placements.forEach((pl, i) => {
        tourne.setFromEuler(new Euler(0, pl.r, 0));
        place.compose(new Vector3(...pl.p), tourne, un);
        inst.setMatrixAt(i, place.clone().multiply(local));
      });
      inst.instanceMatrix.needsUpdate = true;
      inst.computeBoundingSphere();
      g.add(inst);
      return inst;
    };
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const inst = instancier(o, o.matrixWorld, o.material);
      inst.castShadow = !silhouette;
      inst.receiveShadow = true;
    });
    if (silhouette) {
      for (const { mesh, matrice } of lireSilhouette(silhouette)) {
        const inst = instancier(mesh, matrice, MAT_SILHOUETTE);
        inst.layers.set(CALQUE_OMBRE);
        inst.castShadow = true;
        inst.name = 'silhouette-ombre';
      }
    }
    return g;
  }, [scene, silhouette, taille, axe, nom, placements]);
  // Seul l'objet instancié est à nous : géométrie et matière restent partagées avec le modèle.
  useEffect(
    () => () => {
      groupe.traverse((o) => {
        if (o instanceof InstancedMesh) o.dispose();
      });
    },
    [groupe],
  );
  return <primitive object={groupe} />;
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

/** Un modèle Meshy répété à plusieurs places, dessiné en une fois (voir ModeleInstancieCharge). */
export function ModeleInstancie({
  secours,
  ...props
}: Omit<PropsModele, 'cochon'> & {
  placements: readonly Placement[];
  secours: ReactNode;
}): JSX.Element {
  return (
    <SecoursSiErreur secours={secours}>
      <Suspense fallback={secours}>
        <ModeleInstancieCharge {...props} />
      </Suspense>
    </SecoursSiErreur>
  );
}
