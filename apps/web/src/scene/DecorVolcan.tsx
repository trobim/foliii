/**
 * Décor du monde Volcan (rendus VOLCAN-0 à 3 validés par Fabio) : lave en crème caramel qui
 * tourne doucement, mare au rebord de feutre, petits volcans dodus avec leur fumée de coton,
 * arbres de braise, rochers de basalte, petit cratère de Mimou, étincelles. Tout en code, sans
 * modèle à télécharger. Couleurs : TEINTES_VOLCAN (palettes.ts).
 */
import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  CircleGeometry,
  Color,
  ExtrudeGeometry,
  LatheGeometry,
  MeshBasicMaterial,
  Object3D,
  Shape,
  Vector2,
  Vector3,
  type Group,
  type InstancedMesh,
} from 'three';
import { UNIFORMES_FONDU } from './fondu';
import { TEINTES_VOLCAN as T, type Palette } from './palettes';
import { GEO, OmbreDouce, mat, matLumineux, matPelage } from './partage';
import { textureBrume } from './PorteGlace';
import { avancerTemps } from './tempsContinu';

/* ------------------------------------------------------------------ la lave */

const uTemps = { value: 0 };
let lave: MeshBasicMaterial | null = null;

/**
 * La lave : une crème orange qui brille d'elle-même, avec des veines claires qui dérivent
 * lentement (calculées dans la matière, sans texture). Une seule matière, partagée.
 */
