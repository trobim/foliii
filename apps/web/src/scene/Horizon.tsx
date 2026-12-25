/**
 * Le pré sans fin (choix de Fabio, 25 décembre 2026, rendu BRUME-A4) : plus d'île qui flotte ni de
 * nuages autour. Le sol en cases continue dans toutes les directions jusqu'à l'horizon ; le bas de
 * l'écran est toujours plein de cases, et le loin (le haut de l'écran, de quelque côté qu'on
 * tourne) s'efface très lentement dans une brume pastel, jusqu'à rien. Le long des quatre côtés
 * de la ferme, les portails en pierre (l'arche des villageois, horizonPlan.ts) : tout passe par
 * eux. Un portail ouvert tourbillonne dans la couleur de son monde et laisse filer des étincelles ;
 * un portail pas encore atteint est éteint (arche vide), avec la pancarte du niveau s'il est connu.
 */
import { t } from '@foliii/langues';
import { useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
  Vector3,
  Vector4,
} from 'three';
import { ArcheCourse } from './ArcheCourse';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { GEO, MAT_INVISIBLE, melange } from './partage';
import { Pancarte, textureBrume } from './PorteGlace';
import type { Palette } from './palettes';
import type { Ile } from './plan';
import { GLSL_FONDU, MELANGE_DANS_LA_BRUME, UNIFORMES_FONDU } from './fondu';
import { portailSur, portailsDe, type IdPortail, type PortailMonde as Pose } from './horizonPlan';
import { GEO_HALO, OUVERTURE, PorteSecours, textureTourbillon } from './Porte';
import { Modele } from './Modele';
import { PORTE } from './portePlan';
import { MONDES_AVENTURE_IDS, ORIGINES, type MondeAventureId } from '@foliii/content';
import { Foret } from './Foret';
import { PanneauNom } from './PanneauNom';

/** Nom et dessin du lieu où mène chaque portail (panneau à côté). */
const LIEU: Readonly<Record<IdPortail | 'village', { nom: string; emoji: string }>> = {
  village: { nom: t('Village'), emoji: '🏠' },
  course: { nom: t('La course'), emoji: '🏁' },
  ferme: { nom: t('Ferme'), emoji: '🏡' },
  neige: ORIGINES.neige,
  volcan: ORIGINES.volcan,
  espace: ORIGINES.espace,
  jungle: ORIGINES.jungle,
};
/** Place du panneau, dans le repère du portail (son avant regarde la ferme). */
const PLACE_PANNEAU = [-1.7, 0, 0.9] as const;

/** Le pré : un très grand carré, assez grand pour que son bord soit toujours dans la brume. */
const GEO_PRE = new PlaneGeometry(1, 1);
const COTE_PRE = 2400;
const GEO_ETINCELLE = new SphereGeometry(1, 8, 6);

/** Couleur du tourbillon de chaque portail ouvert. */
const LUEUR: Readonly<Record<IdPortail, string>> = {
  ferme: '#ff9fbb',
  course: '#ffd27a',
  neige: '#9fdcff',
  volcan: '#ffa56b',
  espace: '#b99bff',
  jungle: '#97dc7c',
};

const brillances = new Map<string, MeshBasicMaterial>();
/** Lumière qui s'ajoute (passages, flaques de lumière, étincelles) : jamais d'ombre ni de gris. */
function matBrille(couleur: string, opacite: number): MeshBasicMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = brillances.get(cle);
  if (!m) {
    m = new MeshBasicMaterial({
      map: textureBrume(couleur),
      transparent: true,
      opacity: opacite,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
      toneMapped: false,
    });
    brillances.set(cle, m);
  }
  return m;
}

function appuyer(ev: ThreeEvent<MouseEvent>, faire?: () => void, autre?: () => void) {
  ev.stopPropagation();
  if (ev.delta > SEUIL_GLISSE) return;
  if (faire) faire();
  else autre?.();
}

/**
 * Matériau du pré sans fin : le même feutre mat que les tuiles (Lambert), un damier calé sur les
 * cases du monde (mêmes deux teintes d'herbe que la ferme, tuiles.ts `teinteDamier`), puis, selon
 * la profondeur vue de la caméra, la couleur glisse vers la brume et le sol devient transparent :
 * le fond peint (Ciel.tsx) prend le relais. `uRef` : profondeur du point du sol au centre de
 * l'écran ; tout ce qui est plus près que lui (le bas de l'écran) reste plein.
 */
