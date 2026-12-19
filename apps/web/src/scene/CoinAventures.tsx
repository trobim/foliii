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
import {
  AdditiveBlending,
  CanvasTexture,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
  type Group,
  type Mesh,
  type Sprite,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ArcheCourse, OmbresArche } from './ArcheCourse';
import { SEUIL_GLISSE } from './CochonPromeneur';
import { Fige } from './Fige';
import { GEO, MAT_INVISIBLE, OmbreDouce, boite, mat, matPelage, melange } from './partage';
import { Pancarte, textureBrume } from './PorteGlace';
import {
  aventureDe,
  type ColonnesScene,
  type CristalPlace,
  type IdCristal,
  type PlanAventure,
} from './aventurePlan';
import { HAUTEUR_LEVE } from './placementScene';
import type { PieceAventure } from '@foliii/content';
import type { Rect } from './formeScene';
import type { Palette } from './palettes';
import type { Ile } from './plan';

/** Les dalles de pierre de la place, posées en relief sur l'île (rendu PORTAIL4). */
const DALLE = 0.16;
const GEO_DALLE = boite(0.95, DALLE, 0.95, 0.05, 3);
/** Socle carré en trois étages : pied, fût, chapeau. */
const GEO_SOCLE_PIED = boite(0.84, 0.12, 0.84, 0.05, 3);
const GEO_SOCLE_FUT = boite(0.6, 0.34, 0.6, 0.06, 3);
const GEO_SOCLE_HAUT = boite(0.76, 0.1, 0.76, 0.045, 3);
/**
 * Un vrai cristal à six faces, pointu en haut et en bas (hauteur 1, rayon 0,5), à facettes
 * nettes : on le lit tout de suite comme une pierre magique, pas comme un œuf.
 */
const GEO_GEMME = (() => {
  const corps = new CylinderGeometry(0.5, 0.5, 0.6, 6).toNonIndexed();
  const haut = new ConeGeometry(0.5, 0.45, 6, 1, true).toNonIndexed();
  haut.translate(0, 0.525, 0);
  const bas = new ConeGeometry(0.5, 0.3, 6, 1, true).toNonIndexed();
  bas.rotateX(Math.PI);
  bas.translate(0, -0.45, 0);
  const g = mergeGeometries([corps, haut, bas]) ?? corps;
  g.translate(0, -0.075, 0);
  g.scale(1, 1 / 1.35, 1);
  g.computeVertexNormals();
  return g;
})();

/** Colonne de lumière ouverte (rayon 1, hauteur 1). */
const GEO_COLONNE = new CylinderGeometry(1, 1, 1, 32, 1, true);
const GEO_LIGNE = boite(1, 0.012, 0.05, 0.006, 1);
const HAUT_SOCLE = DALLE + 0.56;
/** Taille du cristal (œuf en feutre). */
const CRISTAL = { rayon: 0.3, haut: 1.3 } as const;

