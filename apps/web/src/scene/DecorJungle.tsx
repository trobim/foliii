/**
 * Décor du monde Jungle (rendus JUNGLE-0 à 3 validés par Fabio) : le grand arbre et sa petite
 * porte, la cascade et son eau turquoise, palmiers dodus, fougères, grandes feuilles rondes,
 * fleurs géantes, papillons. Tout en code, sans modèle à télécharger. Couleurs : TEINTES_JUNGLE
 * (palettes.ts).
 */
import { useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  BufferGeometry,
  CatmullRomCurve3,
  CircleGeometry,
  ExtrudeGeometry,
  Shape,
  SphereGeometry,
  TubeGeometry,
  Vector3,
  type Group,
  type Material,
  type MeshBasicMaterial,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LueurSol, Mare, matLiquide, matLueur } from './liquide';
import { TEINTES_JUNGLE as T, type Palette } from './palettes';
import { GEO, OmbreDouce, mat, matLumineux, matPelage } from './partage';
import { avancerTemps } from './tempsContinu';

type P3 = [number, number, number];

export const matEau = (): MeshBasicMaterial =>
  matLiquide({ base: T.eau, clair: T.eauClaire, sombre: T.eauSombre });

/** La mare turquoise au rebord de mousse. */
export const MareEau = (p: { largeur: number; profondeur: number; rayon: number }) => (
  <Mare
    {...p}
    liquide={matEau()}
    bord={matPelage(T.mousse, T.mousseClaire)}
    lueur={matLueur(T.eauClaire, 0.25)}
  />
);

/* ------------------------------------------------------------------ les feuilles */

/**
 * Une feuille dodue : couchée le long de +x depuis son pied, bombée, et qui retombe au bout
 * (`chute`). Peu de facettes : la forêt en compte des milliers.
 */
export function geoFeuille(
  longueur: number,
  largeur: number,
  chute: number,
  details: readonly [number, number] = [14, 8],
): BufferGeometry {
  const g = new SphereGeometry(0.5, details[0], details[1])
    .scale(longueur, 0.16 * largeur + 0.05, largeur)
    .translate(longueur / 2, 0, 0);
  const p = g.attributes.position!;
  for (let k = 0; k < p.count; k++) {
    const u = p.getX(k) / longueur;
    // Un creux le long de la nervure, et le bout qui descend.
    const nervure = Math.min(1, Math.abs(p.getZ(k)) / (largeur * 0.22));
    p.setY(k, p.getY(k) + nervure * 0.05 * largeur + Math.sin(u * 1.6) * 0.12 - u * u * chute);
  }
  g.computeVertexNormals();
  return g;
}

/** Couronne : `n` feuilles autour d'un pied, à la hauteur `y`. */
export function geoCouronne(
  feuille: BufferGeometry,
  n: number,
  y: number,
  releve = 0,
): BufferGeometry {
  return mergeGeometries(
    Array.from({ length: n }, (_, k) =>
      feuille
        .clone()
        .rotateZ(releve + (k % 2) * 0.16)
        .rotateY((k / n) * Math.PI * 2 + (k % 3) * 0.12)
        .translate(0, y, 0),
    ),
  );
}

const GEO_PALME = geoCouronne(geoFeuille(1.15, 0.5, 0.75), 8, 0);
const GEO_GRANDES = mergeGeometries([
  geoCouronne(geoFeuille(0.95, 0.85, 0.3), 5, 0.12, 0.55),
  geoCouronne(geoFeuille(0.7, 0.62, 0.15), 3, 0.18, 0.95),
]);
/** Une fronde de fougère : de petites folioles rondes de plus en plus courtes. */
const GEO_FRONDE = mergeGeometries(
  Array.from({ length: 7 }, (_, k) => {
    const u = k / 6;
    const l = 0.34 * Math.sin((0.28 + u * 0.72) * Math.PI) + 0.07;
    return [1, -1].map((s) =>
      new SphereGeometry(0.5, 8, 6)
        .scale(0.13, 0.05, l)
        .translate(0, 0, (s * l) / 2)
        .rotateY(s * -0.35)
        .translate(0.1 + u * 0.86, Math.sin(u * 2.4) * 0.34, 0),
    );
  }).flat(),
);
const GEO_FOUGERE = mergeGeometries([
  geoCouronne(GEO_FRONDE, 6, 0.04, 0.35),
  geoCouronne(GEO_FRONDE.clone().scale(0.7, 0.8, 0.7), 4, 0.1, 0.9),
]);

