/**
 * Le décor du monde Espace (rendus ESPACE-*, validés par Fabio) : planètes à bandes et à anneau,
 * lune en mousse, étoiles dodues, cristaux, arbres ronds, cratère de poussière d'étoiles, fusée de
 * Popcorn, comète. Tout en code (plus de Meshy). Partagé par la Baie des Comètes et ses trois jeux.
 */
import { useMemo, useRef, type JSX, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  Color,
  ExtrudeGeometry,
  Float32BufferAttribute,
  InstancedMesh,
  LatheGeometry,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  Object3D,
  Shape,
  SphereGeometry,
  Vector2,
  type BufferGeometry,
  type Group,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LueurSol, Mare, matLiquide, matLueur } from './liquide';
import { TEINTES_ESPACE as T, type Palette } from './palettes';
import {
  GEO,
  OmbreDouce,
  mat,
  matBrillant,
  matLumineux,
  matPelage,
  textureFibres,
} from './partage';
import { avancerTemps } from './tempsContinu';

/* ---------------------------------------------------------------- les étoiles */

/** Une étoile à cinq branches rondes et dodues, debout, rayon 1. */
function geoEtoile(): BufferGeometry {
  const s = new Shape();
  const n = 10;
  const p = Array.from({ length: n }, (_, k) => {
    const a = Math.PI / 2 + (k / n) * Math.PI * 2;
    const r = k % 2 ? 0.46 : 0.86;
    return new Vector2(Math.cos(a) * r, Math.sin(a) * r);
  });
  // Des courbes qui passent par le milieu de chaque côté : aucune pointe.
  const milieu = (a: Vector2, b: Vector2, t: number) => a.clone().lerp(b, t);
  s.moveTo(...milieu(p[0]!, p[1]!, 0.3).toArray());
  for (let k = 1; k <= n; k++) {
    const [avant, ici, apres] = [p[k - 1]!, p[k % n]!, p[(k + 1) % n]!];
    s.lineTo(...milieu(ici, avant, 0.3).toArray());
    s.quadraticCurveTo(ici.x, ici.y, ...milieu(ici, apres, 0.3).toArray());
  }
  return new ExtrudeGeometry(s, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.17,
    bevelSize: 0.14,
    bevelSegments: 5,
    curveSegments: 5,
  }).translate(0, 0, -0.06);
}
export const GEO_ETOILE = geoEtoile();

export function Etoile({
  couleur = T.etoile,
  taille = 1,
}: {
  couleur?: string;
  taille?: number;
}): JSX.Element {
  return <mesh geometry={GEO_ETOILE} material={matPelage(couleur, '#fff6d8')} scale={taille} />;
}

/* --------------------------------------------------------------- les planètes */

let matBandes: MeshPhysicalMaterial | null = null;
/** Feutrine dont la couleur vient des sommets (les bandes des planètes). */
function matPlanete(): MeshPhysicalMaterial {
  matBandes ??= new MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.9,
    sheen: 1,
    sheenColor: new Color('#ffe9f4'),
    sheenRoughness: 0.5,
    bumpMap: textureFibres(),
    bumpScale: 0.8,
  });
  return matBandes;
}
const planetes = new Map<number, BufferGeometry>();
function geoPlanete(variante: number): BufferGeometry {
  const deja = planetes.get(variante);
  if (deja) return deja;
  const teintes = T.planetes[variante]!.slice(0, 3).map((c) => new Color(c));
  const g = new SphereGeometry(1, 40, 32);
  const p = g.attributes.position!;
  const couleurs: number[] = [];
  const c = new Color();
  for (let k = 0; k < p.count; k++) {
    // Des bandes qui ondulent un peu, aux bords doux.
    const a = Math.atan2(p.getZ(k), p.getX(k));
    const y = p.getY(k) + Math.sin(a * 3 + variante) * 0.035;
    const b = Math.sin(y * 9 + variante * 2);
    c.copy(teintes[0]!)
      .lerp(teintes[1]!, Math.max(0, Math.min(1, b * 2)))
      .lerp(teintes[2]!, Math.max(0, Math.min(1, -b * 2 - 0.6)));
    couleurs.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new Float32BufferAttribute(couleurs, 3));
  planetes.set(variante, g);
  return g;
}
/** L'anneau : un disque de feutre percé, aux bords ronds, pour une planète de rayon 1. */
const GEO_ANNEAU_PLANETE = new LatheGeometry(
  Array.from({ length: 17 }, (_, k) => {
    const a = (k / 16) * Math.PI * 2;
    return new Vector2(1.52 + Math.cos(a) * 0.2, Math.sin(a) * 0.055);
  }),
  56,
);

