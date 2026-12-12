import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Fog,
  Color,
  DepthTexture,
  HalfFloatType,
  LinearFilter,
  UnsignedByteType,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Sprite,
  Vector2,
  Matrix3,
  Texture,
  WebGLRenderTarget,
  type Camera,
  type PerspectiveCamera,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { Palette } from './palettes';
import { estRenduLogiciel, useQualite } from './Qualite';

/*
 * Rendu « maquette » (style Foliii, rendus Gemini choisis par Fabio) :
 * - une brume chaude et pastel qui adoucit le fond de l'île et les nuages lointains ;
 * - un flou de profondeur bon marché (effet tilt-shift / maquette photographiée de près) : le
 *   haut de l'écran (le fond de la scène) et un peu le bas sont flous, le milieu reste net.
 *
 * - une occlusion ambiante douce (là où deux formes se touchent, un léger creux d'ombre qui
 *   les « fond » l'une dans l'autre), calculée depuis la profondeur, en demi-résolution sur
 *   téléphone, coupée en qualité basse ;
 * - une petite lueur (bloom) tirée des niveaux de mipmap déjà calculés : presque gratuite.
 *
 * Pensé pour les téléphones : pas de bibliothèque de post-traitement, une ou deux passes en plus.
 * La scène est dessinée dans une texture avec ses niveaux de mipmap ; la passe finale lit un
 * niveau plus ou moins flou selon la hauteur à l'écran (5 lectures par pixel).
 * Les barres de santé (sprites) sont redessinées nettes par-dessus, sans brume.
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

const FRAGMENT = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 uTaille;
  uniform vec4 uZone; // début du flou en haut, fin, début en bas, force en bas
  uniform float uForce;
  uniform vec3 uCielHaut;
  uniform vec3 uCielMilieu;
  uniform vec3 uCielBas;
  uniform sampler2D tCiel;
  uniform mat3 uCielUv;
  uniform float uCielPeint; // 1 = ciel peint (texture de Ciel.tsx), 0 = dégradé seul
  uniform sampler2D tOcclusion;
  uniform vec2 uTailleOcclusion;
  uniform float uOcclusion; // 0 = pas d'occlusion
  uniform float uLueur;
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

  vec4 lire(vec2 uv, float niveau) {
    return textureLod(tScene, uv, niveau);
  }

  void main() {
    float haut = smoothstep(uZone.x, uZone.y, vUv.y);
    float bas = smoothstep(uZone.z, 0.0, vUv.y) * uZone.w;
    float k = max(haut, bas);
    float niveau = k * uForce;
    // 5 lectures écartées de la taille d'un texel du niveau lu : flou rond, sans « gros pixels ».
    vec2 pas = exp2(niveau) / uTaille;
    vec4 c = lire(vUv, niveau) * 0.36;
    c += lire(vUv + vec2(pas.x, pas.y) * 0.75, niveau) * 0.16;
    c += lire(vUv + vec2(-pas.x, pas.y) * 0.75, niveau) * 0.16;
    c += lire(vUv + vec2(pas.x, -pas.y) * 0.75, niveau) * 0.16;
    c += lire(vUv + vec2(-pas.x, -pas.y) * 0.75, niveau) * 0.16;
    // Occlusion ambiante, adoucie par un petit flou (5 lectures).
    if (uOcclusion > 0.0) {
      // Lu dans un niveau de mipmap flou (le grain des échantillons disparaît), 5 lectures.
      vec2 o = 2.0 / uTailleOcclusion;
      float ao = textureLod(tOcclusion, vUv, 1.5).r * 0.36;
      ao += textureLod(tOcclusion, vUv + vec2(o.x, o.y), 1.5).r * 0.16;
      ao += textureLod(tOcclusion, vUv + vec2(-o.x, o.y), 1.5).r * 0.16;
      ao += textureLod(tOcclusion, vUv + vec2(o.x, -o.y), 1.5).r * 0.16;
      ao += textureLod(tOcclusion, vUv + vec2(-o.x, -o.y), 1.5).r * 0.16;
      c.rgb *= mix(1.0, ao, uOcclusion);
      #ifdef VOIR_AO
      c = vec4(vec3(ao), 1.0);
      #endif
    }
    // Lueur douce : les zones claires « débordent » un peu (niveau de mipmap très flou).
    vec4 l = lire(vUv, 4.5);
    vec3 clair = l.a > 0.001 ? l.rgb / l.a : vec3(0.0);
    c.rgb += max(clair - 0.8, 0.0) * uLueur * l.a;
    // La scène est dessinée sur un fond transparent : le ciel est posé ici, après les réglages
    // de couleur, pour qu'il garde ses teintes pastel exactes (comme scene.background).
    float a = clamp(c.a, 0.0, 1.0);
    gl_FragColor = vec4(a > 0.001 ? c.rgb / c.a : vec3(0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(ciel(vUv), gl_FragColor.rgb, a);
  }
`;

/** Occlusion ambiante (façon SAO) : profondeur → position, échantillons en spirale autour du pixel. */
const FRAGMENT_OCCLUSION = /* glsl */ `
  uniform sampler2D tProfondeur;
  uniform mat4 uProjInv;
  uniform vec2 uEchelle; // projection[0][0], projection[1][1]
  uniform float uRayon;
  uniform float uForce;
  varying vec2 vUv;

  vec3 posVue(vec2 uv) {
    float d = texture2D(tProfondeur, uv).x;
    vec4 c = uProjInv * vec4(uv * 2.0 - 1.0, d * 2.0 - 1.0, 1.0);
    return c.xyz / c.w;
  }

  void main() {
    float d = texture2D(tProfondeur, vUv).x;
    if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
    vec3 P = posVue(vUv);
    vec3 N = normalize(cross(dFdx(P), dFdy(P)));
    // Bruit entrelacé : chaque pixel tourne sa spirale, le flou final efface le grain.
    float bruit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec2 rayonEcran = uEchelle * uRayon / max(-P.z, 0.1) * 0.5;
    float somme = 0.0;
    for (int i = 0; i < NB; i++) {
      float a = (float(i) + 0.5) / float(NB);
      float angle = float(i) * 2.3999632 + bruit * 6.2831853; // angle d'or
      vec2 dir = vec2(cos(angle), sin(angle));
      vec3 Q = posVue(vUv + dir * rayonEcran * sqrt(a));
      vec3 v = Q - P;
      float dist = length(v) + 1e-4;
      // Creux large et doux (pas de trait sur les contours) : on ignore les pentes faibles et
      // l'effet s'éteint en douceur avec la distance.
      somme += max(dot(v, N) / dist - 0.12, 0.0) * (1.0 - smoothstep(0.35 * uRayon, uRayon, dist));
    }
    float ao = 1.0 - clamp(somme * uForce / float(NB), 0.0, 1.0);
    gl_FragColor = vec4(vec3(ao), 1.0);
  }
`;