export function Palmier({
  palette,
  taille = 1,
  variante = 0,
}: {
  palette: Palette;
  taille?: number;
  variante?: number;
}): JSX.Element {
  const c = T.palmes[variante % T.palmes.length]!;
  const penche = 0.09 * (variante % 2 ? 1 : -1);
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.9, 1.8]} opacite={0.35} />
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh
          key={k}
          geometry={GEO.pot}
          material={matPelage(k % 2 ? T.tronc : T.troncClair, T.ecorce)}
          position={[penche * k * k * 0.25, 0.18 + k * 0.29, 0]}
          rotation={[0, 0, -penche * k * 0.4]}
          scale={[0.42 - k * 0.025, 0.36, 0.42 - k * 0.025]}
        />
      ))}
      <group position={[penche * 5, 1.62, 0]}>
        <mesh geometry={GEO_PALME} material={matPelage(c, T.reflet)} />
        {[0, 1, 2].map((k) => (
          <mesh
            key={k}
            geometry={GEO.bille}
            material={matPelage(T.noix, T.ecorce)}
            position={[Math.cos(k * 2.1) * 0.17, -0.12, Math.sin(k * 2.1) * 0.17]}
            scale={0.24}
          />
        ))}
      </group>
    </group>
  );
}

export function Fougere({ taille = 1, variante = 0 }: { taille?: number; variante?: number }) {
  return (
    <mesh
      geometry={GEO_FOUGERE}
      material={matPelage(T.fougeres[variante % T.fougeres.length]!, T.reflet)}
      scale={taille}
    />
  );
}

export function GrandesFeuilles({
  taille = 1,
  variante = 0,
}: {
  taille?: number;
  variante?: number;
}) {
  return (
    <mesh
      geometry={GEO_GRANDES}
      material={matPelage(T.feuilles[variante % T.feuilles.length]!, T.reflet)}
      scale={taille}
    />
  );
}

/** Une grosse fleur de feutre, tournée vers le haut (cinq pétales et son cœur). */
export function FleurGeante({
  couleur,
  taille = 1,
}: {
  couleur: string;
  taille?: number;
}): JSX.Element {
  return (
    <group scale={taille}>
      {[0, 1, 2, 3, 4].map((k) => (
        <group key={k} rotation={[0, (k / 5) * Math.PI * 2, 0]}>
          <mesh
            geometry={GEO.boule}
            material={matPelage(couleur, '#ffffff')}
            position={[0.36, 0.06, 0]}
            rotation={[0, 0, 0.25]}
            scale={[0.62, 0.18, 0.5]}
          />
        </group>
      ))}
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.coeur, '#fff3c4')}
        position={[0, 0.13, 0]}
        scale={[0.36, 0.24, 0.36]}
      />
    </group>
  );
}

export function Galets({ palette, taille = 1 }: { palette: Palette; taille?: number }) {
  const pierre = matPelage(T.pierre, T.pierreClaire);
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.1, 0.95]} opacite={0.35} />
      <mesh
        geometry={GEO.boule}
        material={pierre}
        position={[-0.1, 0.22, 0]}
        scale={[0.8, 0.56, 0.68]}
      />
      <mesh
        geometry={GEO.boule}
        material={pierre}
        position={[0.32, 0.12, 0.2]}
        scale={[0.42, 0.3, 0.38]}
      />
      <mesh
        geometry={GEO.boule}
        material={matPelage(T.mousse, T.mousseClaire)}
        position={[-0.12, 0.42, -0.02]}
        scale={[0.6, 0.22, 0.5]}
      />
    </group>
  );
}