/** Une planète à bandes (rayon 1 × `taille`), avec ou sans son anneau penché. */
export function Planete({
  variante,
  taille = 1,
  anneau = true,
  incline = 0.32,
}: {
  variante: number;
  taille?: number;
  anneau?: boolean;
  /** Bascule vers nous : l'anneau s'ouvre plus ou moins. */
  incline?: number;
}): JSX.Element {
  const v = variante % T.planetes.length;
  return (
    <group scale={taille} rotation={[incline, 0, -0.3]}>
      <mesh geometry={geoPlanete(v)} material={matPlanete()} />
      {anneau && (
        <mesh geometry={GEO_ANNEAU_PLANETE} material={matPelage(T.planetes[v]![3], '#fff2f8')} />
      )}
    </group>
  );
}

/** Un creux rond posé sur une boule : le bourrelet et son fond. */
function creux(theta: number, phi: number, r: number) {
  return { p: new Vector2(theta, phi), r };
}
const CREUX_LUNE = [
  creux(0.4, 1.25, 0.26),
  creux(-0.5, 1.6, 0.2),
  creux(0.15, 2.05, 0.17),
  creux(1.2, 1.7, 0.22),
  creux(-1.2, 1.1, 0.18),
  creux(-0.35, 0.95, 0.13),
];

/** Une boule à cratères (la lune de la Comète, la petite Terre du départ), rayon 1 × `taille`. */
export function Lune({
  taille = 1,
  couleur = T.fromage,
  ombre = T.fromageOmbre,
}: {
  taille?: number;
  couleur?: string;
  ombre?: string;
}): JSX.Element {
  return (
    <group scale={taille}>
      <mesh geometry={GEO.boule} material={matPelage(couleur, '#fffbe0')} scale={2} />
      {CREUX_LUNE.map(({ p, r }, k) => (
        <group key={k} rotation={[0, p.x, 0]}>
          <group rotation={[p.y, 0, 0]}>
            <group position={[0, 0.985, 0]} scale={r * 2}>
              <mesh
                geometry={GEO.boule}
                material={matPelage(ombre, couleur)}
                scale={[0.8, 0.1, 0.8]}
              />
              <mesh
                geometry={GEO.tore}
                material={matPelage(couleur, '#fffbe0')}
                scale={[1, 0.9, 1]}
              />
            </group>
          </group>
        </group>
      ))}
    </group>
  );
}

/* ------------------------------------------------- cristaux, arbres, cratères */

const GEO_CRISTAL = mergeGeometries(
  (
    [
      [0, 0, 0.2, 0.9, 0, 0],
      [0.2, 0.06, 0.14, 0.6, 0.12, -0.35],
      [-0.2, 0.02, 0.15, 0.5, -0.08, 0.38],
      [0.02, 0.18, 0.12, 0.42, 0.42, 0],
    ] as const
  ).map(([x, z, r, h, rx, rz]) =>
    new LatheGeometry(
      [
        new Vector2(0, 0),
        new Vector2(r * 0.8, 0),
        new Vector2(r, h * 0.55),
        new Vector2(r * 0.55, h * 0.88),
        new Vector2(0, h),
      ],
      8,
    )
      .rotateX(rx)
      .rotateZ(rz)
      .translate(x, 0, z),
  ),
);

/** Un bouquet de cristaux arrondis. */
export function Cristaux({
  couleur = T.cristaux[0],
  taille = 1,
}: {
  couleur?: string;
  taille?: number;
}): JSX.Element {
  return <mesh geometry={GEO_CRISTAL} material={matPelage(couleur, '#ffffff')} scale={taille} />;
}

/** Un arbre rond comme une planète, ou une étoile sur son tronc (`etoile`). */
export function ArbreBoule({
  palette,
  taille = 1,
  variante = 0,
  etoile = false,
}: {
  palette: Palette;
  taille?: number;
  variante?: number;
  etoile?: boolean;
}): JSX.Element {
  const c = T.boules[variante % T.boules.length]!;
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.5, 1.5]} opacite={0.35} />
      <mesh
        geometry={GEO.pot}
        material={matPelage(T.tronc, T.caillouClair)}
        position={[0, 0.35, 0]}
        rotation={[Math.PI, 0, 0]}
        scale={[0.3, 0.75, 0.3]}
      />
      {etoile ? (
        <group position={[0, 1.3, 0]}>
          <Etoile couleur={T.etoiles[variante % T.etoiles.length]!} taille={0.72} />
        </group>
      ) : (
        <>
          <mesh
            geometry={GEO.boule}
            material={matPelage(c, T.reflet)}
            position={[0, 1.35, 0]}
            scale={1.5}
          />
          {[0.3, 1.7, 2.9, 4.4, 5.5].map((a, k) => (
            <mesh
              key={a}
              geometry={GEO.bille}
              material={matPelage(T.boules[(variante + 2) % T.boules.length]!, '#ffffff')}
              position={[Math.sin(a) * 0.68, 1.35 + ((k % 3) - 1) * 0.3, Math.cos(a) * 0.68]}
              scale={0.24}
            />
          ))}
        </>
      )}
    </group>
  );
}

