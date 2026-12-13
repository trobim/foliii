import {
  CanvasTexture,
  Color,
  MeshLambertMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector3,
  type Texture,
  type WebGLProgramParametersWithUniforms,
} from 'three';

/*
 * Feutrine « cuite » (essai `?leger`, fil « Alléger le rendu avec des textures Gemini ») :
 * le velours (sheen) et le grain de fibres (relief) des matières en feutrine étaient calculés à
 * chaque pixel par une matière physique de Three.js. Ici, une matière Lambert (diffuse simple, elle
 * reçoit toujours les ombres de ce qui bouge) lit deux petites textures peintes par Gemini :
 * - une boule « reflet » (MatCap) : le velours clair sur les bords, lu selon l'orientation de la
 *   surface vue de la caméra ;
 * - un grain de fibres, posé en couleur au lieu d'un relief.
 * Deux lectures de texture par pixel au lieu du modèle d'éclairage physique complet.
 */

/** Essai en cours : `?leger` dans l'adresse. */
export const FEUTRE_LEGER =
  typeof location !== 'undefined' && new URLSearchParams(location.search).has('leger');

let reflet: Texture | null = null;
let fibres: Texture | null = null;

function texture(nom: string, srgb: boolean): Texture {
  const t = new TextureLoader().load(`/modeles/textures/${nom}.webp`);
  if (srgb) t.colorSpace = SRGBColorSpace;
  return t;
}

/** Boule de reflet velours (MatCap, noire sauf le bord clair). */
export function textureReflet(): Texture {
  reflet ??= texture('reflet-feutre', true);
  return reflet;
}

/** Grain de fibres de feutrine (gris neutre, se répète). */
export function textureFibresGemini(): Texture {
  if (!fibres) {
    fibres = texture('fibres', false);
    fibres.wrapS = RepeatWrapping;
    fibres.wrapT = RepeatWrapping;
  }
  return fibres;
}

export interface ReglagesFeutre {
  /** Couleur du velours sur les bords (null : pas de velours, feutre mat). */
  velours: string | null;
  /** Force du grain de fibres (0 = aucun). */
  grain: number;
  /** Répétition du grain sur la surface. */
  repetition: number;
}

/**
 * Ajoute le velours et le grain cuits au shader d'une matière Lambert. Composable avec une autre
 * modification du shader (herbe qui ondule) : à appeler dans son `onBeforeCompile`.
 */
export function cuireFeutre(shader: WebGLProgramParametersWithUniforms, r: ReglagesFeutre): void {
  shader.uniforms['tReflet'] = { value: textureReflet() };
  shader.uniforms['tGrain'] = { value: textureFibresGemini() };
  shader.uniforms['uVelours'] = { value: new Color(r.velours ?? '#000000').multiplyScalar(0.75) };
  shader.uniforms['uGrain'] = { value: r.grain };
  shader.uniforms['uRepetition'] = { value: r.repetition };
  shader.fragmentShader = shader.fragmentShader
    .replace(
      'void main() {',
      `uniform sampler2D tReflet;
uniform sampler2D tGrain;
uniform vec3 uVelours;
uniform float uGrain;
uniform float uRepetition;
void main() {`,
    )
    .replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      #ifdef USE_UV
        // Grain de fibres : la texture est centrée sur 0,5 (gris moyen).
        diffuseColor.rgb *= 1.0 + (texture2D(tGrain, vUv * uRepetition).r - 0.5) * uGrain;
      #endif`,
    )
    .replace(
      '#include <opaque_fragment>',
      `// Velours : boule de reflet lue selon la normale vue de la caméra.
      vec3 nVue = normalize(normal);
      outgoingLight += texture2D(tReflet, nVue.xy * 0.49 + 0.5).rgb * uVelours;
      #include <opaque_fragment>`,
    );
}

/** Matière Lambert qui passe ses coordonnées de texture au shader (le grain les lit). */
export function lambertAvecUv(): MeshLambertMaterial {
  const m = new MeshLambertMaterial();
  m.defines = { ...m.defines, USE_UV: '' };
  return m;
}

/** Matière feutrine légère (Lambert + velours et grain cuits). */
export function matFeutreLeger(
  options: { color?: Color | string; map?: Texture | null },
  r: ReglagesFeutre,
): MeshLambertMaterial {
  const m = new MeshLambertMaterial({
    color: options.color ?? '#ffffff',
    map: options.map ?? null,
  });
  // Coordonnées de texture toujours passées au shader (le grain les lit, même sans `map`).
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = (shader) => cuireFeutre(shader, r);
  m.customProgramCacheKey = () => `feutre-leger|${r.velours === null ? 0 : 1}`;
  return m;
}

