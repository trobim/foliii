/**
 * La clairière dans les nuages (choix de Fabio, 19 décembre 2026, rendus NUAGES-J) : un anneau de
 * gros nuages en feutre opaques autour de la ferme, et des passages entre eux (nuagesPlan.ts) :
 * la course (banderole à damier, la piste file dehors), la Neige (lueur bleue et flocons quand
 * elle est ouverte), les mondes fermés (nuages endormis, lueur de leur couleur derrière) et les
 * passages des villageois. Un grand pré pastel continue sous les nuages : plus d'île qui flotte.
 *
 * Tout l'anneau est UN maillage instancié (un appel de dessin). Les passages se touchent : la
 * course ouvre la course, la Neige ouvre le départ vers le Mont Givre ; un nuage endormi se
 * trémousse quand on le touche.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  DoubleSide,
  Group,
  InstancedMesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three';
import { ArcheCourse } from './ArcheCourse';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { GEO, MAT_INVISIBLE, mat, melange, textureFibres } from './partage';
import { Pancarte, textureBrume } from './PorteGlace';
import type { Palette } from './palettes';
import type { Ile } from './plan';
import { nuagesDe, type IdDormeur, type SurBord } from './nuagesPlan';

const GEO_BOULE = new SphereGeometry(1, 18, 12);
const GEO_PLAN = new PlaneGeometry(1, 1);
/** Œil fermé : un petit arc (demi-tore), posé en « ‿ ». */
const GEO_PAUPIERE = new TorusGeometry(0.24, 0.06, 8, 16, Math.PI);

/** Couleur de la lueur de chaque monde derrière son nuage. */
const LUEUR: Readonly<Record<IdDormeur, string>> = {
  neige: '#9fdcff',
  volcan: '#ffa56b',
  espace: '#b99bff',
  jungle: '#97dc7c',
};