/** Un petit cratère posé sur le sol. */
export function Cratere({ taille = 1 }: { taille?: number }): JSX.Element {
  return (
    <group scale={taille}>
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.luneSombre, T.lune)}
        position={[0, 0.02, 0]}
        scale={[0.86, 0.06, 0.86]}
      />
      <mesh
        geometry={GEO.tore}
        material={matPelage(T.lune, T.luneClaire)}
        position={[0, 0.05, 0]}
        scale={[1, 1.5, 1]}
      />
    </group>
  );
}

/** Un caillou de l'espace, bosselé. */
export function Caillou({ taille = 1 }: { taille?: number }): JSX.Element {
  return (
    <group scale={taille}>
      {(
        [
          [0, 0, 0, 1.7],
          [0.5, 0.25, 0.2, 1],
          [-0.45, -0.3, 0.3, 1.05],
          [0.1, 0.45, -0.3, 1],
          [-0.3, 0.35, 0.35, 0.8],
        ] as const
      ).map(([x, y, z, s], k) => (
        <mesh
          key={k}
          geometry={GEO.bille}
          material={matPelage(k % 2 ? T.caillouClair : T.caillou, '#ffffff')}
          position={[x, y, z]}
          scale={s}
        />
      ))}
    </group>
  );
}

const matPoussiere = () =>
  matLiquide({ base: T.poussiere, clair: T.poussiereClaire, sombre: T.poussiereSombre });

/** Le cratère plein de poussière d'étoiles qui scintille. */
export function MarePoussiere({
  largeur,
  profondeur,
  immobile,
}: {
  largeur: number;
  profondeur: number;
  immobile: boolean;
}): JSX.Element {
  return (
    <group>
      <group scale={[1, 2.4, 1]}>
        <Mare
          largeur={largeur}
          profondeur={profondeur}
          rayon={1.35}
          liquide={matPoussiere()}
          bord={matPelage(T.lune, T.luneClaire)}
          lueur={matLueur(T.cristaux[1], 0.5)}
        />
      </group>
      <Scintille largeur={largeur - 0.9} profondeur={profondeur - 0.9} immobile={immobile} />
    </group>
  );
}

const NB_SCINTILLE = 46;
const COULEURS_SCINTILLE = [T.etincelle, '#ffffff', T.cristaux[0], T.cristaux[2]].map(
  (c) => new Color(c),
);
const placer = new Object3D();
/** Des paillettes qui s'allument et s'éteignent à plat. */
function Scintille({
  largeur,
  profondeur,
  immobile,
}: {
  largeur: number;
  profondeur: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<InstancedMesh>(null);
  const temps = useRef(0);
  const colorie = useRef(false);
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    for (let k = 0; k < NB_SCINTILLE; k++) {
      const u = (k * 0.618) % 1;
      const v = (k * 0.7549) % 1;
      placer.position.set((u - 0.5) * largeur, 0.14, (v - 0.5) * profondeur);
      placer.scale.setScalar(
        (0.035 + (k % 4) * 0.014) * Math.max(0.15, Math.sin(temps.current * (1 + u) + k * 2.3)),
      );
      placer.updateMatrix();
      m.setMatrixAt(k, placer.matrix);
      if (!colorie.current) m.setColorAt(k, COULEURS_SCINTILLE[k % COULEURS_SCINTILLE.length]!);
    }
    colorie.current = true;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[GEO.bille, matLumineux('#ffffff'), NB_SCINTILLE]}
      frustumCulled={false}
    />
  );
}

/* ------------------------------------------------------------------- la fusée */