/*
 * Tuiles du sol (essai `?leger`) : les 11 textures Gemini du jeu de tuiles réunies dans un atlas
 * 4 × 3. Chaque tuile lit la case de son genre (attribut d'instance `aGenre`) aux coordonnées du
 * monde (une texture couvre 2 × 2 cases, sans couture d'une tuile à l'autre). La teinte du damier
 * (instanceColor) est gardée : la texture n'apporte que le grain, ramené à sa couleur moyenne.
 */
const COLONNES_ATLAS = 4;
const LIGNES_ATLAS = 3;
const COTE_CASE_ATLAS = 256;

export function materiauTuilesLeger(genres: readonly string[]): MeshLambertMaterial {
  const toile = document.createElement('canvas');
  toile.width = COLONNES_ATLAS * COTE_CASE_ATLAS;
  toile.height = LIGNES_ATLAS * COTE_CASE_ATLAS;
  const atlas = new CanvasTexture(toile);
  atlas.colorSpace = SRGBColorSpace;
  const moyennes = genres.map(() => new Vector3(1, 1, 1));
  const ctx = toile.getContext('2d', { willReadFrequently: true });
  genres.forEach((g, k) => {
    const img = new Image();
    img.onload = () => {
      if (!ctx) return;
      const x = (k % COLONNES_ATLAS) * COTE_CASE_ATLAS;
      const y = Math.floor(k / COLONNES_ATLAS) * COTE_CASE_ATLAS;
      ctx.drawImage(img, x, y, COTE_CASE_ATLAS, COTE_CASE_ATLAS);
      const d = ctx.getImageData(x, y, COTE_CASE_ATLAS, COTE_CASE_ATLAS).data;
      const s = [0, 0, 0];
      for (let i = 0; i < d.length; i += 4) for (let c = 0; c < 3; c++) s[c]! += d[i + c]!;
      const n = d.length / 4;
      // Moyenne en linéaire (la texture est décodée de sRGB à la lecture).
      const lin = (v: number) => Math.pow(v / n / 255, 2.2);
      moyennes[k]!.set(lin(s[0]!), lin(s[1]!), lin(s[2]!));
      atlas.needsUpdate = true;
    };
    img.src = `/modeles/textures/tuile-${g}.webp`;
  });
  const m = new MeshLambertMaterial();
  m.onBeforeCompile = (shader) => {
    shader.uniforms['tAtlas'] = { value: atlas };
    shader.uniforms['uMoyennes'] = { value: moyennes };
    shader.vertexShader = shader.vertexShader
      .replace(
        'void main() {',
        `attribute float aGenre;
varying float vGenre;
varying vec2 vSol;
void main() {`,
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vGenre = aGenre;
        #ifdef USE_INSTANCING
          vSol = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xz * 0.5;
        #else
          vSol = (modelMatrix * vec4(transformed, 1.0)).xz * 0.5;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `uniform sampler2D tAtlas;
uniform vec3 uMoyennes[${genres.length}];
varying float vGenre;
varying vec2 vSol;
void main() {`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          int g = int(vGenre + 0.5);
          vec2 cellule = vec2(float(g % ${COLONNES_ATLAS}), float(g / ${COLONNES_ATLAS}));
          vec2 taille = vec2(1.0 / ${COLONNES_ATLAS}.0, 1.0 / ${LIGNES_ATLAS}.0);
          // Lecture dans la case du genre, avec les dérivées des coordonnées non repliées (pas
          // de trait au bord de la répétition).
          vec2 dans = fract(vSol) * 0.98 + 0.01;
          vec2 uv = (cellule + vec2(dans.x, 1.0 - dans.y)) * taille;
          uv.y = 1.0 - uv.y;
          vec3 t = textureGrad(tAtlas, uv, dFdx(vSol) * taille, dFdy(vSol) * taille).rgb;
          vec3 moy = max(uMoyennes[g], vec3(0.001));
          diffuseColor.rgb *= clamp(t / moy, 0.0, 2.0);
        }`,
      );
  };
  m.customProgramCacheKey = () => 'tuiles-leger';
  return m;
}
