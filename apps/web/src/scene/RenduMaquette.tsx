import { useEffect, useMemo, type RefObject } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Fog,
  Color,
  HalfFloatType,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Sprite,
  Vector2,
  Vector3,
  Matrix3,
  Texture,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { Palette } from './palettes';
import { estRenduLogiciel, useQualite } from './Qualite';

/*
 * Rendu « maquette » (style Foliii, rendus Gemini choisis par Fabio), version légère
 * (décembre 2026, fil « Remplacer les effets coûteux par des équivalents légers ») :
 * - une brume chaude et pastel, calculée dans les matières selon la distance (Fog de Three.js),
 *   qui adoucit le fond de l'île et l'horizon ;
 * - le flou de maquette (tilt-shift) en haut et en bas de l'écran, lu dans les mipmaps de la
 *   scène, et une petite lueur sur les zones claires. Le milieu de l'écran (net) ne paie qu'une
 *   lecture par pixel ;
 * - les creux d'ombre au contact des objets sont cuits d'avance : disques d'ombre douce sous
 *   chaque objet et chaque cochon d'Inde (`OmbreDouce`), plus d'occlusion ambiante calculée à
 *   chaque image depuis la profondeur ;
 * - un anticrénelage FXAA dans la passe finale au lieu du MSAA ×4.
 *
 * Deux passes seulement : la scène dans une texture (fond transparent), puis un quad plein écran
 * qui floute le haut et le bas, règle les couleurs, pose le ciel derrière et lisse les bords. Les barres de santé (sprites)
 * sont redessinées nettes par-dessus, sans brume.
 */

/** Calque réservé aux sprites (barres de santé, émojis) pendant la dernière passe. */
const CALQUE_NET = 7;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

/*
 * Passe finale : flou de maquette en haut et en bas de l'écran (5 lectures), ailleurs FXAA sur les
 * couleurs brutes (5 lectures, 4 de plus sur les bords), une lecture pour la lueur, puis un seul
 * réglage des couleurs (tonemapping, sRGB) et le ciel posé derrière. Mesuré sur une carte
 * graphique Intel : régler les couleurs à chaque lecture du FXAA coûtait cher.
 */
