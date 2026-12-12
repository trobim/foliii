import { useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DoubleSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Object3D,
  PointsMaterial,
  SphereGeometry,
  type Group,
  type InstancedMesh,
  type Points,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BUISSONS, CAILLOUX, CHAMPIGNONS, HERBES_HAUTES, detailVisible } from './ambiancePlan';
import { GEO, mat, textureFibres } from './partage';
import type { Palette } from './palettes';
import { hasardFixe } from './plan';

/*
 * Ambiance de la Prairie (style Foliii : diorama de jouets en feutrine, lumière dorée) :
 * herbes hautes qui ondulent, petits cailloux, champignons à pois, papillons, grains de pollen
 * dorés qui flottent et nuages doux autour de l'île. Pensé pour les tablettes : chaque famille
 * d'objets est dessinée en un seul appel (instances), aucun post-traitement, rien ne fait
 * d'ombre portée sauf les papillons. Avec `immobile` (mouvements réduits), tout reste en place.
 */

/** Horloge partagée par les matériaux qui ondulent (un seul uniform pour toute l'herbe). */
const temps = { value: 0 };

// ---------------------------------------------------------------------------------------------
// Herbes hautes

/**
 * Touffe de mousse en feutre : un petit pompon de 5 boules rondes et douces, base au sol
 * (y = 0). Pas de brin pointu : tout est dodu, comme les peluches de la ferme.
 */
const GEO_TOUFFE = (() => {
  const boules = [
    [0, 0.1, 0, 0.12],
    [0.1, 0.07, 0.03, 0.09],
    [-0.09, 0.07, 0.04, 0.085],
    [0.02, 0.065, -0.09, 0.08],
    [0.03, 0.17, 0.01, 0.075],
  ].map(([x = 0, y = 0, z = 0, r = 0.1]) =>
    new SphereGeometry(r, 16, 12).scale(1, 0.85, 1).translate(x, y, z),
  );
  return mergeGeometries(boules) ?? new SphereGeometry(0.12, 12, 8);
})();