const lueurs = new Map<string, MeshBasicMaterial>();
function matLueur(couleur: string, opacite: number): MeshBasicMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = lueurs.get(cle);
  if (!m) {
    m = new MeshBasicMaterial({
      map: textureBrume(couleur),
      transparent: true,
      opacity: opacite,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    lueurs.set(cle, m);
  }
  return m;
}

let matPre: MeshLambertMaterial | null = null;

const nuages = new Map<string, MeshPhysicalMaterial>();
/**
 * Feutre de nuage : très mat, velours clair sur les bords, et une lumière propre (émissive) pour
 * rester blanc crème même à l'ombre : un nuage gris ferait sale (rendu NUAGES-J).
 */
function matNuage(couleur: string): MeshPhysicalMaterial {
  let m = nuages.get(couleur);
  if (!m) {
    m = new MeshPhysicalMaterial({
      color: couleur,
      emissive: couleur,
      emissiveIntensity: 0.42,
      roughness: 0.92,
      metalness: 0,
      sheen: 1,
      sheenColor: '#ffffff',
      sheenRoughness: 0.5,
      bumpMap: textureFibres(),
      bumpScale: 0.6,
    });
    nuages.set(couleur, m);
  }
  return m;
}

/** Angle d'un repère local dont le +z regarde dehors (normale du bord). */
const angleDe = (p: SurBord) => Math.atan2(p.nx, p.nz);

function appuyer(ev: ThreeEvent<MouseEvent>, faire?: () => void, autre?: () => void) {
  ev.stopPropagation();
  if (ev.delta > SEUIL_GLISSE) return;
  if (faire) faire();
  else autre?.();
}

export interface NuagesProps {
  palette: Palette;
  ile: Ile;
  /** Le monde Neige est ouvert (niveau atteint) : son passage luit. */
  neigeOuverte: boolean;
  /** Niveau qui ouvre la Neige (pancarte du nuage endormi), `null` : pas de pancarte. */
  niveauNeige: number | null;
  onToucherNeige?: (() => void) | undefined;
  onToucherCourse?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  /** La course est là (sinon son passage reste vide). */
  course?: boolean | undefined;
  mouvementReduit?: boolean | undefined;
}

export function Nuages({
  palette,
  ile,
  neigeOuverte,
  niveauNeige,
  onToucherNeige,
  onToucherCourse,
  onAutre,
  course = true,
  mouvementReduit = false,
}: NuagesProps): JSX.Element {
  const plan = useMemo(() => nuagesDe(ile), [ile]);
  const a = palette.ambiance;
  const feutre = matNuage(a.nuage);
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    plan.bouffees.forEach((b, n) => {
      o.position.set(b.x, b.r * b.h * 0.55, b.z);
      o.scale.set(b.r, b.r * b.h, b.r);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [plan]);

  matPre ??= new MeshLambertMaterial();
  matPre.color.set(palette.sol.tuiles.herbe[0]);

  const passage = (id: string) => plan.passages.find((p) => p.id === id);
  const pCourse = passage('course');
  const pNeige = passage('neige');

  return (
    <group name="clairiere-nuages">
      {/* Le pré continue sous les nuages et au-delà : plus de bord d'île. */}
      <mesh
        geometry={GEO_PLAN}
        material={matPre}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[ile.centreX, -0.035, ile.centreZ]}
        scale={[400, 400, 1]}
        receiveShadow
      />
      <instancedMesh
        key={plan.bouffees.length}
        ref={ref}
        args={[GEO_BOULE, feutre, plan.bouffees.length]}
        name="anneau-de-nuages"
      />
      {course && pCourse && (
        <PassageCourse
          palette={palette}
          p={pCourse}
          onToucher={onToucherCourse}
          onAutre={onAutre}
        />
      )}
      {pNeige &&
        (neigeOuverte ? (
          <PassageNeige
            p={pNeige}
            onToucher={onToucherNeige}
            onAutre={onAutre}
            mouvementReduit={mouvementReduit}
          />
        ) : (
          <Dormeur
            palette={palette}
            p={{ ...pNeige, id: 'neige' }}
            niveau={niveauNeige}
            onToucher={onToucherNeige}
            mouvementReduit={mouvementReduit}
          />
        ))}
      {plan.dormeurs.map((d) => (
        <Dormeur
          key={d.id}
          palette={palette}
          p={d}
          niveau={null}
          mouvementReduit={mouvementReduit}
        />
      ))}
    </group>
  );
}

/** Zone d'appui invisible dans le repère local d'un passage (doigts d'enfant). */
function Zone({
  nom,
  z,
  l,
  p,
  h,
  faire,
  autre,
}: {
  nom: string;
  z: number;
  l: number;
  p: number;
  h: number;
  faire?: (() => void) | undefined;
  autre?: (() => void) | undefined;
}) {
  const curseur = useRef(false);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  return (
    <mesh
      name={nom}
      geometry={GEO.cube}
      material={MAT_INVISIBLE}
      position={[0, h / 2, z]}
      scale={[l, h, p]}
      onClick={(ev) => appuyer(ev, faire, autre)}
      onPointerOver={(ev) => {
        if (!faire) return;
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseur.current = true;
      }}
      onPointerOut={() => {
        if (curseur.current) document.body.style.cursor = '';
        curseur.current = false;
      }}
    />
  );
}

/** Le passage de la course : l'arche à damier au ras de la clairière, la piste file dehors. */
function PassageCourse({
  palette,
  p,
  onToucher,
  onAutre,
}: {
  palette: Palette;
  p: SurBord;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
}) {
  const sable = palette.sol.tuiles.piste;
  const LONG = 7;
  const LARGE = 2.1;
  return (
    <group name="passage-course" position={[p.x, 0, p.z]} rotation={[0, angleDe(p), 0]}>
      {/* La piste : trois couloirs de sable, deux lignes blanches. */}
      <mesh
        geometry={GEO_PLAN}
        material={mat(sable[0])}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.004, LONG / 2 - 0.3]}
        scale={[LARGE, LONG, 1]}
      />
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          geometry={GEO_PLAN}
          material={mat('#fffaf0')}
          rotation={[-Math.PI / 2, 0, 0]}
          position={[(s * LARGE) / 6, 0.008, LONG / 2 - 0.3]}
          scale={[0.05, LONG, 1]}
        />
      ))}
      {/* Une botte de foin à sauter, au loin. */}
      <mesh
        geometry={GEO.cube}
        material={mat('#efcf7a')}
        position={[LARGE / 3, 0.16, 3.4]}
        scale={[0.5, 0.3, 0.32]}
      />
      <group position={[0, 0, 0.15]}>
        <ArcheCourse
          palette={palette}
          ecart={LARGE + 0.1}
          haut={1.45}
          onToucher={onToucher}
          onAutre={onAutre}
          ombres={false}
        />
      </group>
      <Zone
        nom="passage-de-la-course"
        z={1.6}
        l={LARGE + 0.6}
        p={4.4}
        h={1.2}
        faire={onToucher}
        autre={onAutre}
      />
    </group>
  );
}

