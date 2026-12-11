import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Fog,
  Color,
  HalfFloatType,
  LinearMipmapLinearFilter,
  Mesh,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  Sprite,
  Vector2,
  WebGLRenderTarget,
  type Camera,
  type Object3D,
  type WebGLRenderer,
} from 'three';
import type { Palette } from './palettes';

/*
 * Rendu « maquette » (style Foliii, rendus Gemini choisis par Fabio) :
 * - une brume chaude et pastel qui adoucit le fond de l'île et les nuages lointains ;
 * - un flou de profondeur bon marché (effet tilt-shift / maquette photographiée de près) : le
 *   haut de l'écran (le fond de la scène) et un peu le bas sont flous, le milieu reste net.
 *
 * Pensé pour les téléphones : pas de bibliothèque de post-traitement, une seule passe en plus.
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
  varying vec2 vUv;

  // Même dégradé que Ciel.tsx (haut, milieu à 55 % depuis le haut, horizon), en sRGB.
  vec3 ciel(float y) {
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
    // La scène est dessinée sur un fond transparent : le ciel est posé ici, après les réglages
    // de couleur, pour qu'il garde ses teintes pastel exactes (comme scene.background).
    float a = clamp(c.a, 0.0, 1.0);
    gl_FragColor = vec4(a > 0.001 ? c.rgb / c.a : vec3(0.0), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(ciel(vUv.y), gl_FragColor.rgb, a);
  }
`;

export interface RenduMaquetteProps {
  palette: Palette;
  /** Faux : rendu direct, sans flou (mouvements réduits n'y change rien, c'est une image fixe). */
  flou?: boolean;
}

/** Tout ce qui change d'une image à l'autre (cible, brume, réglages) : un objet Three.js, pas un état React. */
class PasseMaquette {
  readonly cible = new WebGLRenderTarget(1, 1, {
    type: HalfFloatType,
    samples: 4,
    generateMipmaps: true,
    minFilter: LinearMipmapLinearFilter,
  });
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

  private estLogiciel(gl: WebGLRenderer): boolean {
    if (this.logiciel === null) {
      const ctx = gl.getContext();
      const info = ctx.getExtension('WEBGL_debug_renderer_info');
      const nom = String(info ? ctx.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
      this.logiciel = /swiftshader|llvmpipe|software|basic render/i.test(nom);
      // Écrans très denses (téléphones) : pas besoin d'anticrénelage en plus, il coûte cher.
      if (gl.getPixelRatio() >= 2) this.cible.samples = 0;
    }
    return this.logiciel;
  }

  constructor() {
    this.ecran.add(new Mesh(new PlaneGeometry(2, 2), this.materiau));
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

    if (!flou || this.estLogiciel(gl)) {
      camera.layers.enable(CALQUE_NET);
      gl.render(scene, camera);
      camera.layers.disable(CALQUE_NET);
      return;
    }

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
    gl.setRenderTarget(null);
    gl.setClearColor(this.couleurFond, alpha);

    // 2. Composition floue à l'écran (avec le ciel).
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

  useEffect(() => () => passe.liberer(), [passe]);
  useEffect(() => passe.poserBrume(lire().scene, brume), [passe, lire, brume]);
  useEffect(
    () => passe.reglerCiel(cielHaut, cielMilieu, cielBas),
    [passe, cielHaut, cielMilieu, cielBas],
  );

  useFrame(({ gl, scene, camera }) => passe.dessiner(gl, scene, camera, flou), 1);

  return null;
}