/** Matériau d'herbe qui ondule au vent (le haut des brins bouge, la base reste plantée). */
function matOndulant(velours: string): MeshPhysicalMaterial {
  const m = new MeshPhysicalMaterial({
    roughness: 0.95,
    metalness: 0,
    sheen: 1,
    sheenColor: velours,
    sheenRoughness: 0.5,
    bumpMap: textureFibres(),
    bumpScale: 1,
  });
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTemps = temps;
    shader.vertexShader = `uniform float uTemps;\n${shader.vertexShader}`.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      float hauteurBrin = max(position.y, 0.0);
      #ifdef USE_INSTANCING
        vec2 pied = vec2(instanceMatrix[3][0], instanceMatrix[3][2]);
      #else
        vec2 pied = vec2(0.0);
      #endif
      float vent = sin(uTemps * 1.6 + pied.x * 0.9 + pied.y * 0.7) * 0.7
        + sin(uTemps * 2.7 + pied.x * 1.9) * 0.3;
      // Le pompon se balance doucement (le haut bouge, la base reste posée).
      transformed.x += vent * hauteurBrin * 0.12;
      transformed.z += vent * hauteurBrin * 0.06;`,
    );
  };
  m.customProgramCacheKey = () => 'herbe-ondulante';
  return m;
}

let materiauHerbe: MeshPhysicalMaterial | null = null;

/** Petites touffes partout, et quelques gros buissons ronds (mêmes pompons, en plus grand). */
const TOUFFES = [
  ...HERBES_HAUTES.map((h) => ({ ...h, rayon: 0.12 })),
  ...BUISSONS.map((b) => ({ ...b, taille: b.taille * 3.2, rayon: 0.35 * b.taille })),
];

/** Aucune case prise (pas d'objet déplaçable). */
const AUCUNE: ReadonlySet<string> = new Set();

function HerbesHautes({ palette, prises }: { palette: Palette; prises: ReadonlySet<string> }) {
  const ref = useRef<InstancedMesh>(null);
  const teintes = palette.ambiance.herbeHaute;
  materiauHerbe ??= matOndulant(palette.sol.velours);

  useLayoutEffect(() => {
    const touffes = ref.current;
    if (!touffes) return;
    const o = new Object3D();
    const c = new Color();
    TOUFFES.forEach((h, k) => {
      // Une touffe sur la case d'un objet déplaçable se cache (taille 0, même nombre d'instances).
      const t = detailVisible(h, prises, h.rayon) ? h.taille : 0;
      o.position.set(h.x, 0, h.z);
      o.rotation.set(0, h.angle, 0);
      o.scale.set(t, t * 0.9, t);
      o.updateMatrix();
      touffes.setMatrixAt(k, o.matrix);
      touffes.setColorAt(k, c.set(teintes[h.teinte % teintes.length] ?? '#7fb83a'));
    });
    touffes.instanceMatrix.needsUpdate = true;
    if (touffes.instanceColor) touffes.instanceColor.needsUpdate = true;
  }, [teintes, prises]);

  return (
    <instancedMesh
      ref={ref}
      args={[GEO_TOUFFE, materiauHerbe, TOUFFES.length]}
      castShadow
      receiveShadow
      raycast={() => null}
    />
  );
}

// ---------------------------------------------------------------------------------------------
// Cailloux et champignons

/** Chapeau de champignon : demi-boule bien ronde. */
const GEO_CHAPEAU = new SphereGeometry(0.5, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
/** Pois blancs posés sur le chapeau (angle autour, hauteur sur la demi-boule). */
const POIS: ReadonlyArray<readonly [number, number]> = [
  [0.3, 0.55],
  [2.2, 0.7],
  [4.1, 0.5],
  [1.2, 1.2],
  [5.3, 1.05],
];

function CaillouxEtChampignons({
  palette,
  prises,
}: {
  palette: Palette;
  prises: ReadonlySet<string>;
}) {
  const refCailloux = useRef<InstancedMesh>(null);
  const refPieds = useRef<InstancedMesh>(null);
  const refChapeaux = useRef<InstancedMesh>(null);
  const refPois = useRef<InstancedMesh>(null);
  const a = palette.ambiance;

  useLayoutEffect(() => {
    const o = new Object3D();
    const c = new Color();
    const cailloux = refCailloux.current;
    if (cailloux) {
      CAILLOUX.forEach((p, k) => {
        const t = detailVisible(p, prises) ? 0.13 + p.taille * 0.06 : 0;
        o.position.set(p.x, t * 0.18, p.z);
        o.rotation.set(0, p.angle, 0);
        o.scale.set(t * 1.3, t * 0.55, t);
        o.updateMatrix();
        cailloux.setMatrixAt(k, o.matrix);
        cailloux.setColorAt(k, c.set(a.caillou[p.teinte % a.caillou.length] ?? '#d8d0c4'));
      });
      cailloux.instanceMatrix.needsUpdate = true;
      if (cailloux.instanceColor) cailloux.instanceColor.needsUpdate = true;
    }
    const pieds = refPieds.current;
    const chapeaux = refChapeaux.current;
    const pois = refPois.current;
    if (!pieds || !chapeaux || !pois) return;
    let n = 0;
    CHAMPIGNONS.forEach((ch, k) => {
      const t = detailVisible(ch, prises) ? ch.taille : 0;
      const hPied = 0.17 * t;
      const rChapeau = 0.15 * t;
      const penche = (hasardFixe(k, 4) - 0.5) * 0.3;
      // Pied : petit cylindre dodu.
      o.position.set(ch.x, hPied / 2, ch.z);
      o.rotation.set(penche, ch.angle, 0);
      o.scale.set(0.075 * t, hPied, 0.075 * t);
      o.updateMatrix();
      pieds.setMatrixAt(k, o.matrix);
      // Chapeau : demi-boule aplatie posée sur le pied.
      o.position.set(ch.x, hPied * 0.92, ch.z);
      o.scale.set(rChapeau * 2, rChapeau * 1.25, rChapeau * 2);
      o.updateMatrix();
      chapeaux.setMatrixAt(k, o.matrix);
      chapeaux.setColorAt(
        k,
        c.set(a.champignon.chapeau[ch.teinte % a.champignon.chapeau.length] ?? '#e8564a'),
      );
      // Pois blancs sur le dessus du chapeau.
      for (const [ang, haut] of POIS) {
        const r = rChapeau * Math.sin(haut) * 0.98;
        const y = hPied * 0.92 + rChapeau * 0.62 * Math.cos(haut);
        o.position.set(ch.x + Math.cos(ang + ch.angle) * r, y, ch.z + Math.sin(ang + ch.angle) * r);
        o.scale.setScalar(0.045 * t);
        o.updateMatrix();
        pois.setMatrixAt(n++, o.matrix);
      }
    });
    pieds.instanceMatrix.needsUpdate = true;
    chapeaux.instanceMatrix.needsUpdate = true;
    if (chapeaux.instanceColor) chapeaux.instanceColor.needsUpdate = true;
    pois.instanceMatrix.needsUpdate = true;
  }, [a, prises]);

  const matCailloux = useMemo(() => new MeshStandardMaterial({ roughness: 0.9 }), []);
  const matChapeaux = useMemo(() => new MeshStandardMaterial({ roughness: 0.75 }), []);

  return (
    <group raycast={() => null}>
      <instancedMesh
        ref={refCailloux}
        args={[GEO.galet, matCailloux, CAILLOUX.length]}
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        ref={refPieds}
        args={[GEO.cylindre, mat(a.champignon.pied), CHAMPIGNONS.length]}
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        ref={refChapeaux}
        args={[GEO_CHAPEAU, matChapeaux, CHAMPIGNONS.length]}
        receiveShadow
        raycast={() => null}
      />
      <instancedMesh
        ref={refPois}
        args={[GEO.bille, mat(a.champignon.points), CHAMPIGNONS.length * POIS.length]}
        raycast={() => null}
      />
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Papillons

/** Aile : un pétale arrondi, accroché au corps par son bord (pivot en x = 0). */
const GEO_AILE = new CircleGeometry(0.5, 28).rotateX(-Math.PI / 2).translate(0.5, 0, 0);

/** Vol de chaque papillon : centre, rayons de la boucle, hauteur, vitesse, décalage. */
const VOLS = [
  { cx: 0.6, cz: 0.8, rx: 2.2, rz: 1.6, y: 1.1, v: 0.35, d: 0 },
  { cx: -2.4, cz: 1.6, rx: 1.0, rz: 1.8, y: 0.9, v: 0.42, d: 2.1 },
  { cx: 2.2, cz: -1.8, rx: 1.4, rz: 1.1, y: 1.4, v: 0.3, d: 4.3 },
] as const;

/** Grande aile avant, petite aile arrière (d'un côté du corps). */
function Ailes({ materiau }: { materiau: MeshStandardMaterial }) {
  return (
    <>
      <mesh
        geometry={GEO_AILE}
        material={materiau}
        scale={[0.26, 1, 0.22]}
        position={[0, 0, 0.03]}
        castShadow
      />
      <mesh
        geometry={GEO_AILE}
        material={materiau}
        scale={[0.18, 1, 0.15]}
        position={[0, 0.002, -0.09]}
      />
    </>
  );
}

function Papillon({
  couleur,
  corps,
  vol,
  immobile,
}: {
  couleur: string;
  corps: string;
  vol: (typeof VOLS)[number];
  immobile: boolean;
}) {
  const ref = useRef<Group>(null);
  const gauche = useRef<Group>(null);
  const droite = useRef<Group>(null);
  const matAile = useMemo(
    () => new MeshStandardMaterial({ color: couleur, roughness: 0.85, side: DoubleSide }),
    [couleur],
  );

  useFrame(({ clock }) => {
    const g = ref.current;
    if (!g) return;
    const t = (immobile ? 0 : clock.elapsedTime) * vol.v + vol.d;
    // Boucle en huit, un peu de montée et descente, et de petites pauses « papillonnantes ».
    const x = vol.cx + Math.sin(t) * vol.rx;
    const z = vol.cz + Math.sin(t * 2) * vol.rz * 0.5;
    const y = vol.y + Math.sin(t * 3.1) * 0.18;
    const vx = Math.cos(t) * vol.rx;
    const vz = Math.cos(t * 2) * vol.rz;
    g.position.set(x, y, z);
    g.rotation.y = Math.atan2(vx, vz);
    const battement = immobile ? 0.5 : Math.sin(clock.elapsedTime * 16 + vol.d) * 0.85 + 0.15;
    if (gauche.current) gauche.current.rotation.z = battement;
    if (droite.current) droite.current.rotation.z = Math.PI - battement;
  });

  return (
    <group ref={ref} raycast={() => null}>
      <mesh
        geometry={GEO.capsule}
        material={mat(corps)}
        scale={[0.05, 0.1, 0.05]}
        rotation={[Math.PI / 2, 0, 0]}
        castShadow
      />
      <group ref={gauche}>
        <Ailes materiau={matAile} />
      </group>
      <group ref={droite}>
        <Ailes materiau={matAile} />
      </group>
    </group>
  );
}

// ---------------------------------------------------------------------------------------------
// Pollen doré

const NB_POLLEN = 36;
const HAUT_POLLEN = 3.2;

let texturePoint: CanvasTexture | null = null;
/** Petit point lumineux flou (16 × 16) pour les grains de pollen. */
function textureDuPoint(): CanvasTexture {
  if (texturePoint) return texturePoint;
  const n = 32;
  const toile = document.createElement('canvas');
  toile.width = n;
  toile.height = n;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, n, n);
  }
  texturePoint = new CanvasTexture(toile);
  return texturePoint;
}

function Pollen({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const ref = useRef<Points>(null);
  const depart = useMemo(
    () =>
      Array.from({ length: NB_POLLEN }, (_, k) => ({
        x: (hasardFixe(k, 1) - 0.5) * 8.4,
        z: (hasardFixe(k, 2) - 0.5) * 8.4,
        y: hasardFixe(k, 3) * HAUT_POLLEN,
        v: 0.08 + hasardFixe(k, 4) * 0.1,
        p: hasardFixe(k, 5) * Math.PI * 2,
      })),
    [],
  );
  const geometrie = useMemo(() => {
    const g = new BufferGeometry();
    const pos = new Float32Array(NB_POLLEN * 3);
    depart.forEach((d, k) => pos.set([d.x, 0.3 + d.y, d.z], k * 3));
    g.setAttribute('position', new BufferAttribute(pos, 3));
    return g;
  }, [depart]);
  const materiau = useMemo(
    () =>
      new PointsMaterial({
        color: palette.ambiance.pollen,
        size: 0.13,
        map: textureDuPoint(),
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    [palette.ambiance.pollen],
  );

  useFrame(({ clock }) => {
    if (immobile || !ref.current) return;
    const t = clock.elapsedTime;
    const attr = geometrie.getAttribute('position') as BufferAttribute;
    depart.forEach((d, k) => {
      // Montée lente, bouclée ; léger va-et-vient comme une poussière dans un rayon de soleil.
      const y = (d.y + t * d.v) % HAUT_POLLEN;
      attr.setXYZ(
        k,
        d.x + Math.sin(t * 0.5 + d.p) * 0.25,
        0.3 + y,
        d.z + Math.cos(t * 0.4 + d.p) * 0.25,
      );
    });
    attr.needsUpdate = true;
  });

  return <points ref={ref} geometry={geometrie} material={materiau} raycast={() => null} />;
}

// ---------------------------------------------------------------------------------------------
// Nuages autour de l'île

/** Chaque nuage : angle autour de l'île, distance, hauteur, taille. */
const NUAGES = [
  { a: 3.3, d: 12, y: -2.2, t: 0.85 },
  { a: 4.2, d: 13, y: -3.2, t: 0.7 },
  { a: 2.55, d: 11.5, y: -3.0, t: 0.75 },
  { a: 5.45, d: 11, y: -2.6, t: 0.7 },
  { a: 0.95, d: 9, y: -4.6, t: 0.9 },
  { a: 0.1, d: 10, y: -4.0, t: 0.65 },
  { a: 1.8, d: 10, y: -4.2, t: 0.7 },
  // Deux nuages hauts, loin derrière la cabane : habillent le ciel en mode portrait.
  { a: 3.86, d: 18, y: -6.9, t: 1.15 },
  { a: 4.04, d: 24, y: -11.2, t: 1.0 },
] as const;
/** Boules d'un nuage (x, y, z, rayon) : dodu au milieu, plat dessous. */
const BOULES: ReadonlyArray<readonly [number, number, number, number]> = [
  [0, 0, 0, 0.9],
  [0.95, -0.15, 0.1, 0.7],
  [-0.95, -0.2, -0.05, 0.65],
  [0.45, 0.35, -0.2, 0.62],
  [-0.4, 0.3, 0.25, 0.55],
];

function Nuages({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const materiau = useMemo(
    () =>
      new MeshStandardMaterial({
        color: palette.ambiance.nuage,
        emissive: palette.ambiance.nuageOmbre,
        emissiveIntensity: 0.9,
        roughness: 1,
      }),
    [palette.ambiance.nuage, palette.ambiance.nuageOmbre],
  );
  const o = useMemo(() => new Object3D(), []);

  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const t = immobile ? 0 : clock.elapsedTime;
    let n = 0;
    NUAGES.forEach((nu, k) => {
      // Dérive très lente autour de l'île et léger flottement.
      const a = nu.a + t * 0.012;
      const cx = Math.cos(a) * nu.d;
      const cz = Math.sin(a) * nu.d;
      const cy = nu.y + Math.sin(t * 0.3 + k) * 0.12;
      for (const [x, y, z, r] of BOULES) {
        // Le nuage reste tourné vers le centre (sa longueur suit le tour de l'île).
        const lx = x * nu.t;
        o.position.set(
          cx - Math.sin(a) * lx + Math.cos(a) * z * nu.t,
          cy + y * nu.t * 0.8,
          cz + Math.cos(a) * lx + Math.sin(a) * z * nu.t,
        );
        o.scale.set(r * 2 * nu.t, r * 1.5 * nu.t, r * 2 * nu.t);
        o.updateMatrix();
        m.setMatrixAt(n++, o.matrix);
      }
    });
    m.instanceMatrix.needsUpdate = true;
  });

  return (
    <instancedMesh
      ref={ref}
      args={[GEO.boule, materiau, NUAGES.length * BOULES.length]}
      frustumCulled={false}
      raycast={() => null}
    />
  );
}

// ---------------------------------------------------------------------------------------------

/**
 * Toute l'ambiance de la Prairie. À poser à côté du décor, dans la même scène.
 * `immobile` : mouvements réduits (rien ne bouge, l'herbe ne danse plus).
 */
export function Ambiance({
  palette,
  immobile = false,
  prises = AUCUNE,
}: {
  palette: Palette;
  immobile?: boolean;
  /**
   * Cases prises par les objets déplaçables (clés « i,j », `casesOccupees`) : les touffes,
   * buissons, cailloux et champignons de ces cases se cachent. Garder la même référence tant
   * qu'elles ne changent pas (les instances sont recalculées à chaque changement).
   */
  prises?: ReadonlySet<string> | undefined;
}): JSX.Element {
  useFrame((_, dt) => {
    if (!immobile) temps.value += Math.min(dt, 0.1);
  });
  const a = palette.ambiance;
  return (
    <group>
      <HerbesHautes palette={palette} prises={prises} />
      <CaillouxEtChampignons palette={palette} prises={prises} />
      {VOLS.map((vol, k) => (
        <Papillon
          key={k}
          vol={vol}
          couleur={a.papillons[k % a.papillons.length] ?? '#ffb3d1'}
          corps={a.corpsPapillon}
          immobile={immobile}
        />
      ))}
      <Pollen palette={palette} immobile={immobile} />
      <Nuages palette={palette} immobile={immobile} />
    </group>
  );
}