interface CoinAventuresProps {
  palette: Palette;
  ile: Ile;
  /** Mondes ouverts (le cristal brille, on peut partir). */
  ouverts: readonly IdCristal[];
  /**
   * Niveau écrit sur la pancarte du monde Neige tant qu'il est fermé ; `null` = pas de pancarte
   * (visite chez un copain : on ne connaît pas l'état de sa porte).
   */
  niveauNeige: number | null;
  /** Appui sur la place des cristaux (zone généreuse). */
  onToucherPlace?: (() => void) | undefined;
  /** Appui sur la piste ou l'arche de la course. */
  onToucherCourse?: (() => void) | undefined;
  /** Appui ailleurs (ferme les menus). */
  onAutre?: (() => void) | undefined;
  /** Montrer la course (absente en cache-cache, par exemple). */
  course?: boolean | undefined;
  mouvementReduit?: boolean | undefined;
  /** Colonnes de la place et de la course dans la bande du fond (la ferme, ou le glissé en cours). */
  colonnes?: ColonnesScene | undefined;
  /** La pièce soulevée au doigt (elle flotte un peu au-dessus du sol), sinon `null`. */
  soulevee?: PieceAventure | null | undefined;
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
  colonnes,
  soulevee = null,
}: CoinAventuresProps): JSX.Element {
  const plan = useMemo(() => aventureDe(ile, colonnes), [ile, colonnes]);
  const leve = (p: PieceAventure) => (soulevee === p ? HAUTEUR_LEVE : 0);
  const cle = `${plan.place.xMin},${plan.place.zMin},${plan.piste.xMax}`;
  const neigeOuverte = ouverts.includes('neige');
  return (
    <group name="coin-des-aventures">
      <group position={[0, leve('place'), 0]}>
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
      </group>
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
          <group position={[0, leve('course'), 0]}>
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
  ouverts: readonly IdCristal[];
  niveauNeige: number | null;
  mouvementReduit: boolean;
}) {
  const neige = plan.cristaux.find((c) => c.monde === 'neige');
  return (
    <group name="place-cristaux">
      <Fige>
        <Dalles palette={palette} zone={plan.place} />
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
      {neige && niveauNeige !== null && !ouverts.includes('neige') && (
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
/** Les 16 dalles de pierre de la place, en relief, en damier très doux. */
function Dalles({ palette, zone }: { palette: Palette; zone: Rect }) {
  const t = palette.sol.tuiles.dalle;
  const k = palette.cristaux;
  const dalles: Array<[number, number, string]> = [];
  for (let x = zone.xMin + 0.5; x < zone.xMax; x++) {
    for (let z = zone.zMin + 0.5; z < zone.zMax; z++) {
      const pair = (Math.floor(x) + Math.floor(z)) % 2 === 0;
      dalles.push([x, z, pair ? t[0] : t[1]]);
    }
  }
  return (
    <group name="dalles">
      {/* Un joint plus sombre dessous : les dalles se lisent une à une. */}
      <mesh
        geometry={boite(zone.xMax - zone.xMin, DALLE * 0.6, zone.zMax - zone.zMin, 0.04, 3)}
        material={mat(k.socleBord)}
        position={[(zone.xMin + zone.xMax) / 2, DALLE * 0.3, (zone.zMin + zone.zMax) / 2]}
      />
      {dalles.map(([x, z, c]) => (
        <mesh
          key={`${x},${z}`}
          geometry={GEO_DALLE}
          material={mat(c)}
          position={[x, DALLE / 2, z]}
        />
      ))}
    </group>
  );
}

const matsEveille = new Map<string, MeshStandardMaterial>();

/**
 * Cristal d'un monde ouvert : la même feutrine, mais qui luit doucement de l'intérieur, pour
 * rester vif même du côté que la lumière n'éclaire pas (la caméra le voit à contre-jour).
 */
function matEveille(corps: string, clair: string): MeshStandardMaterial {
  const cle = `${corps}|${clair}`;
  let m = matsEveille.get(cle);
  if (!m) {
    m = new MeshStandardMaterial({
      color: corps,
      emissive: clair,
      emissiveIntensity: 0.45,
      roughness: 0.85,
      metalness: 0,
    });
    matsEveille.set(cle, m);
  }
  return m;
}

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
      <mesh geometry={GEO_SOCLE_PIED} material={mat(k.socleBord)} position={[0, DALLE + 0.06, 0]} />
      <mesh geometry={GEO_SOCLE_FUT} material={mat(k.socle)} position={[0, DALLE + 0.29, 0]} />
      <mesh geometry={GEO_SOCLE_HAUT} material={mat(k.socleBord)} position={[0, DALLE + 0.51, 0]} />
      <mesh
        geometry={GEO_GEMME}
        rotation={[0, Math.PI / 12, 0]}
        material={eveille ? matEveille(corps, clair) : matPelage(corps, clair)}
        position={[0, y, 0]}
        scale={[CRISTAL.rayon * 2, CRISTAL.haut, CRISTAL.rayon * 2]}
      />
      {/* L'emblème, cousu sur la face qui regarde la caméra (+x, +z). */}
      <group position={[0, y, 0]} rotation={[0, Math.PI / 4, 0]}>
        <group position={[0, 0, CRISTAL.rayon * 0.866 + 0.01]} scale={1.4}>
          <Embleme monde={cristal.monde} couleur={embleme} />
        </group>
      </group>
    </group>
  );
}

/** L'emblème d'un monde en petits morceaux de feutre : flocon, flamme, étoile, feuille. */
function Embleme({ monde, couleur }: { monde: IdCristal; couleur: string }) {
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
    case 'ferme':
      // Un petit cœur : deux billes et une pointe vers le bas.
      return (
        <group>
          <mesh geometry={GEO.bille} material={m} position={[-0.055, 0.04, 0]} scale={0.12} />
          <mesh geometry={GEO.bille} material={m} position={[0.055, 0.04, 0]} scale={0.12} />
          <mesh
            geometry={GEO.cone}
            material={m}
            position={[0, -0.06, 0]}
            rotation={[0, 0, Math.PI]}
            scale={[0.2, 0.15, 0.06]}
          />
        </group>
      );
  }
}

/** Un flocon en feutre : trois bâtonnets croisés. */
const matsFlocon = new Map<string, MeshBasicMaterial>();

/** Matière des flocons : sans ombre ni lumière, pour qu'ils restent clairs à contre-jour. */
function matFlocon(couleur: string): MeshBasicMaterial {
  let m = matsFlocon.get(couleur);
  if (!m) {
    m = new MeshBasicMaterial({ color: couleur, toneMapped: false });
    matsFlocon.set(couleur, m);
  }
  return m;
}

function Flocon({ couleur }: { couleur: string }) {
  const m = matFlocon(couleur);
  return (
    <group>
      {[0, Math.PI / 3, (2 * Math.PI) / 3].map((a) => (
        <mesh
          key={a}
          geometry={GEO.capsule}
          material={m}
          rotation={[0, 0, a]}
          scale={[0.04, 0.17, 0.04]}
        />
      ))}
    </group>
  );
}

/**
 * Un monde ouvert : un halo doux qui respire autour du cristal, et des flocons (ou des étincelles
 * de sa couleur) qui tournent et flottent autour, comme sur le rendu PORTAIL4.
 */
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
  const flocons = useRef<Array<Group | null>>([]);
  const texture = useMemo(() => textureBrume(m.clair), [m.clair]);
  const y = HAUT_SOCLE + CRISTAL.haut / 2;
  const N = 9;
  useFrame(({ clock }) => {
    const t = mouvementReduit ? 0 : clock.elapsedTime;
    if (halo.current) halo.current.scale.setScalar(1.25 + Math.sin(t * 2) * 0.06);
    flocons.current.forEach((g, n) => {
      if (!g) return;
      const a = (n * 2 * Math.PI) / N + t * 0.35;
      const r = 0.6 + (n % 3) * 0.12;
      const h = ((n * 0.37 + t * 0.12) % 1) * 1.3 - 0.45;
      g.position.set(Math.cos(a) * r, h, Math.sin(a) * r);
      g.rotation.set(0.4, a, t * 0.8 + n);
      g.scale.setScalar(0.8 + (n % 3) * 0.25);
    });
  });
  return (
    <group position={[cristal.x, 0, cristal.z]} raycast={() => null}>
      <sprite ref={halo} position={[0, y, 0]} renderOrder={3}>
        <spriteMaterial
          map={texture}
          transparent
          depthWrite={false}
          opacity={0.35}
          toneMapped={false}
        />
      </sprite>
      <group position={[0, y, 0]}>
        {Array.from({ length: N }, (_, n) => (
          <group
            key={n}
            ref={(g) => {
              flocons.current[n] = g;
            }}
          >
            <Flocon couleur={n % 2 === 0 ? '#ffffff' : m.clair} />
          </group>
        ))}
      </group>
    </group>
  );
}