export interface RenduMaquetteProps {
  palette: Palette;
  /** Faux : rendu direct, sans flou (mouvements réduits n'y change rien, c'est une image fixe). */
  flou?: boolean;
}

/** Tout ce qui change d'une image à l'autre (cible, brume, réglages) : un objet Three.js, pas un état React. */
/** Écart minimal entre deux images dessinées en rendu logiciel (ms), quel que soit leur coût. */
const INTERVALLE_LOGICIEL_MS = 100;

class PasseMaquette {
  readonly cible = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 4,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    depthTexture: new DepthTexture(1, 1),
  });
  /** Occlusion ambiante (pleine ou demi-résolution). */
  readonly cibleOcclusion = new WebGLRenderTarget(1, 1, {
    type: UnsignedByteType,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
    magFilter: LinearFilter,
    depthBuffer: false,
  });
  readonly tailleOcclusion = new Vector2(1, 1);
  private echantillons = 0;
  private materiauOcclusion: ShaderMaterial | null = null;
  private readonly ecranOcclusion = new Scene();
  private readonly quadOcclusion = new Mesh(new PlaneGeometry(2, 2));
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
      uTaille: { value: this.taille },
      uZone: { value: [0.66, 1.0, 0.24, 0.55] },
      uForce: { value: 3.0 },
      uCielHaut: { value: this.cielHaut },
      uCielMilieu: { value: this.cielMilieu },
      uCielBas: { value: this.cielBas },
      tCiel: { value: null as Texture | null },
      uCielUv: { value: new Matrix3() },
      uCielPeint: { value: 0 },
      tOcclusion: { value: this.cibleOcclusion.texture },
      uTailleOcclusion: { value: this.tailleOcclusion },
      uOcclusion: { value: 0 },
      uLueur: { value: 0.2 },
    },
    depthTest: false,
    depthWrite: false,
    defines: location.search.includes('voir=ao') ? { VOIR_AO: 1 } : {},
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
    this.ecranOcclusion.add(this.quadOcclusion);
  }

  /** Règle la qualité : anticrénelage, occlusion (échantillons, 0 = coupée), demi-résolution. */
  regler(msaa: number, echantillons: number, demi: boolean) {
    this.msaa = msaa;
    this.demi = demi;
    if (echantillons !== this.echantillons) {
      this.echantillons = echantillons;
      this.materiauOcclusion?.dispose();
      this.materiauOcclusion =
        echantillons > 0
          ? new ShaderMaterial({
              vertexShader: VERTEX,
              fragmentShader: FRAGMENT_OCCLUSION,
              defines: { NB: echantillons },
              uniforms: {
                tProfondeur: { value: this.cible.depthTexture },
                uProjInv: { value: null },
                uEchelle: { value: new Vector2() },
                uRayon: { value: 0.9 },
                uForce: { value: 3.5 },
              },
              depthTest: false,
              depthWrite: false,
            })
          : null;
      if (this.materiauOcclusion) this.quadOcclusion.material = this.materiauOcclusion;
    }
    this.materiau.uniforms['uOcclusion']!.value = echantillons > 0 ? 0.7 : 0;
    // La profondeur n'est relue que par l'occlusion : sans elle, la fusion de l'anticrénelage
    // ne recopie plus que la couleur (la recopie de la profondeur coûtait ~2 ms en plein écran
    // sur une carte graphique Intel).
    this.cible.resolveDepthBuffer = echantillons > 0;
  }
  private demi = true;
  private msaa = 4;

  /** Écrans très denses (téléphones) : pas d'anticrénelage en plus, il coûte cher. */
  private reglerAnticrenelage(gl: WebGLRenderer) {
    const voulu = gl.getPixelRatio() >= 2 ? 0 : this.msaa;
    if (this.cible.samples !== voulu) {
      this.cible.samples = voulu;
      this.cible.dispose(); // recréé au prochain dessin avec le nouvel anticrénelage
    }
  }

  /** Couleurs lues telles quelles (sRGB), sans conversion : mélangées après le réglage. */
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

  dessiner(gl: WebGLRenderer, scene: Scene, camera: Camera, flou: boolean) {
    // Brume : commence juste devant l'île, épaisse loin derrière (nuages, horizon).
    const d = camera.position.length();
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
    if (!flou || logiciel) {
      camera.layers.enable(CALQUE_NET);
      gl.render(scene, camera);
      camera.layers.disable(CALQUE_NET);
      return;
    }

    this.reglerAnticrenelage(gl);
    gl.getDrawingBufferSize(this.taille);
    if (this.cible.width !== this.taille.x || this.cible.height !== this.taille.y) {
      this.cible.setSize(this.taille.x, this.taille.y);
    }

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

    // 1 bis. Occlusion ambiante depuis la profondeur.
    const mo = this.materiauOcclusion;
    if (mo) {
      const f = this.demi ? 0.5 : 1;
      const w = Math.max(1, Math.round(this.taille.x * f));
      const h = Math.max(1, Math.round(this.taille.y * f));
      if (this.cibleOcclusion.width !== w || this.cibleOcclusion.height !== h) {
        this.cibleOcclusion.setSize(w, h);
      }
      this.tailleOcclusion.set(w, h);
      const pc = camera as PerspectiveCamera;
      mo.uniforms['uProjInv']!.value = pc.projectionMatrixInverse;
      const e = pc.projectionMatrix.elements;
      (mo.uniforms['uEchelle']!.value as Vector2).set(e[0] ?? 1, e[5] ?? 1);
      gl.setRenderTarget(this.cibleOcclusion);
      gl.render(this.ecranOcclusion, this.camera);
    }
    gl.setRenderTarget(null);
    gl.setClearColor(this.couleurFond, alpha);

    // 2. Composition floue à l'écran (avec le ciel, peint par Ciel.tsx s'il est posé).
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
    this.cible.depthTexture?.dispose();
    this.cible.dispose();
    this.cibleOcclusion.dispose();
    this.materiauOcclusion?.dispose();
    this.quadOcclusion.geometry.dispose();
    this.ecran.traverse((o) => {
      if (o instanceof Mesh) o.geometry.dispose();
    });
    this.materiau.dispose();
  }
}

/**
 * Brume pastel et flou de maquette. À poser une seule fois dans la scène : il prend la main sur
 * le dessin (priorité 1 de `useFrame`).
 */
export function RenduMaquette({ palette, flou = true }: RenduMaquetteProps) {
  // La scène est lue dans les effets (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { brume } = palette.ambiance;
  const { cielHaut, cielMilieu, cielBas } = palette.lumiere;
  const passe = useMemo(() => new PasseMaquette(), []);
  const { msaa, occlusion, occlusionDemi } = useQualite();
  useEffect(
    () => passe.regler(msaa, occlusion, occlusionDemi),
    [passe, msaa, occlusion, occlusionDemi],
  );

  useEffect(() => () => passe.liberer(), [passe]);
  useEffect(() => passe.poserBrume(lire().scene, brume), [passe, lire, brume]);
  useEffect(
    () => passe.reglerCiel(cielHaut, cielMilieu, cielBas),
    [passe, cielHaut, cielMilieu, cielBas],
  );

  useFrame(({ gl, scene, camera }) => passe.dessiner(gl, scene, camera, flou), 1);

  return null;
}