const GEO_FUSEE = new LatheGeometry(
  (
    [
      [0, 0.25],
      [0.36, 0.27],
      [0.56, 0.5],
      [0.66, 0.95],
      [0.62, 1.4],
      [0.5, 1.74],
    ] as const
  ).map(([x, y]) => new Vector2(x, y)),
  36,
);
const GEO_NEZ = new LatheGeometry(
  (
    [
      [0.51, 1.72],
      [0.45, 1.9],
      [0.33, 2.12],
      [0.18, 2.3],
      [0.06, 2.37],
      [0, 2.38],
    ] as const
  ).map(([x, y]) => new Vector2(x, y)),
  36,
);

/** La fusée de Popcorn : au garage, hublot éteint ; prête, elle ronronne et sa porte s'éclaire. */
export function Fusee({
  palette,
  ouvert,
  immobile,
}: {
  palette: Palette;
  ouvert: boolean;
  immobile: boolean;
}): JSX.Element {
  const corps = useRef<Group>(null);
  const flammes = useRef<Group>(null);
  const temps = useRef(0);
  useFrame((_, dt) => {
    if (!ouvert || immobile) return;
    temps.current = avancerTemps(temps.current, dt);
    const t = temps.current;
    if (corps.current) {
      corps.current.position.y = 0.12 + Math.sin(t * 2.1) * 0.05;
      corps.current.rotation.z = Math.sin(t * 1.3) * 0.02;
    }
    flammes.current?.scale.set(1, 0.85 + Math.sin(t * 17) * 0.2, 1);
  });
  const blanc = matPelage(T.fusee, '#ffffff');
  const rose = matPelage(T.fuseeBout, '#ffe0e6');
  const ailes = matPelage(T.fuseeAiles, '#ffe2b0');
  return (
    <group scale={1.15}>
      <OmbreDouce c={palette.lumiere.ombre} s={[2.2, 2]} opacite={0.42} />
      {ouvert && <LueurSol p={[0, 0, 0.3]} taille={3.4} opacite={0.85} couleur={T.flamme} />}
      {/* Son socle de feutre. */}
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.lune, T.luneClaire)}
        position={[0, 0.03, 0]}
        scale={[1.7, 0.18, 1.6]}
      />
      <group ref={corps} position={[0, 0.08, 0]} name={ouvert ? 'fusee-prete' : 'fusee-au-garage'}>
        <mesh geometry={GEO_FUSEE} material={blanc} />
        <mesh geometry={GEO_NEZ} material={rose} />
        <mesh
          geometry={GEO.tore}
          material={rose}
          position={[0, 0.5, 0]}
          scale={[1.16, 0.8, 1.16]}
        />
        <mesh
          geometry={GEO.pot}
          material={matPelage(T.luneSombre, T.lune)}
          position={[0, 0.2, 0]}
          rotation={[Math.PI, 0, 0]}
          scale={[0.6, 0.18, 0.6]}
        />
        {[0.55, 2.65, 4.75].map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh
              geometry={GEO.boule}
              material={ailes}
              position={[0, 0.42, -0.72]}
              rotation={[0.55, 0, 0]}
              scale={[0.17, 0.85, 0.48]}
            />
          </group>
        ))}
        {/* Le hublot, tourné vers la clairière. */}
        <mesh
          geometry={GEO.boule}
          material={ouvert ? matLumineux(T.orClair) : matBrillant(T.hublot)}
          position={[0, 1.32, 0.52]}
          scale={[0.5, 0.5, 0.28]}
        />
        <mesh
          geometry={GEO.tore}
          material={ailes}
          position={[0, 1.32, 0.57]}
          rotation={[Math.PI / 2, 0, 0]}
          scale={[0.54, 0.8, 0.54]}
        />
        {ouvert && (
          <group ref={flammes} position={[0, 0.12, 0]}>
            <mesh
              geometry={GEO.boule}
              material={matLumineux(T.flamme)}
              position={[0, -0.06, 0]}
              scale={[0.42, 0.34, 0.42]}
            />
          </group>
        )}
      </group>
    </group>
  );
}

/* ------------------------------------------------------ la comète et ses traces */

/** La comète et la poussière brillent d'elles-mêmes : la brume ne les pâlit pas. */
const matTrainee = new MeshBasicMaterial({ color: T.etincelle, toneMapped: false, fog: false });
const matComete = new MeshBasicMaterial({ color: T.orClair, toneMapped: false, fog: false });

/**
 * Une traînée de poussière d'étoiles derrière un point (repère du parent, vers `sens`) : des
 * paillettes qui s'éloignent, rapetissent et scintillent.
 */