interface UniformesPre {
  uA: { value: Color };
  uB: { value: Color };
  uBrume: { value: Color };
  uRef: { value: number };
  uIle: { value: Vector4 };
  /** Joints lumineux entre les cases (Volcan), et leur force (0 : aucun). */
  uJoint: { value: Color };
  uJointForce: { value: number };
}
let matPre: MeshLambertMaterial | null = null;
let uniformesPre: UniformesPre | null = null;
function materiauPre(): { m: MeshLambertMaterial; u: UniformesPre } {
  if (!matPre || !uniformesPre) {
    const u: UniformesPre = {
      uA: { value: new Color() },
      uB: { value: new Color() },
      uBrume: UNIFORMES_FONDU.uBrume,
      uRef: UNIFORMES_FONDU.uRef,
      uIle: { value: new Vector4() },
      uJoint: { value: new Color() },
      uJointForce: { value: 0 },
    };
    const m = new MeshLambertMaterial({ ...MELANGE_DANS_LA_BRUME, depthWrite: true });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nvarying vec3 vMonde;\nvarying float vProf;',
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
          vMonde = (modelMatrix * vec4(transformed, 1.0)).xyz;
          vProf = -mvPosition.z;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vMonde;
          varying float vProf;
          uniform vec3 uA;
          uniform vec3 uB;
          uniform vec3 uBrume;
          uniform float uRef;
          uniform vec4 uIle;
          uniform vec3 uJoint;
          uniform float uJointForce;`,
        )
        .replace(
          'vec4 diffuseColor = vec4( diffuse, opacity );',
          `// Sur l'île, ce sont ses propres tuiles (chemins, terrains) : le pré s'arrête au bord.
          if (vMonde.x > uIle.x && vMonde.x < uIle.y && vMonde.z > uIle.z && vMonde.z < uIle.w) discard;
          float pair = mod(floor(vMonde.x) + floor(vMonde.z), 2.0);
          vec4 diffuseColor = vec4(mix(uA, uB, pair), opacity);`,
        )
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          if (uJointForce > 0.0) {
            // Un trait fin et une lueur plus large, plus ou moins vive le long du trait ; au loin,
            // quand une case fait moins de quelques pixels, tout s'efface (pas de fourmillement).
            vec2 bordCase = 0.5 - abs(fract(vMonde.xz) - 0.5);
            float ecart = min(bordCase.x, bordCase.y);
            float flou = max(fwidth(vMonde.x), fwidth(vMonde.z));
            float vif = 0.55 + 0.45 * sin(vMonde.x * 1.7 + sin(vMonde.z * 1.3) * 2.0);
            float trait = 1.0 - smoothstep(0.004, 0.012 + flou * 0.7, ecart);
            float lueur = exp(-ecart * 18.0) * 0.3;
            float force = uJointForce * (0.3 + 0.7 * vif) * (1.0 - smoothstep(0.08, 0.3, flou));
            gl_FragColor.rgb = mix(gl_FragColor.rgb, uJoint, clamp((trait * 0.6 + lueur) * force, 0.0, 1.0));
          }
          ${GLSL_FONDU}`,
        );
    };
    m.customProgramCacheKey = () => 'pre-sans-fin-2';
    matPre = m;
    uniformesPre = u;
  }
  return { m: matPre, u: uniformesPre };
}

const centre = new Vector3();
const visee = new Vector3();

