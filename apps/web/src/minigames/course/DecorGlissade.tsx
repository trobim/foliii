/**
 * Le décor de la glissade de Poupi (rendu AVENTURE-4) : trois couloirs de glace entre des
 * bourrelets de neige, une grotte bleutée en arches, puis les sapins ; tas de neige à sauter,
 * glaçons ronds à éviter, tremplins et touffes de foin qui donnent de l'élan.
 */
import { useMemo, type JSX } from 'react';
import { CapsuleGeometry, CylinderGeometry, SphereGeometry, TorusGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SapinNeige } from '../../scene/DecorNeige';
import { Fige } from '../../scene/Fige';
import { GEO, OmbreDouce, boite, mat, matBrillant, matPelage, melange } from '../../scene/partage';
import type { Palette } from '../../scene/palettes';

type P3 = [number, number, number];
/** Comme dans Course.tsx : trois couloirs de 1,7 case. */
const LARGEUR_COULOIR = 1.7;
/** La piste : une glace claire, un peu plus bleue que la neige. */
const GLACE = '#96d0f5';
const LARGEUR = 3 * LARGEUR_COULOIR;

/** Arche de la grotte (demi-anneau dodu, au-dessus de la piste). */
const GEO_ARCHE = new TorusGeometry(4.6, 0.85, 12, 36, Math.PI);
/** Un glaçon : large en haut, le bout rond (jamais pointu). */
const glacon = (x: number, z: number, long: number, r: number) =>
  mergeGeometries([
    new CylinderGeometry(r, r * 0.38, long, 16).translate(x, 1.55 - long / 2, z),
    new SphereGeometry(r * 0.38, 16, 10).translate(x, 1.55 - long, z),
  ]);
const GEO_GLACONS = mergeGeometries([
  glacon(0, 0, 1.35, 0.3),
  glacon(-0.46, 0.05, 1.0, 0.24),
  glacon(0.46, -0.05, 1.15, 0.24),
]);
const GEO_LINTEAU = boite(1.5, 0.32, 0.5, 0.15, 4);
const GEO_TREMPLIN = boite(1.35, 0.14, 1.5, 0.07, 4);
const GEO_BRIN = new CapsuleGeometry(0.045, 0.42, 4, 8);

/** Tas de neige à sauter (à la place de la botte de foin ; son origine est au sol). */
export function TasDeNeige({ palette }: { palette: Palette }): JSX.Element {
  const n = palette.neige;
  const m = matPelage(n.neige, '#ffffff');
  return (
    <group position={[0, 0.3, 0]}>
      <mesh geometry={GEO.boule} material={m} position={[0, -0.08, 0]} scale={[1.35, 0.95, 0.9]} />
      <mesh
        geometry={GEO.boule}
        material={matPelage(n.neigeOmbre, n.neige)}
        position={[-0.42, -0.16, 0.12]}
        scale={[0.7, 0.55, 0.65]}
      />
      <mesh
        geometry={GEO.boule}
        material={m}
        position={[0.42, -0.16, -0.08]}
        scale={[0.65, 0.5, 0.6]}
      />
    </group>
  );
}

/** Des glaçons qui pendent au ras de la piste : on passe à côté. */
export function Glacon({ palette, p }: { palette: Palette; p: P3 }): JSX.Element {
  const n = palette.neige;
  const glace = matBrillant(melange(n.glace, '#6fb4ea', 0.5));
  return (
    <group position={p}>
      <mesh geometry={GEO_GLACONS} material={glace} />
      <mesh
        geometry={GEO_LINTEAU}
        material={matPelage(n.neige, '#ffffff')}
        position={[0, 1.62, 0]}
      />
      <OmbreDouce c={palette.lumiere.ombre} s={[1.6, 1]} opacite={0.5} />
    </group>
  );
}

/** Tremplin de glace : passer dessus donne de l'élan (chevrons clairs vers l'avant). */
export function Tremplin({ palette, p }: { palette: Palette; p: P3 }): JSX.Element {
  return (
    <group position={p}>
      <mesh
        geometry={GEO_TREMPLIN}
        material={matBrillant('#8ee0c8')}
        position={[0, 0.06, 0]}
        rotation={[-0.06, 0, 0]}
      />
      {[-0.35, 0.05, 0.45].map((z) =>
        [-1, 1].map((s) => (
          <mesh
            key={`${z}${s}`}
            geometry={GEO_BRIN}
            material={mat(palette.neige.neige)}
            position={[s * 0.2, 0.16, z]}
            rotation={[Math.PI / 2, 0, s * 0.85]}
          />
        )),
      )}
    </group>
  );
}

