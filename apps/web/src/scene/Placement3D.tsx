import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  type JSX,
  type ReactNode,
  type RefObject,
} from 'react';
import { useFrame } from '@react-three/fiber';
import { TAILLES_FERME } from '@foliii/content';
import {
  MeshStandardMaterial,
  Object3D,
  TorusGeometry,
  type Group,
  type InstancedMesh,
} from 'three';
import { BiberonCode, FoinCode, GamelleCode } from './Decor';
import { Modele } from './Modele';
import { OmbreDouce, boite } from './partage';
import type { Palette } from './palettes';
import {
  HAUTEUR_LEVE,
  casesObjet,
  centreCase,
  poseObjet,
  type DeplacementEnScene,
  type ObjetId,
  type PlacementEnScene,
} from './placementScene';
import { useTaille } from './planContexte';
import { secousse, type ForceSecousse } from './cacheCacheScene';
import { fretillement } from './fretille';

/**
 * Cache-cache : objets posés qui tremblent en ce moment (id → force), écrits par CacheCache3D et
 * lus à chaque image par `ObjetPose` (petit roulis autour de la base). Hors partie : rien.
 */
export type SecoussesObjets = Map<ObjetId, ForceSecousse>;
export const ContexteSecousses = createContext<RefObject<SecoussesObjets> | null>(null);

/** Vitesse (par seconde) à laquelle l'objet rejoint sa case et sa hauteur : glissé doux. */
const VITESSE_GLISSE = 14;
/**
 * Vitesse quand l'objet change de case sans être déplacé à la main (game-core le reloge quand la
 * cabane grandit) : il glisse tranquillement vers sa nouvelle place, sans téléportation.
 */
const VITESSE_RELOGE = 3;

/**
 * Un objet déplaçable posé sur sa case (`name` = `objet-<id>`, `userData.objet`), tourné de
 * rotation.y = −rotation × π/2 autour du centre de son emprise (ses enfants sont dessinés à la
 * rotation 0, centrés). Pendant un déplacement, il file en douceur vers la case visée et tourne
 * d'un quart de tour à chaque « Tourner », soulevé de HAUTEUR_LEVE, avec une petite ombre ronde
 * restée au sol ; lâché, il se repose. L'ombre douce de l'objet est dessinée ici (les enfants n'en
 * portent pas), pour rester au sol quand l'objet se lève ; elle tourne avec lui. Relogé par
 * game-core (la cabane grandit), il glisse plus lentement vers sa nouvelle case (VITESSE_RELOGE). Jeu léger : les
 * objets déplaçables ne portent pas d'ombre en direct (seulement cette ombre douce).
 *
 * `sol` remplace l'ombre douce par d'autres ombres posées au sol (même comportement). `nom` et
 * `donnees` : nom et userData de la racine quand l'objet a déjà un nom connu (le nid : `nid`) ;
 * le groupe `objet-<id>` est alors celui qui porte le modèle.
 *
 * `fixe` : dessiné au centre de l'emprise, soulevé avec l'objet mais jamais tourné ici (la maison
 * en modules : ses modules sont posés sur la grille, autour de la cabane qui les emmène ; elle
 * arrive déjà tournée de la rotation visée, `noeudsSouleves`).
 */