/** Le pré sans fin, tout autour de la ferme, au ras du dessus de ses tuiles (sans marche ni joint). */
export function PreSansFin({
  ile,
  teintes,
  brume,
  trou = true,
  joint,
}: {
  ile: Ile;
  /** Les deux teintes du damier (herbe, neige…). */
  teintes: readonly [string, string];
  brume: string;
  /** Laisse la place des tuiles de l'île (faux : le pré couvre tout, comme dans l'aventure). */
  trou?: boolean | undefined;
  /** Couleur des joints lumineux entre les cases (monde Volcan). */
  joint?: string | undefined;
}): JSX.Element {
  const { m } = materiauPre();
  useFrame(({ camera }) => {
    // Matière partagée entre la ferme et l'aventure (deux canvas) : chacun remet ses réglages.
    const { u } = materiauPre();
    u.uA.value.set(teintes[0]);
    u.uB.value.set(teintes[1]);
    u.uBrume.value.set(brume);
    if (joint) u.uJoint.value.set(joint);
    u.uJointForce.value = joint ? 1 : 0;
    if (trou) u.uIle.value.set(ile.xMin + 0.03, ile.xMax - 0.03, ile.zMin + 0.03, ile.zMax - 0.03);
    else u.uIle.value.set(0, 0, 0, 0);
    // Profondeur du point du sol visé au centre de l'écran (ou de la ferme si on vise le ciel).
    camera.getWorldDirection(visee);
    const p = camera.position;
    if (visee.y < -0.02) {
      const t = -p.y / visee.y;
      centre.set(p.x + visee.x * t, 0, p.z + visee.z * t);
    } else centre.set(ile.centreX, 0, ile.centreZ);
    materiauPre().u.uRef.value = centre.sub(p).dot(visee);
  });
  return (
    <mesh
      name="pre-sans-fin"
      geometry={GEO_PRE}
      material={m}
      rotation={[-Math.PI / 2, 0, 0]}
      position={[ile.centreX, 0.0005, ile.centreZ]}
      scale={[COTE_PRE, COTE_PRE, 1]}
      renderOrder={-1}
      receiveShadow
    />
  );
}

interface EtatPortail {
  ouvert: boolean;
  niveau: number | null;
  onToucher?: (() => void) | undefined;
}
const ETEINT: EtatPortail = { ouvert: false, niveau: null };

/** Chaque monde d'après la Neige : ouvert, ou éteint avec la pancarte du niveau qui l'ouvre. */
export type PortailsMondes = Readonly<Record<MondeAventureId, { ouvert: boolean; niveau: number }>>;

export interface HorizonProps {
  palette: Palette;
  ile: Ile;
  /** Le monde Neige est ouvert (niveau atteint) : son portail tourbillonne. */
  neigeOuverte: boolean;
  /** Niveau qui ouvre la Neige (pancarte du portail éteint), `null` : pas de pancarte. */
  niveauNeige: number | null;
  onToucherNeige?: (() => void) | undefined;
  /** Les portails des mondes d'après la Neige ; absent : éteint, sans pancarte. */
  mondes?: PortailsMondes | null | undefined;
  onToucherMonde?: ((monde: MondeAventureId) => void) | undefined;
  onToucherCourse?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  /** La course est là (sinon son portail reste éteint). */
  course?: boolean | undefined;
  mouvementReduit?: boolean | undefined;
}

export function Horizon({
  palette,
  ile,
  neigeOuverte,
  niveauNeige,
  onToucherNeige,
  mondes = null,
  onToucherMonde,
  onToucherCourse,
  onAutre,
  course = true,
  mouvementReduit = false,
}: HorizonProps): JSX.Element {
  const portails = useMemo(() => portailsDe(ile), [ile]);
  const village = portailSur(ile, 'gauche');
  const etats: Partial<Record<IdPortail, EtatPortail>> = {
    course: { ouvert: course, niveau: null, onToucher: onToucherCourse },
    neige: { ouvert: neigeOuverte, niveau: niveauNeige, onToucher: onToucherNeige },
  };
  if (mondes) {
    for (const id of MONDES_AVENTURE_IDS) {
      etats[id] = { ...mondes[id], onToucher: onToucherMonde && (() => onToucherMonde(id)) };
    }
  }
  return (
    <group name="pre-et-portails">
      <PreSansFin ile={ile} teintes={palette.sol.tuiles.herbe} brume={palette.ambiance.brume} />
      <Foret palette={palette} ile={ile} />
      {/* Le portail des villageois est posé par Marche.tsx ; son panneau, ici. */}
      <group position={[village.x, 0, village.z]} rotation={[0, village.angle, 0]}>
        <PanneauNom palette={palette} {...LIEU.village} p={PLACE_PANNEAU} />
      </group>
      {portails.map((p) => {
        const { ouvert, niveau, onToucher } = etats[p.id] ?? ETEINT;
        return (
          <PortailMonde
            key={p.id}
            palette={palette}
            p={p}
            ouvert={ouvert}
            niveau={ouvert ? null : niveau}
            onToucher={onToucher}
            onAutre={onAutre}
            mouvementReduit={mouvementReduit}
          />
        );
      })}
    </group>
  );
}

