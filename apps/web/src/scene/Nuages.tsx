/**
 * La clairière dans les nuages (choix de Fabio, 19-20 décembre 2026) : une bande d'herbe autour de
 * la ferme, puis un massif de gros nuages en feutre (un seul maillage instancié) qui monte en
 * cuvette au fond et cache l'horizon. Contre les nuages, les portails en pierre (l'arche des
 * villageois) : un par monde et un pour la course (nuagesPlan.ts). Tout passe par eux. Un portail
 * ouvert tourbillonne dans la couleur de son monde et laisse filer des étincelles ; un portail pas
 * encore atteint est éteint (gris, immobile), avec la pancarte du niveau s'il est connu.
 */
import { useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  AdditiveBlending,
  Color,
  DoubleSide,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhysicalMaterial,
  Object3D,
  PlaneGeometry,
  SphereGeometry,
} from 'three';
import { ArcheCourse } from './ArcheCourse';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { GEO, MAT_INVISIBLE, melange, textureFibres } from './partage';
import { Pancarte, textureBrume } from './PorteGlace';
import type { Palette } from './palettes';
import type { Ile } from './plan';
import { nuagesDe, type IdPortail, type PortailNuages } from './nuagesPlan';
import { GEO_HALO, OUVERTURE, PorteSecours, textureTourbillon } from './Porte';
import { Modele } from './Modele';
import { PORTE } from './portePlan';

const GEO_BOULE = new SphereGeometry(1, 18, 12);
const GEO_PLAN = new PlaneGeometry(1, 1);

/** Couleur du tourbillon de chaque portail ouvert. */
const LUEUR: Readonly<Record<IdPortail, string>> = {
  course: '#ffd27a',
  neige: '#9fdcff',
  volcan: '#ffa56b',
  espace: '#b99bff',
  jungle: '#97dc7c',
};

let matPre: MeshLambertMaterial | null = null;
const GEO_ETINCELLE = new SphereGeometry(1, 8, 6);

const nuages = new Map<string, MeshPhysicalMaterial>();
/**
 * Feutre de nuage : très mat, velours clair sur les bords, et une lumière propre (émissive) pour
 * rester blanc crème même à l'ombre : un nuage gris ferait sale (rendu NUAGES-J).
 */
export function matNuage(couleur: string): MeshPhysicalMaterial {
  let m = nuages.get(couleur);
  if (!m) {
    m = new MeshPhysicalMaterial({
      color: couleur,
      emissive: couleur,
      emissiveIntensity: 0.5,
      roughness: 0.92,
      metalness: 0,
      sheen: 0.5,
      sheenColor: '#ffffff',
      sheenRoughness: 0.8,
      bumpMap: textureFibres(),
      bumpScale: 0.35,
    });
    // Dégradé du feutre : dessous rosé pêche, dessus crème (rendu NUAGES-J). La hauteur du point
    // dans le monde (instances comprises) choisit la teinte.
    const bas = new Color(BAS_NUAGE);
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uBas = { value: bas };
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying float vHaut;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          vec4 mondeH = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            mondeH = instanceMatrix * mondeH;
          #endif
          vHaut = (modelMatrix * mondeH).y;`,
        );
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHaut;\nuniform vec3 uBas;')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          float kHaut = smoothstep(0.2, 3.5, vHaut);
          diffuseColor.rgb *= mix(uBas, vec3(1.0), kHaut);
          totalEmissiveRadiance *= mix(uBas, vec3(1.0), kHaut);`,
        );
    };
    m.customProgramCacheKey = () => 'nuage-degrade';
    nuages.set(couleur, m);
  }
  return m;
}

/** Dessous des nuages : rose pêche (multiplié à la couleur du feutre). */
const BAS_NUAGE = '#ffc9cf';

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

export interface NuagesProps {
  palette: Palette;
  ile: Ile;
  /** Le monde Neige est ouvert (niveau atteint) : son portail tourbillonne. */
  neigeOuverte: boolean;
  /** Niveau qui ouvre la Neige (pancarte du portail éteint), `null` : pas de pancarte. */
  niveauNeige: number | null;
  onToucherNeige?: (() => void) | undefined;
  onToucherCourse?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  /** La course est là (sinon son portail reste éteint). */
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
  const feutre = matNuage(palette.ambiance.nuage);
  const ref = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    const o = new Object3D();
    plan.bouffees.forEach((b, n) => {
      o.position.set(b.x, b.y, b.z);
      o.scale.set(b.r, b.r * b.h, b.r);
      o.updateMatrix();
      m.setMatrixAt(n, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    m.computeBoundingSphere();
  }, [plan]);

  matPre ??= new MeshLambertMaterial();
  matPre.color.set(palette.sol.tuiles.herbe[0]);

  return (
    <group name="clairiere-nuages">
      {/* L'herbe continue jusque sous les nuages : plus de bord d'île. */}
      <mesh
        geometry={GEO_PLAN}
        material={matPre}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[ile.centreX, -0.035, ile.centreZ]}
        scale={[300, 300, 1]}
        receiveShadow
      />
      <instancedMesh
        key={plan.bouffees.length}
        ref={ref}
        args={[GEO_BOULE, feutre, plan.bouffees.length]}
        name="massif-de-nuages"
      />
      {plan.portails.map((p) => {
        const ouvert = p.id === 'course' ? course : p.id === 'neige' ? neigeOuverte : false;
        const toucher =
          p.id === 'course' ? onToucherCourse : p.id === 'neige' ? onToucherNeige : undefined;
        return (
          <PortailMonde
            key={p.id}
            palette={palette}
            p={p}
            ouvert={ouvert}
            niveau={p.id === 'neige' && !neigeOuverte ? niveauNeige : null}
            onToucher={toucher}
            onAutre={onAutre}
            mouvementReduit={mouvementReduit}
          />
        );
      })}
    </group>
  );
}

/**
 * Un portail en pierre contre les nuages (le modèle de la porte des villageois). Ouvert : son
 * tourbillon tourne dans la couleur de son monde, des étincelles s'en échappent ; la course a en
 * plus sa banderole à damier devant. Éteint : tourbillon gris et immobile.
 */
function PortailMonde({
  palette,
  p,
  ouvert,
  niveau,
  onToucher,
  onAutre,
  mouvementReduit,
}: {
  palette: Palette;
  p: PortailNuages;
  ouvert: boolean;
  niveau: number | null;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  mouvementReduit: boolean;
}) {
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
            geometry={GEO_PLAN}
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