const texturesRayon = new Map<string, CanvasTexture>();

/** Dégradé vertical du rayon : plein en bas, qui s'efface vers le haut. */
function textureRayon(couleur: string): CanvasTexture {
  const deja = texturesRayon.get(couleur);
  if (deja) return deja;
  const toile = document.createElement('canvas');
  toile.width = 4;
  toile.height = 128;
  const ctx = toile.getContext('2d');
  if (ctx) {
    const g = ctx.createLinearGradient(0, 128, 0, 0);
    g.addColorStop(0, couleur);
    g.addColorStop(0.35, couleur);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 4, 128);
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  texturesRayon.set(couleur, t);
  return t;
}

/** La dalle de départ qui luit et sa colonne de lumière douce (monde ouvert). */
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
        opacity: 0.75,
        depthWrite: false,
        toneMapped: false,
      }),
      rayon: new MeshBasicMaterial({
        map: textureRayon(c),
        transparent: true,
        opacity: 0.2,
        depthWrite: false,
        side: DoubleSide,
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
    if (m instanceof MeshBasicMaterial) m.opacity = 0.18 + Math.sin(t * 1.6) * 0.04;
  });
  const cx = (depart.xMin + depart.xMax) / 2;
  const cz = (depart.zMin + depart.zMax) / 2;
  const H = 3;
  return (
    <group name="dalle-de-depart" position={[cx, 0, cz]} raycast={() => null}>
      <mesh
        geometry={GEO.plan}
        material={materiaux.sol}
        position={[0, DALLE + 0.006, 0]}
        scale={[l - 0.1, 1, p - 0.1]}
        renderOrder={2}
      />
      <mesh
        ref={rayon}
        geometry={GEO_COLONNE}
        material={materiaux.rayon}
        position={[0, DALLE + H / 2, 0]}
        scale={[l * 0.36, H, p * 0.36]}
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

export interface PlaceRetourProps {
  palette: Palette;
  /** Centre de la petite place (2 × 2 cases) au sol. */
  x: number;
  z: number;
  /** Appui sur la place : rentrer à la ferme. */
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
  mouvementReduit: boolean;
  nom?: string | undefined;
}

/**
 * Le chemin du retour, au Mont Givre (go de Fabio, 19 décembre 2026) : la même idée que la place
 * des cristaux de la ferme, en petit. Quatre dalles en relief, un socle à étages et le cristal
 * rose de la ferme (un cœur cousu dessus) qui luit, avec ses flocons. Toucher = rentrer.
 */
export function PlaceRetour({
  palette,
  x,
  z,
  onToucher,
  onAutre,
  mouvementReduit,
  nom = 'place-retour',
}: PlaceRetourProps): JSX.Element {
  // Un peu plus grand qu'à la ferme : seul sur son île, le cristal doit se voir de loin.
  const zone: Rect = { xMin: -1, xMax: 1, zMin: -1, zMax: 1 };
  const cristal: CristalPlace = { monde: 'ferme', x: 0, z: 0 };
  return (
    <group name={nom}>
      <group position={[x, 0, z]} scale={1.15}>
        <Fige>
          <Dalles palette={palette} zone={zone} />
          <Cristal palette={palette} cristal={cristal} eveille />
        </Fige>
        <Halo palette={palette} cristal={cristal} mouvementReduit={mouvementReduit} />
      </group>
      <ZoneAppui
        nom={`zone-${nom}`}
        x={x}
        z={z}
        l={2.1}
        p={2.1}
        h={HAUT_SOCLE + CRISTAL.haut + 0.3}
        faire={onToucher}
        autre={onAutre}
      />
    </group>
  );
}
