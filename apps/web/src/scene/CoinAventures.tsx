/**
 * Coin des aventures (choix de Fabio, 19 décembre 2026, rendu PORTAIL4 option 1) : au fond de
 * l'île carrée, hors de l'enclos, la place des cristaux et la piste de la course (aventurePlan.ts).
 *
 * - Place des cristaux : remplace la porte de glace. Un cristal en feutre sur un socle carré à
 *   chaque coin (Neige, Volcan, Espace, Jungle). Seul le cristal d'un monde ouvert brille ; au
 *   centre, la dalle de départ et son rayon de lumière. Monde Neige encore fermé : cristal terne
 *   et pancarte « cadenas + niveau ». Toucher la place = toucher l'ancienne porte de glace.
 * - Course : l'arche de départ en travers des trois couloirs de sable, des lignes blanches cousues,
 *   une botte de foin et le podium à l'étoile. Toucher la piste ouvre la course.
 *
 * Briques du monde : tout ce qui ne bouge pas est fusionné (`Fige`), aucune ombre en direct ;
 * seuls le halo, les flocons et le rayon bougent.
 */
import { useEffect, useMemo, useRef, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { AdditiveBlending, MeshBasicMaterial, type Group, type Mesh, type Sprite } from 'three';
import type { MondeId } from '@foliii/content';
import { ArcheCourse, OmbresArche } from './ArcheCourse';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { Fige } from './Fige';
import {
  GEO,
  MAT_INVISIBLE,
  OmbreDouce,
  boite,
  mat,
  matLumineux,
  matPelage,
  melange,
} from './partage';
import { Pancarte, textureBrume } from './PorteGlace';
import { aventureDe, type CristalPlace, type PlanAventure } from './aventurePlan';
import type { Palette } from './palettes';
import type { Ile } from './plan';

const GEO_SOCLE = boite(0.86, 0.26, 0.86, 0.09, 4);
const GEO_SOCLE_HAUT = boite(0.72, 0.09, 0.72, 0.04, 3);
const GEO_LIGNE = boite(1, 0.012, 0.05, 0.006, 1);
const HAUT_SOCLE = 0.34;
/** Taille du cristal (œuf en feutre). */
const CRISTAL = { rayon: 0.4, haut: 1.12 } as const;

interface CoinAventuresProps {
  palette: Palette;
  ile: Ile;
  /** Mondes ouverts (le cristal brille, on peut partir). */
  ouverts: readonly MondeId[];
  /** Niveau écrit sur la pancarte du monde Neige tant qu'il est fermé. */
  niveauNeige: number;
  /** Appui sur la place des cristaux (zone généreuse). */
  onToucherPlace?: (() => void) | undefined;
  /** Appui sur la piste ou l'arche de la course. */
  onToucherCourse?: (() => void) | undefined;
  /** Appui ailleurs (ferme les menus). */
  onAutre?: (() => void) | undefined;
  /** Montrer la course (absente en cache-cache, par exemple). */
  course?: boolean | undefined;
  mouvementReduit?: boolean | undefined;
}

/** Un appui (pas un glissé) : `faire`, sinon `autre`. */
function appuyer(ev: ThreeEvent<MouseEvent>, faire?: () => void, autre?: () => void) {
  ev.stopPropagation();
  if (ev.delta > SEUIL_GLISSE) return;
  if (faire) faire();
  else autre?.();
}

export function CoinAventures({
  palette,
  ile,
  ouverts,
  niveauNeige,
  onToucherPlace,
  onToucherCourse,
  onAutre,
  course = true,
  mouvementReduit = false,
}: CoinAventuresProps): JSX.Element {
  const plan = useMemo(() => aventureDe(ile), [ile]);
  const cle = `${plan.place.xMin},${plan.place.zMin},${plan.piste.xMax}`;
  const neigeOuverte = ouverts.includes('neige');
  return (
    <group name="coin-des-aventures">
      <PlaceCristaux
        key={`place|${cle}|${ouverts.join(',')}`}
        palette={palette}
        plan={plan}
        ouverts={ouverts}
        niveauNeige={niveauNeige}
        mouvementReduit={mouvementReduit}
      />
      {neigeOuverte && (
        <RayonDepart palette={palette} plan={plan} mouvementReduit={mouvementReduit} />
      )}
      <ZoneAppui
        nom="place-des-cristaux"
        x={(plan.place.xMin + plan.place.xMax) / 2}
        z={(plan.place.zMin + plan.place.zMax) / 2}
        l={plan.place.xMax - plan.place.xMin}
        p={plan.place.zMax - plan.place.zMin}
        h={1.6}
        faire={onToucherPlace}
        autre={onAutre}
      />
      {course && (
        <>
          <PisteCourse key={`piste|${cle}`} palette={palette} plan={plan} />
          <group position={[plan.arche.x, 0, plan.arche.z]} rotation={[0, Math.PI / 2, 0]}>
            <OmbresArche palette={palette} />
            <ArcheCourse
              palette={palette}
              ecart={plan.piste.zMax - plan.piste.zMin - 0.15}
              haut={1.35}
              onToucher={onToucherCourse}
              onAutre={onAutre}
              ombres={false}
            />
          </group>
          <ZoneAppui
            nom="piste-de-la-course"
            x={(plan.piste.xMin + plan.piste.xMax) / 2}
            z={(plan.piste.zMin + plan.piste.zMax) / 2}
            l={plan.piste.xMax - plan.piste.xMin}
            p={plan.piste.zMax - plan.piste.zMin}
            h={0.6}
            faire={onToucherCourse}
            autre={onAutre}
          />
        </>
      )}
    </group>
  );
}

/** Zone d'appui invisible (doigts d'enfant), un glissé ne touche pas. */
function ZoneAppui({
  nom,
  x,
  z,
  l,
  p,
  h,
  faire,
  autre,
}: {
  nom: string;
  x: number;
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
      position={[x, h / 2, z]}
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

/** Les quatre socles et cristaux (fusionnés), puis le halo et les flocons du cristal ouvert. */
function PlaceCristaux({
  palette,
  plan,
  ouverts,
  niveauNeige,
  mouvementReduit,
}: {
  palette: Palette;
  plan: PlanAventure;
  ouverts: readonly MondeId[];
  niveauNeige: number;
  mouvementReduit: boolean;
}) {
  const neige = plan.cristaux.find((c) => c.monde === 'neige');
  return (
    <group name="place-cristaux">
      <Fige>
        {plan.cristaux.map((c) => (
          <Cristal
            key={c.monde}
            palette={palette}
            cristal={c}
            eveille={ouverts.includes(c.monde)}
          />
        ))}
      </Fige>
      {plan.cristaux
        .filter((c) => ouverts.includes(c.monde))
        .map((c) => (
          <Halo key={c.monde} palette={palette} cristal={c} mouvementReduit={mouvementReduit} />
        ))}
      {neige && !ouverts.includes('neige') && (
        <Pancarte
          palette={palette}
          niveau={niveauNeige}
          p={[neige.x + 0.75, 0, neige.z + 0.35]}
          r={0.35}
        />
      )}
    </group>
  );
}

/** Un socle carré et son cristal (œuf de feutre) avec l'emblème de son monde, face à la caméra. */
function Cristal({
  palette,
  cristal,
  eveille,
}: {
  palette: Palette;
  cristal: CristalPlace;
  eveille: boolean;
}) {
  const k = palette.cristaux;
  const m = k.mondes[cristal.monde];
  const terne = (c: string) => (eveille ? c : melange(c, k.socle, k.endormi));
  const corps = terne(m.corps);
  const clair = terne(m.clair);
  const embleme = terne(m.embleme);
  const y = HAUT_SOCLE + CRISTAL.haut / 2 - 0.04;
  return (
    <group position={[cristal.x, 0, cristal.z]}>
      <OmbreDouce c={palette.lumiere.ombre} s={[0.9, 0.9]} opacite={0.25} />
      <mesh geometry={GEO_SOCLE} material={mat(k.socleBord)} position={[0, 0.13, 0]} />
      <mesh geometry={GEO_SOCLE_HAUT} material={mat(k.socle)} position={[0, 0.29, 0]} />
      <mesh
        geometry={GEO.boule}
        // Un monde ouvert : le cristal luit de l'intérieur (pas d'ombre propre).
        material={eveille ? matLumineux(melange(corps, clair, 0.25)) : matPelage(corps, clair)}
        position={[0, y, 0]}
        scale={[CRISTAL.rayon * 2, CRISTAL.haut, CRISTAL.rayon * 2]}
      />
      {/* L'emblème, cousu sur la face qui regarde la caméra (+x, +z). */}
      <group position={[0, y, 0]} rotation={[0, Math.PI / 4, 0]}>
        <group position={[0, 0, CRISTAL.rayon - 0.02]} scale={1.4}>
          <Embleme monde={cristal.monde} couleur={embleme} />
        </group>
      </group>
    </group>
  );
}

/** L'emblème d'un monde en petits morceaux de feutre : flocon, flamme, étoile, feuille. */
function Embleme({ monde, couleur }: { monde: MondeId; couleur: string }) {
  const m = mat(couleur);
  switch (monde) {
    case 'neige':
      return (
        <group>
          {[0, Math.PI / 3, (2 * Math.PI) / 3].map((a) => (
            <mesh
              key={a}
              geometry={GEO.capsule}
              material={m}
              rotation={[0, 0, a]}
              scale={[0.035, 0.16, 0.035]}
            />
          ))}
        </group>
      );
    case 'volcan':
      return (
        <group>
          <mesh
            geometry={GEO.bille}
            material={m}
            position={[0, -0.04, 0]}
            scale={[0.15, 0.13, 0.06]}
          />
          <mesh
            geometry={GEO.cone}
            material={m}
            position={[0, 0.07, 0]}
            scale={[0.12, 0.17, 0.05]}
          />
        </group>
      );
    case 'espace':
      return (
        <group>
          {[0, 1, 2, 3, 4].map((n) => (
            <mesh
              key={n}
              geometry={GEO.capsule}
              material={m}
              rotation={[0, 0, (n * 2 * Math.PI) / 5]}
              position={[
                -Math.sin((n * 2 * Math.PI) / 5) * 0.05,
                Math.cos((n * 2 * Math.PI) / 5) * 0.05,
                0,
              ]}
              scale={[0.05, 0.09, 0.04]}
            />
          ))}
        </group>
      );
    case 'jungle':
      return (
        <group rotation={[0, 0, -0.5]}>
          <mesh geometry={GEO.bille} material={m} scale={[0.1, 0.2, 0.04]} />
          <mesh
            geometry={GEO.capsule}
            material={m}
            position={[0, -0.12, 0]}
            scale={[0.02, 0.06, 0.02]}
          />
        </group>
      );
  }
}

/** Halo doux qui respire autour d'un cristal ouvert, et petits flocons qui tournent autour. */
function Halo({
  palette,
  cristal,
  mouvementReduit,
}: {
  palette: Palette;
  cristal: CristalPlace;
  mouvementReduit: boolean;
}) {
  const m = palette.cristaux.mondes[cristal.monde];
  const halo = useRef<Sprite>(null);
  const flocons = useRef<Group>(null);
  const texture = useMemo(() => textureBrume(m.clair), [m.clair]);
  const y = HAUT_SOCLE + CRISTAL.haut / 2;
  useFrame(({ clock }) => {
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    if (halo.current) halo.current.scale.setScalar(1.45 + Math.sin(t * 2) * 0.08);
    if (flocons.current) flocons.current.rotation.y = t * 0.6;
  });
  return (
    <group position={[cristal.x, 0, cristal.z]}>
      <sprite ref={halo} position={[0, y, 0]} renderOrder={3}>
        <spriteMaterial
          map={texture}
          transparent
          depthWrite={false}
          opacity={0.75}
          blending={AdditiveBlending}
          toneMapped={false}
        />
      </sprite>
      <group ref={flocons} position={[0, y, 0]}>
        {[0, 1, 2, 3, 4].map((n) => {
          const a = (n * 2 * Math.PI) / 5;
          return (
            <mesh
              key={n}
              geometry={GEO.bille}
              material={mat(m.embleme)}
              position={[Math.cos(a) * 0.5, Math.sin(n * 1.7) * 0.3, Math.sin(a) * 0.5]}
              scale={0.07}
            />
          );
        })}
      </group>
    </group>
  );
}

/** La dalle de départ qui luit et son rayon de lumière (monde ouvert). */
function RayonDepart({
  palette,
  plan,
  mouvementReduit,
}: {
  palette: Palette;
  plan: PlanAventure;
  mouvementReduit: boolean;
}) {
  const c = palette.cristaux.lumiere;
  const { depart } = plan;
  const l = depart.xMax - depart.xMin;
  const p = depart.zMax - depart.zMin;
  const rayon = useRef<Mesh>(null);
  const materiaux = useMemo(
    () => ({
      sol: new MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        toneMapped: false,
      }),
      rayon: new MeshBasicMaterial({
        color: c,
        transparent: true,
        opacity: 0.14,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
      }),
    }),
    [c],
  );
  useEffect(
    () => () => {
      materiaux.sol.dispose();
      materiaux.rayon.dispose();
    },
    [materiaux],
  );
  useFrame(({ clock }) => {
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    const m = rayon.current?.material;
    if (m instanceof MeshBasicMaterial) m.opacity = 0.13 + Math.sin(t * 1.6) * 0.04;
  });
  const cx = (depart.xMin + depart.xMax) / 2;
  const cz = (depart.zMin + depart.zMax) / 2;
  const H = 2.2;
  return (
    <group name="dalle-de-depart" position={[cx, 0, cz]} raycast={() => null}>
      <mesh
        geometry={GEO.plan}
        material={materiaux.sol}
        position={[0, 0.006, 0]}
        scale={[l - 0.12, 1, p - 0.12]}
        renderOrder={2}
      />
      <mesh
        ref={rayon}
        geometry={GEO.cylindre}
        material={materiaux.rayon}
        position={[0, H / 2, 0]}
        scale={[l - 0.5, H, p - 0.5]}
        renderOrder={3}
      />
    </group>
  );
}

/** Les lignes cousues entre les couloirs, la botte de foin et le podium à l'étoile (figés). */
function PisteCourse({ palette, plan }: { palette: Palette; plan: PlanAventure }) {
  const c = palette.course;
  const { piste, podium } = plan;
  const longueur = piste.xMax - piste.xMin;
  const couloirs = piste.zMax - piste.zMin;
  const cx = (piste.xMin + piste.xMax) / 2;
  return (
    <Fige>
      <group name="piste-course">
        {Array.from({ length: couloirs - 1 }, (_, k) => (
          <mesh
            key={k}
            geometry={GEO_LIGNE}
            material={mat(c.couture)}
            position={[cx + 0.3, 0.008, piste.zMin + k + 1]}
            scale={[longueur - 1.2, 1, 1]}
          />
        ))}
        {/* Botte de foin sur le couloir du milieu, aux deux tiers */}
        <group
          position={[piste.xMin + longueur * 0.62, 0, piste.zMin + Math.floor(couloirs / 2) + 0.5]}
        >
          <OmbreDouce c={palette.lumiere.ombre} s={[0.7, 0.5]} opacite={0.3} />
          <mesh
            geometry={GEO.galet}
            material={matPelage(c.foin, melange(c.foin, '#ffffff', 0.4))}
            position={[0, 0.18, 0]}
            scale={[0.55, 0.36, 0.4]}
          />
          {[-0.14, 0.14].map((x) => (
            <mesh
              key={x}
              geometry={GEO.galet}
              material={mat(c.foinLien)}
              position={[x, 0.18, 0]}
              scale={[0.04, 0.38, 0.42]}
            />
          ))}
        </group>
        {/* Podium : un cube doux et une étoile dorée */}
        <group position={[podium.x, 0, podium.z]}>
          <OmbreDouce c={palette.lumiere.ombre} s={[0.8, 0.8]} opacite={0.3} />
          <mesh
            geometry={boite(0.7, 0.36, 0.7, 0.1, 4)}
            material={mat(palette.cristaux.socle)}
            position={[0, 0.18, 0]}
          />
          <group position={[0, 0.62, 0]} rotation={[0, Math.PI / 4, 0]}>
            <Embleme monde="espace" couleur={c.pissenlit} />
          </group>
        </group>
      </group>
    </Fige>
  );
}