/** Le passage vers la Neige, ouvert : lueur bleue, sol de neige dehors, flocons qui dansent. */
function PassageNeige({
  p,
  onToucher,
  onAutre,
  mouvementReduit,
}: {
  p: SurBord;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  mouvementReduit: boolean;
}) {
  const flocons = useRef<Group>(null);
  useFrame(({ clock }) => {
    const g = flocons.current;
    if (!g || mouvementReduit) return;
    const t = clock.elapsedTime;
    g.children.forEach((f, k) => {
      f.position.y = 0.35 + ((t * 0.25 + k * 0.37) % 1) * 1.8;
      f.position.x = Math.sin(t * 0.8 + k) * 0.25 + ((k % 5) - 2) * 0.35;
    });
  });
  return (
    <group name="passage-neige" position={[p.x, 0, p.z]} rotation={[0, angleDe(p), 0]}>
      {/* Le sol de neige qui commence dans le passage. */}
      <mesh
        geometry={GEO_BOULE}
        material={mat('#f4fbff')}
        position={[0, -0.05, 2.6]}
        scale={[1.7, 0.12, 2.8]}
      />
      {/* Lueur bleue debout dans le passage, vue depuis la ferme. */}
      <mesh
        geometry={GEO_PLAN}
        material={matLueur('#a8e2ff', 1)}
        position={[0, 1.4, 1.4]}
        scale={[4.2, 3.6, 1]}
      />
      <mesh
        geometry={GEO_PLAN}
        material={matLueur('#d8f3ff', 0.7)}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.02, 0.6]}
        scale={[3, 3, 1]}
      />
      <group ref={flocons} position={[0, 0, 0.9]}>
        {Array.from({ length: 9 }, (_, k) => (
          <mesh
            key={k}
            geometry={GEO_BOULE}
            material={mat('#ffffff')}
            position={[((k % 5) - 2) * 0.35, 0.4 + k * 0.18, (k % 3) * 0.3 - 0.3]}
            scale={0.06}
          />
        ))}
      </group>
      <Zone nom="passage-neige" z={1.2} l={2.6} p={2.6} h={2} faire={onToucher} autre={onAutre} />
    </group>
  );
}

/**
 * Un nuage endormi bouche le passage d'un monde fermé : une grosse boule et deux plus petites,
 * yeux fermés et joues roses côté ferme, une lueur de la couleur du monde derrière lui. Il
 * respire doucement ; touché, il se trémousse (et ouvre la carte du monde si `onToucher`).
 */
function Dormeur({
  palette,
  p,
  niveau,
  onToucher,
  mouvementReduit,
}: {
  palette: Palette;
  p: SurBord & { id: IdDormeur };
  niveau: number | null;
  onToucher?: (() => void) | undefined;
  mouvementReduit: boolean;
}) {
  const a = palette.ambiance;
  const corps = useRef<Group>(null);
  const secousse = useRef(-10);
  const aSecouer = useRef(false);
  const teinte = melange(a.nuage, LUEUR[p.id], 0.3);
  const m = matNuage(teinte);
  useFrame(({ clock }) => {
    const g = corps.current;
    if (!g) return;
    const t = clock.elapsedTime;
    if (aSecouer.current) {
      secousse.current = t;
      aSecouer.current = false;
    }
    const respire = mouvementReduit ? 0 : Math.sin(t * 1.1 + p.x) * 0.025;
    const s = Math.max(0, 1 - (t - secousse.current) / 0.7);
    const tremousse = s > 0 ? Math.sin((t - secousse.current) * 28) * 0.12 * s : 0;
    g.scale.set(1 - respire * 0.5, 1 + respire + Math.abs(tremousse) * 0.6, 1);
    g.rotation.z = tremousse;
  });
  const toucher = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    aSecouer.current = true;
    onToucher?.();
  };
  const R = 1.7;
  const Z = 1.3;
  const Y = R * 0.7;
  return (
    <group name={`nuage-endormi-${p.id}`} position={[p.x, 0, p.z]} rotation={[0, angleDe(p), 0]}>
      {/* La lueur du monde, derrière le nuage. */}
      <mesh
        geometry={GEO_PLAN}
        material={matLueur(LUEUR[p.id], 1)}
        position={[0, 2.4, Z + 1.4]}
        scale={[7, 6, 1]}
      />
      <group ref={corps} position={[0, 0, Z]}>
        <mesh geometry={GEO_BOULE} material={m} position={[0, Y, 0]} scale={[R, R * 0.92, R]} />
        <mesh geometry={GEO_BOULE} material={m} position={[-1.5, 0.75, 0.35]} scale={1.15} />
        <mesh geometry={GEO_BOULE} material={m} position={[1.5, 0.75, 0.35]} scale={1.15} />
        {/* Visage côté ferme (−z local) : yeux fermés, joues roses. */}
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh
              geometry={GEO_PAUPIERE}
              material={mat('#6b4a3a')}
              position={[s * 0.55, Y + 0.2, -R * 0.92]}
              rotation={[0, Math.PI, Math.PI]}
            />
            <mesh
              geometry={GEO_BOULE}
              material={mat('#ffc4cf')}
              position={[s * 0.85, Y - 0.12, -R * 0.82]}
              scale={[0.22, 0.12, 0.06]}
            />
          </group>
        ))}
        <mesh
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          position={[0, Y, 0]}
          scale={[4.4, 2.6, 2.6]}
          onClick={toucher}
        />
      </group>
      {niveau !== null && <Pancarte palette={palette} niveau={niveau} p={[2.1, 0, -0.6]} r={0} />}
    </group>
  );
}