/** Touffe de foin : le repas préféré de Poupi, de l'élan pour Popcorn. */
export function TouffeDeFoin({ palette }: { palette: Palette }): JSX.Element {
  const c = palette.course;
  return (
    <group position={[0, 0.3, 0]}>
      {Array.from({ length: 9 }, (_, k) => {
        const a = (k / 9) * Math.PI * 2;
        const penche = k % 3 === 0 ? 0.25 : 0.7;
        return (
          <mesh
            key={k}
            geometry={GEO_BRIN}
            material={mat(k % 2 ? c.foin : '#b9c25a')}
            position={[Math.sin(a) * 0.16, 0.1, Math.cos(a) * 0.16]}
            rotation={[Math.cos(a) * penche, 0, -Math.sin(a) * penche]}
          />
        );
      })}
    </group>
  );
}

/** Toute la piste : elle ne bouge jamais (fusionnée par `Fige`). */
export function PisteGlace({
  palette,
  longueur: L,
}: {
  palette: Palette;
  longueur: number;
}): JSX.Element {
  const n = palette.neige;
  const c = palette.course;
  // Dans la grotte jusqu'aux trois quarts, puis dehors entre les sapins.
  const sortie = L * 0.72;
  const arches = useMemo(
    () => Array.from({ length: Math.floor(sortie / 7) }, (_, k) => 5 + k * 7),
    [sortie],
  );
  const sapins = useMemo(
    () =>
      Array.from({ length: 22 }, (_, k) => ({
        z: sortie + 4 + k * 3,
        x: (k % 2 ? 1 : -1) * (LARGEUR / 2 + 2 + ((k * 7) % 5) * 0.5),
        taille: 1.4 + ((k * 3) % 4) * 0.25,
      })),
    [sortie],
  );
  return (
    <Fige>
      <group>
        <mesh
          geometry={GEO.plan}
          material={mat(n.neige)}
          position={[0, -0.03, L / 2]}
          scale={[70, 1, L + 90]}
        />
        <mesh
          geometry={GEO.plan}
          material={matBrillant(GLACE)}
          position={[0, 0, L / 2]}
          scale={[LARGEUR, 1, L + 40]}
        />
        {/* Bourrelets de neige entre les couloirs (fins) et sur les bords (dodus) */}
        {[-1.5, -0.5, 0.5, 1.5].map((k) => {
          const bord = Math.abs(k) === 1.5;
          return (
            <mesh
              key={k}
              geometry={GEO.cylindre}
              material={matPelage(n.neige, '#ffffff')}
              position={[k * LARGEUR_COULOIR + (bord ? Math.sign(k) * 0.25 : 0), 0, L / 2]}
              rotation={[Math.PI / 2, 0, 0]}
              scale={bord ? [0.8, L + 40, 0.9] : [0.2, L + 40, 0.14]}
            />
          );
        })}
        {arches.map((z, k) => (
          <mesh
            key={z}
            geometry={GEO_ARCHE}
            material={matPelage(k % 2 ? '#bfe3f8' : n.glaceClair, '#ffffff')}
            position={[0, 0.2, z]}
          />
        ))}
        {sapins.map((s) => (
          <group key={s.z} position={[s.x, 0, s.z]}>
            <SapinNeige palette={palette} taille={s.taille} />
          </group>
        ))}
        {/* Arrivée : damier et arche */}
        {Array.from({ length: 24 }, (_, k) => {
          const i = k % 12;
          const j = Math.floor(k / 12);
          return (
            <mesh
              key={k}
              geometry={GEO.plan}
              material={mat((i + j) % 2 ? c.damierFonce : c.damierClair)}
              position={[(i - 5.5) * (LARGEUR / 12), 0.02, L + (j - 0.5) * 0.45]}
              scale={[LARGEUR / 12, 1, 0.45]}
            />
          );
        })}
        <mesh
          geometry={GEO_ARCHE}
          material={matPelage(n.neige, '#ffffff')}
          position={[0, 0, L]}
          scale={[1.1, 1.3, 0.6]}
        />
      </group>
    </Fige>
  );
}