export function ObjetPose({
  objet,
  placement,
  deplacement,
  palette,
  ombre,
  opaciteOmbre = 0.4,
  sol,
  nom,
  donnees,
  mouvementReduit = false,
  fixe,
  children,
}: {
  objet: ObjetId;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  palette: Palette;
  /** Taille de l'ombre douce au sol, posé (largeur x, profondeur z). */
  /** Opacité de l'ombre douce, posé (0,4 ; plus légère sous les briques plates). */
  opaciteOmbre?: number | undefined;
  ombre?: readonly [number, number] | undefined;
  /** Ombres au sol dessinées à la place de l'ombre douce (elles restent au sol, objet levé). */
  sol?: ReactNode;
  /** Nom de la racine (par défaut `objet-<id>`). */
  nom?: string | undefined;
  /** userData de la racine, en plus de `objet`. */
  donnees?: Record<string, unknown> | undefined;
  mouvementReduit?: boolean | undefined;
  /** Dessiné au centre de l'emprise, soulevé avec l'objet, jamais tourné. */
  fixe?: ReactNode;
  children: ReactNode;
}): JSX.Element {
  const taille = useTaille();
  const { x, z, angle, leve } = poseObjet(objet, placement, deplacement, taille);
  const racine = useRef<Group>(null);
  const corps = useRef<Group>(null);
  const ombreSol = useRef<Group>(null);
  const fixeRef = useRef<Group>(null);
  const premier = useRef(true);
  const secousses = useContext(ContexteSecousses);
  const tremble = useRef(false);

  useLayoutEffect(() => {
    // Première pose : directement à sa place (pas de glissé depuis le centre de l'île).
    if (!premier.current || !racine.current) return;
    premier.current = false;
    racine.current.position.set(x, 0, z);
    if (corps.current) corps.current.rotation.y = angle;
  }, [x, z, angle]);

  useFrame(({ clock }, dt) => {
    const r = racine.current;
    const c = corps.current;
    if (!r || !c) return;
    // Cache-cache : la cachette tremble (et se remet droite dès que c'est fini).
    const force = secousses?.current?.get(objet) ?? null;
    // Toucher court sans menu : l'objet frétille (rien en mouvement réduit).
    const f = mouvementReduit ? null : fretillement(objet);
    if (force !== null || f !== null || tremble.current) {
      const s = force !== null || f === null ? secousse(force, clock.elapsedTime) : f;
      c.rotation.x = s.rx;
      c.rotation.z = s.rz;
      c.scale.y = s.ecrase;
      tremble.current = force !== null || f !== null;
    }
    const vitesse = deplacement?.objet === objet ? VITESSE_GLISSE : VITESSE_RELOGE;
    const k = mouvementReduit ? 1 : 1 - Math.exp(-Math.min(dt, 0.1) * vitesse);
    r.position.x += (x - r.position.x) * k;
    r.position.z += (z - r.position.z) * k;
    const haut = leve ? HAUTEUR_LEVE : 0;
    c.position.y += (haut - c.position.y) * k;
    if (Math.abs(haut - c.position.y) < 1e-3) c.position.y = haut;
    if (fixeRef.current) fixeRef.current.position.y = c.position.y;
    // Quart de tour en douceur, par le plus court chemin (de 3 à 0 : un quart de tour, pas trois).
    let ecart = angle - c.rotation.y;
    ecart -= Math.round(ecart / (2 * Math.PI)) * 2 * Math.PI;
    c.rotation.y = Math.abs(ecart) < 1e-3 ? angle : c.rotation.y + ecart * k;
    // L'ombre rapetisse un peu quand l'objet monte (il s'éloigne du sol).
    if (ombreSol.current) ombreSol.current.scale.setScalar(1 - c.position.y * 0.9);
  });

  return (
    <group ref={racine} name={nom ?? `objet-${objet}`} userData={{ ...donnees, objet }}>
      <group ref={ombreSol} rotation={[0, angle, 0]}>
        {sol ??
          (ombre && (
            <OmbreDouce
              c={palette.lumiere.ombre}
              s={ombre}
              opacite={leve ? opaciteOmbre * 0.8 : opaciteOmbre}
            />
          ))}
      </group>
      <group ref={corps} name={nom === undefined ? '' : `objet-${objet}`}>
        {children}
      </group>
      {fixe !== undefined && <group ref={fixeRef}>{fixe}</group>}
    </group>
  );
}

/**
 * Foin, gamelle et biberon (modèles Meshy, formes en code en secours), chacun sur sa case. La
 * botte de foin est petite et basse : elle tient dans une case. Seuls les objets présents sont
 * dessinés (la mangeoire achetée remplace le foin et la gamelle, l'abreuvoir le biberon).
 */
export function ObjetsRepas({
  palette,
  placement,
  deplacement,
  mouvementReduit,
}: {
  palette: Palette;
  placement: PlacementEnScene;
  deplacement?: DeplacementEnScene | null | undefined;
  mouvementReduit?: boolean | undefined;
}): JSX.Element {
  const commun = { palette, placement, deplacement, mouvementReduit };
  const la = (id: ObjetId) => placement.presents.includes(id);
  return (
    <group name="objets-repas">
      {la('foin') && (
        <ObjetPose objet="foin" ombre={[0.95, 0.85]} {...commun}>
          <group rotation={[0, Math.PI / 4, 0]} scale={[1, 0.85, 1]}>
            <Modele
              nom="foin"
              taille={0.68}
              ombre={false}
              secours={<FoinCode palette={palette} />}
            />
          </group>
        </ObjetPose>
      )}
      {la('gamelle') && (
        <ObjetPose objet="gamelle" ombre={[0.9, 0.9]} {...commun}>
          <Modele
            nom="gamelle"
            taille={0.72}
            ombre={false}
            secours={<GamelleCode palette={palette} />}
          />
        </ObjetPose>
      )}
      {la('biberon') && (
        <ObjetPose objet="biberon" ombre={[0.7, 0.7]} {...commun}>
          <Modele
            nom="biberon"
            taille={0.85}
            axe="y"
            ombre={false}
            secours={<BiberonCode palette={palette} />}
          />
        </ObjetPose>
      )}
    </group>
  );
}

/** Dalle de surbrillance : coussin de feutrine plat aux coins bien ronds, un peu plus petit que la case. */
const GEO_DALLE = boite(0.86, 0.05, 0.86, 0.025, 4);
/** Au-dessus des dalles d'herbe les plus hautes (0,015) et des ombres douces (0,03). */
const Y_DALLE = 0.05;
/** Assez de dalles pour toute la grille de la plus grande ferme (14 × 14). */
const MAX_DALLES = Math.max(...TAILLES_FERME) ** 2;