export function matLave(): MeshBasicMaterial {
  if (lave) return lave;
  const m = new MeshBasicMaterial({ color: T.lave, toneMapped: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTemps = uTemps;
    sh.uniforms.uClair = { value: new Color(T.laveClaire) };
    sh.uniforms.uSombre = { value: new Color(T.laveSombre) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLave;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        #ifdef USE_INSTANCING
          vLave = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
        #else
          vLave = (modelMatrix * vec4(transformed, 1.0)).xyz;
        #endif`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vLave;
        uniform float uTemps;
        uniform vec3 uClair;
        uniform vec3 uSombre;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        vec2 p = vLave.xz + vec2(0.0, vLave.y);
        p += 0.55 * vec2(sin(p.y * 1.3 + uTemps * 0.35), cos(p.x * 1.1 - uTemps * 0.3));
        float vague = sin(p.x * 1.6 + uTemps * 0.25) + sin(p.y * 2.1 - uTemps * 0.3)
          + 0.6 * sin((p.x + p.y) * 2.7 + uTemps * 0.4);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSombre, smoothstep(0.3, 2.2, -vague) * 0.55);
        // Des filets clairs et fins, comme du caramel qu'on remue.
        float filet = 1.0 - smoothstep(0.0, 0.16, abs(vague - 0.9));
        diffuseColor.rgb = mix(diffuseColor.rgb, uClair, filet * 0.65);`,
      );
  };
  lave = m;
  return m;
}

/** Fait avancer la lave (à poser une fois dans chaque scène qui en montre). */
export function LaveVivante({ immobile }: { immobile: boolean }): null {
  useFrame((_, dt) => {
    if (!immobile) uTemps.value = avancerTemps(uTemps.value, dt) % 10_000;
  });
  return null;
}

const lueurs = new Map<string, MeshBasicMaterial>();
/** Une flaque de lumière chaude à plat (posée sur le sol, sans ombre). */
export function matLueur(couleur: string, opacite: number): MeshBasicMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = lueurs.get(cle);
  if (!m) {
    m = new MeshBasicMaterial({
      map: textureBrume('#ffffff'),
      color: couleur,
      transparent: true,
      opacity: opacite,
      depthWrite: false,
      toneMapped: false,
    });
    lueurs.set(cle, m);
  }
  return m;
}

export function LueurSol({
  p = [0, 0, 0],
  taille,
  opacite = 0.5,
  couleur = T.lave,
}: {
  p?: readonly [number, number, number];
  taille: number;
  opacite?: number;
  couleur?: string;
}): JSX.Element {
  return (
    <mesh
      geometry={GEO.plan}
      material={matLueur(couleur, opacite)}
      position={[p[0], p[1] + 0.02, p[2]]}
      scale={[taille, 1, taille]}
    />
  );
}

/* ------------------------------------------------------------------ la mare */

function rectangleArrondi(l: number, p: number, r: number): Shape {
  const s = new Shape();
  const x = -l / 2;
  const y = -p / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + l - r, y);
  s.quadraticCurveTo(x + l, y, x + l, y + r);
  s.lineTo(x + l, y + p - r);
  s.quadraticCurveTo(x + l, y + p, x + l - r, y + p);
  s.lineTo(x + r, y + p);
  s.quadraticCurveTo(x, y + p, x, y + p - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Mare de lave au rebord caramel dodu (largeur × profondeur, coins ronds). */
export function MareLave({
  largeur,
  profondeur,
  rayon,
}: {
  largeur: number;
  profondeur: number;
  rayon: number;
}): JSX.Element {
  const { creme, bord } = useMemo(() => {
    const creme = new ExtrudeGeometry(
      rectangleArrondi(largeur - 0.2, profondeur - 0.2, rayon - 0.05),
      { depth: 0.03, bevelEnabled: false, curveSegments: 16 },
    ).rotateX(-Math.PI / 2);
    const tour = rectangleArrondi(largeur + 0.12, profondeur + 0.12, rayon + 0.08);
    tour.holes.push(rectangleArrondi(largeur - 0.3, profondeur - 0.3, rayon - 0.1));
    const bord = new ExtrudeGeometry(tour, {
      depth: 0.05,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.08,
      bevelSegments: 5,
      curveSegments: 16,
    }).rotateX(-Math.PI / 2);
    return { creme, bord };
  }, [largeur, profondeur, rayon]);
  useEffect(
    () => () => {
      creme.dispose();
      bord.dispose();
    },
    [creme, bord],
  );
  return (
    <group>
      <mesh
        geometry={GEO.plan}
        material={matLueur(T.lave, 0.55)}
        position={[0, 0.012, 0]}
        scale={[largeur * 1.7, 1, profondeur * 1.9]}
      />
      <mesh geometry={creme} material={matLave()} position={[0, 0.02, 0]} />
      <mesh geometry={bord} material={matPelage(T.caramel, T.caramelClair)} receiveShadow />
    </group>
  );
}

/** Quelques bulles rondes qui gonflent à la surface de la lave, puis s'effacent. */
export function Bulles({
  places,
  immobile,
  taille = 0.32,
}: {
  places: ReadonlyArray<readonly [number, number, number]>;
  immobile: boolean;
  taille?: number;
}): JSX.Element {
  const ref = useRef<InstancedMesh>(null);
  const o = useMemo(() => new Object3D(), []);
  useFrame(() => {
    const m = ref.current;
    if (!m) return;
    places.forEach(([x, y, z], k) => {
      const u = immobile ? 0.5 : (uTemps.value * 0.35 + k * 0.37) % 1;
      const s = taille * (0.6 + (k % 3) * 0.25) * Math.sin(Math.min(1, u * 1.25) * Math.PI);
      o.position.set(x, y, z);
      o.scale.set(s, s * 0.8, s);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[GEO.bille, matLumineux(T.laveClaire), places.length]}
      frustumCulled={false}
    />
  );
}

/* ------------------------------------------------------------------ arbres, rochers, volcans */

type P3 = [number, number, number];
const Boule = ({ c, v, p, s }: { c: string; v: string; p: P3; s: P3 }) => (
  <mesh geometry={GEO.boule} material={matPelage(c, v)} position={p} scale={s} />
);

/** Arbre de braise : tronc de charbon qui se divise, grosses touffes de feutre chaud. */
export function ArbreBraise({
  palette,
  taille = 1,
  variante = 0,
}: {
  palette: Palette;
  taille?: number;
  variante?: number;
}): JSX.Element {
  const b = (k: number) => T.braises[(variante + k) % T.braises.length]!;
  const [c0, c1] = T.charbons;
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.7, 1.6]} opacite={0.4} />
      <mesh
        geometry={GEO.capsule}
        material={matPelage(c0, c1)}
        position={[0, 0.45, 0]}
        scale={[0.36, 0.5, 0.34]}
      />
      <mesh
        geometry={GEO.capsule}
        material={matPelage(c0, c1)}
        position={[0.26, 0.95, 0]}
        rotation={[0, 0, -0.7]}
        scale={[0.18, 0.3, 0.18]}
      />
      <Boule c={b(0)} v={T.laveClaire} p={[-0.05, 1.62, 0]} s={[1.15, 1, 1.05]} />
      <Boule c={b(1)} v={T.laveClaire} p={[0.52, 1.28, 0.16]} s={[0.75, 0.66, 0.7]} />
      <Boule c={b(2)} v={T.laveClaire} p={[-0.52, 1.24, 0.12]} s={[0.72, 0.62, 0.66]} />
      <Boule c={b(1)} v={T.laveClaire} p={[0.1, 1.3, 0.48]} s={[0.62, 0.55, 0.55]} />
      <Boule c={b(3)} v={T.laveClaire} p={[0.28, 1.95, -0.1]} s={[0.62, 0.55, 0.58]} />
    </group>
  );
}

/** Rocher de basalte : trois galets dodus. */
export function RocherBasalte({
  palette,
  taille = 1,
}: {
  palette: Palette;
  taille?: number;
}): JSX.Element {
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.1, 0.95]} opacite={0.4} />
      <Boule c={T.basalte} v={T.basalteClair} p={[-0.1, 0.24, -0.05]} s={[0.76, 0.6, 0.66]} />
      <Boule c={T.basalte} v={T.basalteClair} p={[0.3, 0.13, 0.2]} s={[0.4, 0.32, 0.36]} />
      <Boule c={T.charbons[1]} v={T.basalteClair} p={[-0.3, 0.09, 0.32]} s={[0.26, 0.2, 0.24]} />
    </group>
  );
}

/** Flanc d'un volcan rond, de rayon 1 au pied, haut de 1, ouvert en haut (rayon 0,4). */
const GEO_FLANC = new LatheGeometry(
  [
    [1, 0],
    [0.98, 0.08],
    [0.86, 0.28],
    [0.7, 0.55],
    [0.57, 0.8],
    [0.53, 0.93],
    [0.49, 0.99],
    [0.43, 1],
    [0.38, 0.95],
    [0.36, 0.86],
  ].map(([x, y]) => new Vector2(x, y)),
  32,
);
const GEO_COULEE = new LatheGeometry(
  [
    [0.62, 0.8],
    [0.6, 0.88],
    [0.575, 0.95],
    [0.5, 1.03],
    [0.42, 1.04],
    [0.36, 0.98],
  ].map(([x, y]) => new Vector2(x, y)),
  32,
);
const ici = new Vector3();
const vise = new Vector3();
const GEO_DISQUE = new CircleGeometry(1, 28).rotateX(-Math.PI / 2);

/** Un petit volcan dodu et endormi, avec un sourire et sa fumée de coton. */
export function PetitVolcan({
  palette,
  taille = 1,
  immobile,
}: {
  palette: Palette;
  taille?: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<Group>(null);
  // Comme les arbres (Foret.tsx) : entre la caméra et la clairière, il se fait tout petit.
  useFrame(({ camera }) => {
    const g = ref.current;
    if (!g) return;
    camera.getWorldDirection(vise);
    const profondeur = g.getWorldPosition(ici).sub(camera.position).dot(vise);
    const u = Math.min(1, Math.max(0, (profondeur - UNIFORMES_FONDU.uRef.value + 7) / 5));
    g.scale.setScalar(taille * (0.3 + 0.7 * u * u * (3 - 2 * u)));
  });
  return (
    <group ref={ref} scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[2.6, 2.6]} opacite={0.35} />
      <mesh
        geometry={GEO_FLANC}
        material={matPelage(T.volcan, T.volcanClair)}
        scale={[1, 1.5, 1]}
      />
      {/* Le bord du cratère, et quelques gouttes de lave qui en débordent (rendu VOLCAN-1). */}
      <mesh
        geometry={GEO.tore}
        material={matPelage(T.volcanClair, '#e0b8a8')}
        position={[0, 1.38, 0]}
        scale={[0.92, 1.1, 0.92]}
      />
      {[0.5, 1.5, 2.3, 3.6, 4.5, 5.6].map((a, k) => (
        <mesh
          key={a}
          geometry={GEO.boule}
          material={mat(T.laveSombre)}
          position={[Math.sin(a) * 0.5, 1.27 - (k % 3) * 0.06, Math.cos(a) * 0.5]}
          rotation={[Math.cos(a) * -0.3, 0, Math.sin(a) * 0.3]}
          scale={[0.24, 0.42 + (k % 3) * 0.14, 0.2]}
        />
      ))}
      <mesh
        geometry={GEO_DISQUE}
        material={matLave()}
        position={[0, 1.38, 0]}
        scale={[0.39, 1, 0.39]}
      />
      {/* Deux yeux fermés de dormeur. */}
      {[-0.22, 0.22].map((x) => (
        <mesh
          key={x}
          geometry={GEO.sourire}
          material={mat(T.creux)}
          position={[x, 0.74, 0.72]}
          rotation={[-0.35, x * 0.9, 0]}
          scale={[0.15, 0.13, 0.12]}
        />
      ))}
      <Fumee p={[0, 1.55, 0]} immobile={immobile} />
    </group>
  );
}

const BOUFFEES = 6;
/** Fumée de coton : des boules crème qui montent en grossissant, puis fondent. */
export function Fumee({
  p,
  taille = 1,
  immobile,
}: {
  p: P3;
  taille?: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<Group>(null);
  const temps = useRef(p[0] * 3.7 + p[2]);
  useFrame((_, dt) => {
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    ref.current?.children.forEach((m, k) => {
      const u = (((temps.current * 0.16 + k / BOUFFEES) % 1) + 1) % 1;
      const s = taille * Math.sin(Math.min(1, u * 1.15 + 0.12) * Math.PI) * (0.35 + u * 0.35);
      m.position.set(
        Math.sin(k * 2.4 + u * 2) * 0.16 * (1 + u),
        u * 1.5 * taille,
        Math.cos(k) * 0.08,
      );
      m.scale.setScalar(Math.max(0.001, s));
    });
  });
  return (
    <group ref={ref} position={p}>
      {Array.from({ length: BOUFFEES }, (_, k) => (
        <mesh key={k} geometry={GEO.bille} material={matPelage(T.fumee, '#ffffff')} />
      ))}
    </group>
  );
}

const GEO_ENTREE = (() => {
  const s = new Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(-0.5, 0.5);
  s.absarc(0, 0.5, 0.5, Math.PI, 0, true);
  s.lineTo(0.5, 0);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false, curveSegments: 20 });
})();

/** Le petit cratère de Mimou (2 × 2) : endormi et sombre, puis tout illuminé quand il s'ouvre. */
export function CratereMimou({
  palette,
  ouvert,
  immobile,
}: {
  palette: Palette;
  ouvert: boolean;
  immobile: boolean;
}): JSX.Element {
  return (
    <group>
      {ouvert && <LueurSol p={[0, 0, 1.1]} taille={3} opacite={0.8} />}
      <OmbreDouce c={palette.lumiere.ombre} s={[2.4, 2.3]} opacite={0.4} />
      <mesh
        geometry={GEO_FLANC}
        material={matPelage(T.volcan, T.volcanClair)}
        scale={[1.02, 1.35, 0.98]}
      />
      <mesh
        geometry={GEO_COULEE}
        material={ouvert ? matLumineux(T.lave) : mat(T.caramel)}
        scale={[1.02, 1.35, 0.98]}
      />
      <mesh
        geometry={GEO_DISQUE}
        material={ouvert ? matLave() : mat(T.creux)}
        position={[0, 1.24, 0]}
        scale={0.4}
      />
      {/* L'entrée, vers l'avant : un creux sombre, éclairé de l'intérieur une fois ouvert. */}
      <mesh
        name={ouvert ? 'cratere-ouvert' : 'cratere-ferme'}
        geometry={GEO_ENTREE}
        material={ouvert ? matLumineux(T.laveSombre) : mat(T.creux)}
        position={[0, 0.01, 0.82]}
        scale={[0.78, 0.78, 1]}
      />
      <mesh
        geometry={GEO.tore}
        material={matPelage(T.caramel, T.caramelClair)}
        position={[0, 0.4, 0.93]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.9, 1, 0.86]}
      />
      <Boule c={T.basalte} v={T.basalteClair} p={[-0.72, 0.16, 0.85]} s={[0.5, 0.42, 0.46]} />
      <Boule c={T.basalte} v={T.basalteClair} p={[0.74, 0.13, 0.82]} s={[0.4, 0.34, 0.38]} />
      {ouvert && <Fumee p={[0, 1.3, 0]} taille={0.7} immobile={immobile} />}
    </group>
  );
}

/* ------------------------------------------------------------------ étincelles */

const NB_ETINCELLES = 40;
const CENTRE_ILE = [1, 1] as const;
/** Des étincelles dorées qui montent doucement partout (une seule instance). */
export function Etincelles({
  centre = CENTRE_ILE,
  rayon = 9,
  haut = 6,
  immobile,
}: {
  centre?: readonly [number, number];
  rayon?: number;
  haut?: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<InstancedMesh>(null);
  const temps = useRef(0);
  const o = useMemo(() => new Object3D(), []);
  const liste = useMemo(
    () =>
      Array.from({ length: NB_ETINCELLES }, (_, k) => {
        const f = (g: number) => {
          const v = Math.sin(k * 12.9898 + g * 78.233) * 43758.5453;
          return v - Math.floor(v);
        };
        return {
          x: centre[0] + (f(1) - 0.5) * 2 * rayon,
          z: centre[1] + (f(2) - 0.5) * 2 * rayon,
          y: f(3) * haut,
          v: 0.25 + f(4) * 0.35,
          t: 0.045 + f(5) * 0.05,
          p: f(6) * 6.28,
        };
      }),
    [centre, rayon, haut],
  );
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    const t = temps.current;
    liste.forEach((e, k) => {
      const y = (e.y + e.v * t) % haut;
      o.position.set(e.x + Math.sin(t * 0.8 + e.p) * 0.3, y, e.z + Math.cos(t * 0.6 + e.p) * 0.2);
      // Elles naissent et s'éteignent en douceur, et scintillent.
      const vie = Math.sin((y / haut) * Math.PI);
      o.scale.setScalar(e.t * vie * (0.7 + 0.3 * Math.sin(t * 5 + e.p)));
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[GEO.bille, matLumineux(T.etincelle), NB_ETINCELLES]}
      frustumCulled={false}
    />
  );
}