const FRAGMENT = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uTexel; // 1 / taille de la texture de la scène
  uniform float uFxaa; // 1 = anticrénelage FXAA, 0 = aucun (écrans très denses)
  uniform vec4 uZone; // début du flou en haut, fin, début en bas, force en bas
  uniform float uForce;
  uniform float uLueur;
  uniform vec3 uCielHaut;
  uniform vec3 uCielMilieu;
  uniform vec3 uCielBas;
  uniform sampler2D tCiel;
  uniform mat3 uCielUv;
  uniform float uCielPeint; // 1 = ciel peint (texture de Ciel.tsx), 0 = dégradé seul
  varying vec2 vUv;

  // Même dégradé que Ciel.tsx (haut, milieu à 55 % depuis le haut, horizon), en sRGB.
  vec3 ciel(vec2 uv) {
    if (uCielPeint > 0.5) {
      // Texture en sRGB décodée en linéaire à la lecture : on la ré-encode (comme le dégradé).
      vec4 t = texture2D(tCiel, (uCielUv * vec3(uv, 1.0)).xy);
      return sRGBTransferOETF(t).rgb;
    }
    float y = uv.y;
    return y > 0.45
      ? mix(uCielMilieu, uCielHaut, (y - 0.45) / 0.55)
      : mix(uCielBas, uCielMilieu, y / 0.45);
  }

  // La scène est dessinée sur un fond transparent (couleurs prémultipliées) : réglage des
  // couleurs (tonemapping, sRGB) puis ciel posé derrière, pour qu'il garde ses teintes pastel
  // exactes (comme scene.background). Le ciel est lu une fois par pixel : il ne varie pas d'un
  // pixel à son voisin.
  vec3 finir(vec4 c, vec3 fond) {
    float a = clamp(c.a, 0.0, 1.0);
    vec3 rgb = a > 0.001 ? c.rgb / c.a : vec3(0.0);
    #if defined( TONE_MAPPING )
      rgb = toneMapping(rgb);
    #endif
    rgb = linearToOutputTexel(vec4(rgb, 1.0)).rgb;
    return mix(fond, rgb, a);
  }
  // Lecture brute de la scène (linéaire, prémultipliée), niveau 0 explicite : lue après des
  // sorties anticipées, les dérivées n'y sont pas fiables.
  vec4 lire(vec2 uv) { return textureLod(tScene, uv, 0.0); }

  // Luminance approchée sur la couleur brute (racine carrée ≈ sRGB) : bien moins chère que le
  // réglage complet des couleurs, suffisante pour repérer les bords.
  float luma(vec4 c) { return sqrt(dot(c.rgb, vec3(0.299, 0.587, 0.114))) + (1.0 - c.a) * 0.9; }

  // Lueur douce : les zones claires « débordent » un peu (niveau de mipmap très flou).
  vec3 lueur() {
    vec4 l = textureLod(tScene, vUv, 4.5);
    vec3 clair = l.a > 0.001 ? l.rgb / l.a : vec3(0.0);
    return max(clair - 0.8, 0.0) * uLueur * l.a;
  }

  void main() {
    vec3 fond = ciel(vUv);
    vec3 g = lueur();
    // Flou de maquette (tilt-shift) en haut et en bas de l'écran : 5 lectures dans un niveau de
    // mipmap, seulement là où il se voit. Le milieu de l'écran, net, n'en paie rien.
    float k = max(smoothstep(uZone.x, uZone.y, vUv.y), smoothstep(uZone.z, 0.0, vUv.y) * uZone.w);
    vec4 c;
    if (k > 0.01) {
      float niveau = k * uForce;
      vec2 pas = exp2(niveau) * uTexel * 0.75;
      c = textureLod(tScene, vUv, niveau) * 0.36;
      c += textureLod(tScene, vUv + vec2(pas.x, pas.y), niveau) * 0.16;
      c += textureLod(tScene, vUv + vec2(-pas.x, pas.y), niveau) * 0.16;
      c += textureLod(tScene, vUv + vec2(pas.x, -pas.y), niveau) * 0.16;
      c += textureLod(tScene, vUv + vec2(-pas.x, -pas.y), niveau) * 0.16;
    } else {
      c = lire(vUv);
      if (uFxaa > 0.5) {
        // FXAA (version « console » de T. Lottes) sur les couleurs brutes : 4 voisins en
        // diagonale, et si le bord est net, 4 lectures de plus le long du bord. Le réglage des
        // couleurs n'est fait qu'une fois, à la fin.
        vec4 nw = lire(vUv + vec2(-1.0, 1.0) * uTexel);
        vec4 ne = lire(vUv + vec2(1.0, 1.0) * uTexel);
        vec4 sw = lire(vUv + vec2(-1.0, -1.0) * uTexel);
        vec4 se = lire(vUv + vec2(1.0, -1.0) * uTexel);
        float lNW = luma(nw), lNE = luma(ne), lSW = luma(sw), lSE = luma(se), lM = luma(c);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        if (lMax - lMin >= max(0.0312, lMax * 0.125)) {
          vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
          float reduit = max((lNW + lNE + lSW + lSE) * (0.25 / 8.0), 1.0 / 128.0);
          float inv = 1.0 / (min(abs(dir.x), abs(dir.y)) + reduit);
          dir = clamp(dir * inv, vec2(-8.0), vec2(8.0)) * uTexel;
          vec4 a = 0.5 * (lire(vUv + dir * (1.0 / 3.0 - 0.5)) + lire(vUv + dir * (2.0 / 3.0 - 0.5)));
          vec4 b = a * 0.5 + 0.25 * (lire(vUv - dir * 0.5) + lire(vUv + dir * 0.5));
          float lB = luma(b);
          c = (lB < lMin || lB > lMax) ? a : b;
        }
      }
    }
    c.rgb += g;
    gl_FragColor = vec4(finir(c, fond), 1.0);
  }