/* ------------------------------------------------------------------ les lianes */

/** Une liane : un gros fil de feutre qui passe par ces points. */
export function geoLiane(points: readonly P3[], rayon: number, pas = 28): TubeGeometry {
  return new TubeGeometry(
    new CatmullRomCurve3(points.map((p) => new Vector3(...p))),
    pas,
    rayon,
    8,
  );
}

/* ------------------------------------------------------------------ la cascade */

const GEO_RIDEAU = (() => {
  // Le rideau d'eau : il passe par-dessus le rocher, puis tombe.
  const s = new Shape();
  s.moveTo(-0.5, 1.02);
  s.quadraticCurveTo(0.08, 1.06, 0.12, 0.8);
  s.lineTo(0.2, 0);
  s.lineTo(0.02, 0);
  s.lineTo(-0.06, 0.78);
  s.quadraticCurveTo(-0.08, 0.92, -0.5, 0.9);
  return new ExtrudeGeometry(s, {
    depth: 1,
    bevelEnabled: true,
    bevelSize: 0.04,
    bevelThickness: 0.04,
    curveSegments: 10,
  })
    .translate(0, 0, -0.5)
    .rotateY(-Math.PI / 2);
})();

/** Une petite cascade entre des rochers moussus ; l'eau tombe vers +z, devant elle. */
export function Cascade({
  palette,
  taille = 1,
  immobile,
}: {
  palette: Palette;
  taille?: number;
  immobile: boolean;
}): JSX.Element {
  const ecume = useRef<Group>(null);
  const temps = useRef(0);
  useFrame((_, dt) => {
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    ecume.current?.children.forEach((b, k) => {
      const s = 0.2 + (k % 3) * 0.05;
      b.scale.setScalar(s * (1 + Math.sin(temps.current * 3 + k * 1.7) * 0.18));
    });
  });
  const pierre = matPelage(T.pierre, T.pierreClaire);
  const mousse = matPelage(T.mousse, T.mousseClaire);
  return (
    <group scale={taille}>
      <OmbreDouce c={palette.lumiere.ombre} s={[2.6, 1.8]} opacite={0.35} />
      {(
        [
          [-0.72, 0.5, -0.05, 0.9, 1.25, 1],
          [0.74, 0.46, -0.05, 0.86, 1.1, 0.95],
          [0, 0.4, -0.35, 1.4, 1.05, 0.9],
          [-1.1, 0.2, 0.25, 0.6, 0.55, 0.6],
          [1.12, 0.18, 0.28, 0.55, 0.5, 0.55],
        ] as const
      ).map(([x, y, z, a, b, c], k) => (
        <mesh
          key={k}
          geometry={GEO.boule}
          material={pierre}
          position={[x, y, z]}
          scale={[a, b, c]}
        />
      ))}
      <mesh
        geometry={GEO.boule}
        material={mousse}
        position={[-0.74, 1.05, -0.1]}
        scale={[0.76, 0.34, 0.8]}
      />
      <mesh
        geometry={GEO.boule}
        material={mousse}
        position={[0.76, 0.94, -0.1]}
        scale={[0.72, 0.32, 0.76]}
      />
      <mesh
        geometry={GEO.boule}
        material={mousse}
        position={[0, 0.92, -0.6]}
        scale={[1.2, 0.36, 0.6]}
      />
      <mesh
        geometry={GEO_RIDEAU}
        material={matEau()}
        position={[0, 0, 0.32]}
        scale={[0.72, 1, 1]}
      />
      <group ref={ecume}>
        {[-0.4, -0.2, 0, 0.2, 0.4, -0.3, 0.3].map((x, k) => (
          <mesh
            key={k}
            geometry={GEO.bille}
            material={matLumineux(T.ecume)}
            position={[x, 0.06, 0.55 + (k > 4 ? 0.14 : 0)]}
          />
        ))}
      </group>
      <group position={[-1.05, 0.5, 0.35]} rotation={[0.5, 0, 0.3]}>
        <FleurGeante couleur={T.roses[0]} taille={0.5} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ le grand arbre */

const GEO_PORTE = (() => {
  const s = new Shape();
  s.moveTo(-0.5, 0);
  s.lineTo(-0.5, 0.5);
  s.absarc(0, 0.5, 0.5, Math.PI, 0, true);
  s.lineTo(0.5, 0);
  s.closePath();
  return new ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false, curveSegments: 20 });
})();