export function Trainee({
  sens,
  largeur = 0.3,
  nombre = 40,
  taille = 0.08,
  vitesse = 1.4,
  immobile,
}: {
  /** Vers où elle s'étire (sa longueur est celle du vecteur). */
  sens: readonly [number, number, number];
  largeur?: number;
  nombre?: number;
  taille?: number;
  vitesse?: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<InstancedMesh>(null);
  const temps = useRef(0);
  const grains = useMemo(
    () =>
      Array.from({ length: nombre }, (_, k) => {
        const f = (g: number) => {
          const v = Math.sin(k * 12.9898 + g * 78.233) * 43758.5453;
          return v - Math.floor(v);
        };
        return { x: f(1) - 0.5, y: f(2) - 0.5, z: f(3) - 0.5, d: f(4), t: 0.4 + f(5) * 0.6 };
      }),
    [nombre],
  );
  useFrame((_, dt) => {
    const m = ref.current;
    if (!m) return;
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    grains.forEach((g, k) => {
      const u = (g.d + temps.current * vitesse * 0.4) % 1;
      const l = largeur * (0.5 + u * 1.2);
      placer.position.set(sens[0] * u + g.x * l, sens[1] * u + g.y * l, sens[2] * u + g.z * l);
      placer.scale.setScalar(
        taille * g.t * (1 - u) * (0.75 + 0.25 * Math.sin(temps.current * 9 + k)),
      );
      placer.updateMatrix();
      m.setMatrixAt(k, placer.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[GEO.bille, matTrainee, nombre]} frustumCulled={false} />;
}

/** La grande comète : une boule de lumière et sa longue traîne. */
export function GrandeComete({
  sens,
  taille = 1,
  immobile,
}: {
  sens: readonly [number, number, number];
  taille?: number;
  immobile: boolean;
}): JSX.Element {
  return (
    <group>
      <mesh geometry={GEO.boule} material={matComete} scale={taille * 1.5} />
      <mesh geometry={GEO.boule} material={matHalo} scale={taille * 2.3} />
      <Trainee
        sens={sens}
        largeur={taille * 1.2}
        nombre={110}
        taille={taille * 0.26}
        immobile={immobile}
      />
    </group>
  );
}
const matHalo = new MeshBasicMaterial({
  color: T.or,
  transparent: true,
  opacity: 0.35,
  depthWrite: false,
  toneMapped: false,
  fog: false,
});

/** Tout ce qui flotte : monte et descend doucement, tourne à peine. */
export function Flotte({
  p,
  phase = 0,
  ampleur = 0.15,
  immobile,
  children,
}: {
  p: readonly [number, number, number];
  phase?: number;
  ampleur?: number;
  immobile: boolean;
  children: ReactNode;
}): JSX.Element {
  const ref = useRef<Group>(null);
  const temps = useRef(phase);
  useFrame((_, dt) => {
    if (!ref.current || immobile) return;
    temps.current = avancerTemps(temps.current, dt);
    ref.current.position.y = p[1] + Math.sin(temps.current * 0.9) * ampleur;
    ref.current.rotation.y = Math.sin(temps.current * 0.35) * 0.4;
  });
  return (
    <group ref={ref} position={[p[0], p[1], p[2]]}>
      {children}
    </group>
  );
}

/** La cape rouge de Popcorn (elle flotte derrière lui), dans le repère d'un cochon d'Inde. */
export function Cape(): JSX.Element {
  const tissu = matPelage(T.cape, '#ffb0a8');
  return (
    <group>
      <mesh
        geometry={GEO.boule}
        material={tissu}
        position={[0, 0.76, -0.3]}
        rotation={[-0.62, 0, 0]}
        scale={[0.7, 0.1, 0.9]}
      />
      <mesh
        geometry={GEO.tore}
        material={tissu}
        position={[0, 0.5, 0.12]}
        rotation={[1.35, 0, 0]}
        scale={[0.86, 0.7, 0.86]}
      />
    </group>
  );
}

const matVerre = new MeshPhysicalMaterial({
  color: T.verre,
  transparent: true,
  opacity: 0.22,
  roughness: 0.08,
  depthWrite: false,
});

/** Le casque de Popcorn : une bulle claire et son col, dans le repère d'un cochon d'Inde. */
export function Casque(): JSX.Element {
  return (
    <group position={[0, 0.5, 0.26]}>
      <mesh geometry={GEO.boule} material={matVerre} scale={1.04} renderOrder={4} />
      {/* Le reflet, en haut à gauche. */}
      <mesh
        geometry={GEO.bille}
        material={matLumineux('#ffffff')}
        position={[-0.26, 0.34, 0.27]}
        rotation={[0, 0, 0.7]}
        scale={[0.16, 0.07, 0.05]}
      />
    </group>
  );
}