`;

export interface RenduMaquetteProps {
  palette: Palette;
  /** Force du flou de maquette (0 : tout net, pour les jeux où l'on regarde en haut de l'écran). */
  flou?: number;
  /** Point autour duquel l'air est clair, relu à chaque image (jeu qui avance) ; l'origine sinon. */
  centre?: RefObject<Vector3>;
}

const ORIGINE = new Vector3();

/** Tout ce qui change d'une image à l'autre (cible, brume, réglages) : un objet Three.js, pas un état React. */
/** Écart minimal entre deux images dessinées en rendu logiciel (ms), quel que soit leur coût. */
const INTERVALLE_LOGICIEL_MS = 100;

class PasseMaquette {
  /**
   * La scène, en couleurs à virgule (pas de bandes dans les ombres), sans anticrénelage matériel
   * ni mipmaps : le FXAA de la passe finale lisse les bords. Le MSAA ×4 sur cette cible coûtait
   * près de la moitié de l'image sur une carte graphique d'ordinateur portable.
   */
  readonly cible = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 0,
    // Mipmaps : relues par le flou de maquette et la lueur (peu coûteuses à calculer).
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
  });
  readonly texel = new Vector2(1, 1);
  readonly taille = new Vector2(1, 1);
  readonly cielHaut = new Color();
  readonly cielMilieu = new Color();
  readonly cielBas = new Color();
  readonly brume = new Fog('#ffffff', 10, 60);
  readonly materiau = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      tScene: { value: this.cible.texture },
      uTexel: { value: this.texel },
      uFxaa: { value: 1 },
      uZone: { value: [0.66, 1.0, 0.24, 0.55] },
      uForce: { value: 3.0 },
      uLueur: { value: 0.2 },
      uCielHaut: { value: this.cielHaut },
      uCielMilieu: { value: this.cielMilieu },
      uCielBas: { value: this.cielBas },
      tCiel: { value: null as Texture | null },
      uCielUv: { value: new Matrix3() },
      uCielPeint: { value: 0 },
    },
    depthTest: false,
    depthWrite: false,
  });
  readonly ecran = new Scene();
  readonly camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly nets: Object3D[] = [];
  private readonly couleurFond = new Color();
  /** Vrai si la carte graphique est émulée (SwiftShader, llvmpipe…) : pas de flou, trop lent. */
  private logiciel: boolean | null = null;
  /** Heure du dernier dessin (ms), pour espacer les images en rendu logiciel. */
  private dernierDessin = -Infinity;
  /** Durée du dernier dessin en rendu logiciel (ms) et marque « on vient de dessiner ». */
  private coutDessin = 0;
  private vientDeDessiner = false;

  private estLogiciel(gl: WebGLRenderer): boolean {
    if (this.logiciel === null) {
      this.logiciel = estRenduLogiciel(gl);
    }
    return this.logiciel;
  }

  constructor() {
    this.ecran.add(new Mesh(new PlaneGeometry(2, 2), this.materiau));
  }

  /** Anticrénelage FXAA voulu par la qualité (coupé sur les écrans très denses, voir plus bas). */
  private fxaa = true;
  regler(fxaa: boolean) {
    this.fxaa = fxaa;
  }

  /** Couleurs lues telles quelles (sRGB), sans conversion : mélangées après le réglage. */
  reglerFlou(force: number) {
    this.materiau.uniforms.uForce!.value = 3 * force;
  }

  reglerCiel(haut: string, milieu: string, bas: string) {
    this.cielHaut.setStyle(haut, 'srgb-linear');
    this.cielMilieu.setStyle(milieu, 'srgb-linear');
    this.cielBas.setStyle(bas, 'srgb-linear');
  }

  /** Pose la brume sur la scène ; renvoie de quoi la retirer. */
  poserBrume(scene: Scene, couleur: string): () => void {
    this.brume.color.set(couleur);
    const avant = scene.fog;
    scene.fog = this.brume;
    return () => {
      scene.fog = avant;
    };
  }

  dessiner(gl: WebGLRenderer, scene: Scene, camera: Camera, centre: Vector3) {
    // Brume : commence juste devant l'île, épaisse loin derrière (nuages, horizon).
    const d = camera.position.distanceTo(centre);
    this.brume.near = d - 2;
    this.brume.far = d + 42;

    const logiciel = this.estLogiciel(gl);
    if (logiciel) {
      // Carte graphique émulée (CI, ordinateur sans pilote) : une image coûte des centaines de
      // millisecondes et bloquait la page. On ne dessine plus que quand le dessin précédent a
      // laissé à la page deux fois son coût de répit ; entre deux, le canvas garde l'image
      // précédente et la boucle (caméra, menus, minuteries, gestes) reste fluide.
      const maintenant = performance.now();
      if (this.vientDeDessiner) {
        this.coutDessin = maintenant - this.dernierDessin;
        this.vientDeDessiner = false;
      }
      const ecart = Math.max(INTERVALLE_LOGICIEL_MS, 3 * this.coutDessin);
      if (maintenant - this.dernierDessin < ecart) return;
      this.dernierDessin = maintenant;
      this.vientDeDessiner = true;
    }
    if (logiciel) {
      camera.layers.enable(CALQUE_NET);
      gl.render(scene, camera);
      camera.layers.disable(CALQUE_NET);
      return;
    }

    gl.getDrawingBufferSize(this.taille);
    if (this.cible.width !== this.taille.x || this.cible.height !== this.taille.y) {
      this.cible.setSize(this.taille.x, this.taille.y);
    }
    this.texel.set(1 / this.taille.x, 1 / this.taille.y);
    // Écrans très denses (téléphones, densité 2 et plus) : les bords sont déjà fins, pas
    // d'anticrénelage (comme avant avec le MSAA).
    this.materiau.uniforms['uFxaa']!.value = this.fxaa && gl.getPixelRatio() < 2 ? 1 : 0;

    // Les sprites (barres, émojis) passent sur un calque à part : ils seront dessinés nets.
    const nets = this.nets;
    nets.length = 0;
    scene.traverse((o) => {
      if (o instanceof Sprite && o.visible) {
        o.layers.set(CALQUE_NET);
        nets.push(o);
      }
    });

    // 1. La scène (sans les sprites ni le ciel) dans la texture, sur fond transparent.
    const fond = scene.background;
    const alpha = gl.getClearAlpha();
    gl.getClearColor(this.couleurFond);
    scene.background = null;
    gl.setClearColor(0x000000, 0);
    gl.setRenderTarget(this.cible);
    gl.clear();
    gl.render(scene, camera);

    gl.setRenderTarget(null);
    gl.setClearColor(this.couleurFond, alpha);

    // 2. Composition à l'écran, anticrénelage FXAA (avec le ciel, peint par Ciel.tsx s'il est posé).
    const u = this.materiau.uniforms;
    if (fond instanceof Texture) {
      u['tCiel']!.value = fond;
      (u['uCielUv']!.value as Matrix3).copy(fond.matrix);
      u['uCielPeint']!.value = 1;
    } else {
      u['tCiel']!.value = null;
      u['uCielPeint']!.value = 0;
    }
    gl.render(this.ecran, this.camera);

    // 3. Les sprites, nets et sans brume, par-dessus.
    if (nets.length > 0) {
      const brume = scene.fog;
      const auto = gl.autoClear;
      scene.fog = null;
      gl.autoClear = false;
      camera.layers.set(CALQUE_NET);
      gl.render(scene, camera);
      camera.layers.set(0);
      gl.autoClear = auto;
      scene.fog = brume;
    }
    scene.background = fond;
  }

  liberer() {
    this.cible.dispose();
    this.ecran.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.materiau.dispose();
  }
}

/**
 * Brume pastel, ciel et anticrénelage. À poser une seule fois dans la scène : il prend la main
 * sur le dessin (priorité 1 de `useFrame`).
 */
export function RenduMaquette({ palette, flou = 1, centre }: RenduMaquetteProps) {
  // La scène est lue dans les effets (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { brume } = palette.ambiance;
  const { cielHaut, cielMilieu, cielBas } = palette.lumiere;
  const passe = useMemo(() => new PasseMaquette(), []);
  const { fxaa } = useQualite();
  useEffect(() => passe.regler(fxaa), [passe, fxaa]);

  useEffect(() => passe.reglerFlou(flou), [passe, flou]);
  useEffect(() => () => passe.liberer(), [passe]);
  useEffect(() => passe.poserBrume(lire().scene, brume), [passe, lire, brume]);
  useEffect(
    () => passe.reglerCiel(cielHaut, cielMilieu, cielBas),
    [passe, cielHaut, cielMilieu, cielBas],
  );

  useFrame(
    ({ gl, scene, camera }) => passe.dessiner(gl, scene, camera, centre?.current ?? ORIGINE),
    1,
  );

  return null;
}