/** Le grand arbre (2 × 2) : endormi, puis la fleur géante s'allume sur son tronc. */
export function GrandArbre({
  palette,
  ouvert,
  immobile,
}: {
  palette: Palette;
  ouvert: boolean;
  immobile: boolean;
}): JSX.Element {
  const houppier = useRef<Group>(null);
  const temps = useRef(0);
  useFrame((_, dt) => {
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    // Il respire tout doucement.
    houppier.current?.scale.setScalar(1 + Math.sin(temps.current * 0.9) * 0.012);
  });
  const bois = matPelage(T.tronc, T.ecorce);
  return (
    <group scale={1.3}>
      {ouvert && <LueurSol p={[0, 0, 1]} taille={3.2} opacite={0.8} couleur={T.lueur} />}
      <OmbreDouce c={palette.lumiere.ombre} s={[3, 2.8]} opacite={0.4} />
      <mesh
        geometry={GEO.capsule}
        material={bois}
        position={[0, 0.9, 0]}
        scale={[1.35, 1.15, 1.25]}
      />
      {[0.5, 1.5, 2.5, 3.7, 4.7, 5.6].map((a) => (
        <mesh
          key={a}
          geometry={GEO.boule}
          material={bois}
          position={[Math.sin(a) * 0.72, 0.16, Math.cos(a) * 0.68]}
          rotation={[0, a, 0]}
          scale={[0.42, 0.5, 0.8]}
        />
      ))}
      <group ref={houppier} position={[0, 2.6, 0]}>
        {(
          [
            [0, 0.55, 0, 2.3, 0],
            [0.95, 0.05, 0.3, 1.5, 1],
            [-0.95, 0.05, 0.25, 1.5, 2],
            [0.1, -0.05, 0.85, 1.4, 1],
            [0.15, 0, -0.85, 1.5, 2],
            [0.6, 1.05, 0.1, 1.3, 1],
            [-0.55, 1, 0.2, 1.25, 0],
          ] as const
        ).map(([x, y, z, s, c], k) => (
          <mesh
            key={k}
            geometry={GEO.boule}
            material={matPelage(T.houppiers[c]!, T.reflet)}
            position={[x, y, z]}
            scale={[s, s * 0.84, s]}
          />
        ))}
      </group>
      <mesh
        name={ouvert ? 'arbre-ouvert' : 'arbre-ferme'}
        geometry={GEO_PORTE}
        material={ouvert ? matLumineux(T.lueur) : mat(T.creux)}
        position={[0, 0.02, 0.6]}
        scale={[0.66, 0.74, 1]}
      />
      <mesh
        geometry={GEO.tore}
        material={matPelage(T.troncClair, T.ecorce)}
        position={[0, 0.4, 0.72]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[0.78, 0.9, 0.86]}
      />
      {/* La fleur géante, sur le tronc : en bouton, puis grande ouverte. */}
      <group position={[0, 1.42, 0.62]} rotation={[1.15, 0, 0]}>
        {ouvert ? (
          <FleurGeante couleur={T.roses[0]} taille={0.95} />
        ) : (
          <mesh
            geometry={GEO.boule}
            material={matPelage(T.roses[1], '#ffffff')}
            position={[0, 0.12, 0]}
            scale={[0.4, 0.56, 0.4]}
          />
        )}
      </group>
      <group position={[0.95, 0, 0.75]}>
        <Fougere taille={0.6} variante={1} />
      </group>
      <group position={[-0.98, 0, 0.7]}>
        <Fougere taille={0.55} variante={0} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------ les papillons */

const GEO_AILE = new CircleGeometry(0.5, 14).scale(1, 0.8, 1).translate(0.42, 0, 0);

/** Un papillon : deux ailes qui battent (`battement` : 0 posé, 1 en vol). */
export function Papillon({
  couleurs,
  taille = 1,
  immobile,
}: {
  couleurs: readonly [string, string];
  taille?: number;
  immobile: boolean;
}): JSX.Element {
  const ailes = useRef<Group>(null);
  const temps = useRef(couleurs[0].length + taille * 7);
  useFrame((_, dt) => {
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    const a = 0.5 + Math.sin(temps.current * 11) * 0.55;
    ailes.current?.children.forEach((g, k) => {
      g.rotation.y = (k ? -1 : 1) * a;
    });
  });
  const face = (c: string): Material => matLumineux2(c);
  return (
    <group scale={taille}>
      <mesh geometry={GEO.capsule} material={mat('#5a4636')} scale={[0.1, 0.2, 0.1]} />
      <group ref={ailes}>
        {[1, -1].map((s) => (
          <group key={s}>
            <group scale={[s, 1, 1]}>
              <mesh
                geometry={GEO_AILE}
                material={face(couleurs[0])}
                position={[0, 0.18, 0]}
                scale={0.6}
                rotation={[0, 0, 0.35]}
              />
              <mesh
                geometry={GEO_AILE}
                material={face(couleurs[1])}
                position={[0, -0.14, 0.01]}
                scale={0.46}
                rotation={[0, 0, -0.4]}
              />
            </group>
          </group>
        ))}
      </group>
    </group>
  );
}

const deuxFaces = new Map<string, MeshBasicMaterial>();
/** Une couleur vive visible des deux côtés (ailes). */
function matLumineux2(c: string): MeshBasicMaterial {
  let m = deuxFaces.get(c);
  if (!m) {
    m = matLumineux(c).clone();
    m.side = 2;
    deuxFaces.set(c, m);
  }
  return m;
}

/** Quelques papillons qui flânent au-dessus de la clairière. */
export function Papillons({
  centre,
  rayon = 4.5,
  immobile,
}: {
  centre: readonly [number, number];
  rayon?: number;
  immobile: boolean;
}): JSX.Element {
  const ref = useRef<Group>(null);
  const temps = useRef(0);
  const vols = useMemo(
    () =>
      [0, 1, 2, 3, 4].map((k) => ({
        r: rayon * (0.45 + k * 0.13),
        v: 0.16 + k * 0.03,
        d: k * 1.4,
      })),
    [rayon],
  );
  useFrame((_, dt) => {
    if (!immobile) temps.current = avancerTemps(temps.current, dt);
    const t = temps.current;
    ref.current?.children.forEach((g, k) => {
      const { r, v, d } = vols[k]!;
      const a = t * v + d;
      g.position.set(
        centre[0] + Math.cos(a) * r,
        1.5 + Math.sin(t * 0.9 + d) * 0.4,
        centre[1] + Math.sin(a * 1.3) * r * 0.8,
      );
      g.rotation.set(-0.9, -a, 0);
    });
  });
  return (
    <group ref={ref}>
      {vols.map((_, k) => (
        <group key={k}>
          <Papillon
            couleurs={T.papillons[k % T.papillons.length]!}
            taille={0.5}
            immobile={immobile}
          />
        </group>
      ))}
    </group>
  );
}