const materiaux = new Map<string, MeshStandardMaterial>();
/** Feutrine translucide et douce, qui luit un peu (un seul matériau par couleur et opacité). */
function matDalle(couleur: string, opacite: number): MeshStandardMaterial {
  const cle = `${couleur}|${opacite}`;
  let m = materiaux.get(cle);
  if (!m) {
    m = new MeshStandardMaterial({
      color: couleur,
      emissive: couleur,
      emissiveIntensity: 0.35,
      roughness: 0.95,
      metalness: 0,
      transparent: true,
      opacity: opacite,
      depthWrite: false,
    });
    materiaux.set(cle, m);
  }
  return m;
}

const AUCUN = new Object3D();

/** Anneau lumineux (feutrine crème qui luit) : un tore plat, rayon 1, rendu à la taille voulue. */
const GEO_ANNEAU = new TorusGeometry(1, 0.06, 10, 48);

/**
 * Appui long : sous l'objet soulevé avec ses boutons, un anneau lumineux posé au sol, qui
 * entoure toute son emprise (`cibles` : centres des cases qu'il occupe).
 */
function AnneauSol({
  palette,
  cibles,
}: {
  palette: Palette;
  cibles: ReadonlyArray<readonly [number, number]>;
}): JSX.Element | null {
  if (cibles.length === 0) return null;
  const xs = cibles.map(([x]) => x);
  const zs = cibles.map(([, z]) => z);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const rx = (Math.max(...xs) - Math.min(...xs) + 1) * 0.52;
  const rz = (Math.max(...zs) - Math.min(...zs) + 1) * 0.52;
  return (
    <group name="anneau-objet" position={[cx, Y_DALLE, cz]}>
      <mesh
        geometry={GEO_ANNEAU}
        material={matDalle(palette.placement.anneau, 0.95)}
        rotation={[-Math.PI / 2, 0, 0]}
        scale={[rx, rz, 1]}
        renderOrder={1}
        raycast={() => null}
      />
      <mesh
        geometry={GEO_DALLE}
        material={matDalle(palette.placement.visee, 0.35)}
        scale={[(rx * 2) / 0.86, 1, (rz * 2) / 0.86]}
        renderOrder={1}
        raycast={() => null}
      />
    </group>
  );
}

/**
 * Pendant un déplacement : les cases où l'objet peut aller avec sa rotation s'allument en vert
 * menthe doux (dalles de feutrine translucides, une seule géométrie instanciée), les cases visées
 * en menthe plus franc si la pose est acceptée, ou en rouge doux si elle est refusée (quelle que
 * soit la raison : hors, occupé, accès bouché). Rien sur les autres cases.
 */
export function Surbrillance({
  palette,
  deplacement,
}: {
  palette: Palette;
  deplacement: DeplacementEnScene | null | undefined;
}): JSX.Element | null {
  const libres = useRef<InstancedMesh>(null);
  const visees = useRef<InstancedMesh>(null);
  const p = palette.placement;
  const taille = useTaille();

  // Cases de toutes les emprises possibles (une case peut servir à plusieurs coins) et cases visées.
  const { cases, cibles } = useMemo(() => {
    if (!deplacement) return { cases: [], cibles: [] };
    const vues = new Map<string, readonly [number, number]>();
    const { objet, rotation } = deplacement;
    for (const coin of deplacement.possibles) {
      for (const c of casesObjet(objet, { i: coin.i, j: coin.j, rotation })) {
        vues.set(`${c.i},${c.j}`, centreCase(c, taille));
      }
    }
    const visees = deplacement.coin
      ? casesObjet(objet, { i: deplacement.coin.i, j: deplacement.coin.j, rotation })
      : [];
    for (const c of visees) vues.delete(`${c.i},${c.j}`);
    return { cases: [...vues.values()], cibles: visees.map((c) => centreCase(c, taille)) };
  }, [deplacement, taille]);

  useLayoutEffect(() => {
    for (const [ref, liste] of [
      [libres, cases],
      [visees, cibles],
    ] as const) {
      const m = ref.current;
      if (!m) continue;
      liste.slice(0, MAX_DALLES).forEach(([x, z], k) => {
        AUCUN.position.set(x, Y_DALLE, z);
        AUCUN.updateMatrix();
        m.setMatrixAt(k, AUCUN.matrix);
      });
      m.count = Math.min(liste.length, MAX_DALLES);
      m.instanceMatrix.needsUpdate = true;
    }
  }, [cases, cibles]);

  if (!deplacement) return null;
  if (deplacement.anneau) return <AnneauSol palette={palette} cibles={cibles} />;
  return (
    <group name="surbrillance-placement">
      <instancedMesh
        ref={libres}
        args={[GEO_DALLE, undefined, MAX_DALLES]}
        material={matDalle(p.libre, 0.75)}
        renderOrder={1}
        raycast={() => null}
      />
      <instancedMesh
        ref={visees}
        args={[GEO_DALLE, undefined, MAX_DALLES]}
        material={matDalle(deplacement.valide ? p.visee : p.refus, 0.85)}
        renderOrder={1}
        raycast={() => null}
      />
    </group>
  );
}