/**
 * Un portail en pierre au bord du pré (le modèle de la porte des villageois). Ouvert : son
 * tourbillon tourne dans la couleur de son monde, des étincelles s'en échappent ; la course a en
 * plus sa banderole à damier devant. Éteint : tourbillon gris et immobile.
 */
export function PortailMonde({
  palette,
  p,
  ouvert,
  niveau,
  onToucher,
  onAutre,
  mouvementReduit,
}: {
  palette: Palette;
  p: Pose;
  ouvert: boolean;
  niveau: number | null;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  mouvementReduit: boolean;
}): JSX.Element {
  const halo = useRef<Mesh>(null);
  const etincelles = useRef<InstancedMesh>(null);
  const N = 12;
  const o = useMemo(() => new Object3D(), []);
  const l = PORTE.largeur;
  const h = PORTE.hauteur;
  useFrame(({ clock }) => {
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    if (halo.current && ouvert) halo.current.rotation.z = -t * 1.2;
    const m = etincelles.current;
    if (!m) return;
    for (let k = 0; k < N; k++) {
      const v = (t * 0.18 + k / N) % 1;
      o.position.set(
        Math.sin(t + k * 2.1) * 0.5 * (0.4 + v),
        OUVERTURE.y * h + (v - 0.3) * 1.4,
        0.2 + v * 1.6,
      );
      o.scale.setScalar(ouvert ? 0.03 + 0.035 * Math.max(0, Math.sin(t * 4 + k)) * (1 - v) : 0);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  const couleur = LUEUR[p.id];
  return (
    <group name={`portail-${p.id}`} position={[p.x, 0, p.z]} rotation={[0, p.angle, 0]}>
      <Modele nom="porte" taille={l} axe="x" secours={<PorteSecours palette={palette} />} />
      {/* Ouvert : le tourbillon tourne dans la couleur du monde. Éteint : l'arche est vide. */}
      {ouvert && (
        <group
          position={[OUVERTURE.x * l, OUVERTURE.y * h, 0.06]}
          scale={[1, OUVERTURE.allonge, 1]}
        >
          <mesh geometry={GEO_HALO} material={matBrille(couleur, 1)} scale={1.25} renderOrder={3} />
          <mesh ref={halo} geometry={GEO_HALO} renderOrder={4}>
            <meshBasicMaterial
              map={textureTourbillon()}
              color={melange(couleur, '#ffffff', 0.5)}
              transparent
              depthWrite={false}
              blending={AdditiveBlending}
              toneMapped={false}
              opacity={0.9}
            />
          </mesh>
        </group>
      )}
      {ouvert && (
        <>
          <mesh
            geometry={GEO_PRE}
            material={matBrille(couleur, 0.55)}
            rotation={[-Math.PI / 2, 0, 0]}
            position={[0, 0.03, 1.3]}
            scale={[3, 3, 1]}
          />
          <instancedMesh
            ref={etincelles}
            args={[GEO_ETINCELLE, matBrille('#ffffff', 1), N]}
            frustumCulled={false}
          />
        </>
      )}
      {p.id === 'course' && (
        <group position={[0, 0, 1.5]}>
          <ArcheCourse
            palette={palette}
            ecart={l + 0.2}
            haut={1.2}
            onToucher={onToucher}
            onAutre={onAutre}
            ombres={false}
          />
        </group>
      )}
      <PanneauNom palette={palette} {...LIEU[p.id]} ferme={!ouvert} p={PLACE_PANNEAU} />
      {niveau !== null && <Pancarte palette={palette} niveau={niveau} p={[1.3, 0, 0.7]} r={0} />}
      <mesh
        name={`appui-portail-${p.id}`}
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        position={[0, h / 2, 0.4]}
        scale={[l + 0.4, h, 1.6]}
        onClick={(ev: ThreeEvent<MouseEvent>) => appuyer(ev, onToucher, onAutre)}
      />
    </group>
  );
}
