/**
 * Le Mont Givre (J7, rendu NEIGE-B1 choisi par Fabio) : l'île de la Neige, une scène à part (une
 * seule île affichée à la fois), même caméra et même look feutrine que la ferme. Tuiles de neige
 * et de glace sans joint, mare gelée, petit bois de sapins, igloo, rochers, grotte de glace
 * (Poupi attend devant quand elle est ouverte), la petite place au cristal rose pour rentrer, les Givre
 * sauvages qui se promènent timidement, quelques flocons qui tombent, ciel lavande et rose.
 *
 * À poser dans le même `<Canvas>` que la Prairie (caméra en perspective, `Cadrage` de
 * l'interface) : la vue de départ est la même, l'île a la même taille. Les toucher appellent les
 * fonctions données ; l'interface ouvre ses menus (même menu en cercle que les cochons d'Inde :
 * `immobileId` et `onPositionEcran` comme dans la Prairie).
 *
 * Lumière : le décor ne porte pas d'ombre en direct (style-foliii, « Éléments du monde ») ;
 * seuls les cochons d'Inde (Givre, Poupi) ont la leur.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import {
  CanvasTexture,
  CapsuleGeometry,
  Color,
  Object3D,
  SRGBColorSpace,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type Group,
  type InstancedMesh,
  type Mesh,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { HumeurGivreId } from '@foliii/content';
import { CameraLibre } from './CameraLibre';
import { Ciel } from './Ciel';
import { CochonModele } from './CochonModele';
import {
  ECHELLE_COCHON,
  HAUT_COCHON,
  SEUIL_GLISSE,
  poseJoie,
  type PositionEcran,
} from './CochonPromeneur';
import { EPAISSEUR_TUILE, GEO_TUILE, materiauDesTuiles } from './Decor';
import { GrotteNeige, IglooNeige, MareGelee, RocherNeige, SapinNeige } from './DecorNeige';
import { echelleVolume } from './etirement';
import { Fige } from './Fige';
import {
  CASES_GIVRE,
  GROTTE,
  IGLOO,
  ILE_GIVRE,
  MARE,
  RAYON_MARE,
  ROCHERS,
  SAPINS,
  centreBrique,
  centreCase,
  flocons,
  genreGivre,
  hauteurFlocon,
  maisonGivre,
  posePoupi,
  prochaineCible,
  PROMENADE,
} from './montGivrePlan';
import { GEO, MAT_INVISIBLE, OmbreDouce, mat, matLumineux } from './partage';
import { PALETTES, type Palette } from './palettes';
import { Foret } from './Foret';
import { PortailMonde, PreSansFin } from './Horizon';
import { portailSur } from './horizonPlan';
import { Soleil } from './Prairie';
import { GestionQualite } from './Qualite';
import { RenduMaquette } from './RenduMaquette';
import { avancerTemps } from './tempsContinu';
import { couleurTuile } from './tuiles';
import { tropPres, type Position, type Positions } from './voisins';

/**
 * Un Givre sauvage dans la scène : `VueGivre` de @foliii/game-core (`etatNeige(ferme, t).givre`),
 * ou seulement ce que la scène en lit. Son `id` est la graine de sa robe.
 */
export interface GivreEnScene {
  id: string;
  humeur: HumeurGivreId;
  /** Flocons de confiance gagnés, et taille de la jauge. */
  confiance: number;
  flocons: number;
  /** Jauge pleine : il sautille de joie de temps en temps. */
  pleine: boolean;
}

/** Poupi au Mont Givre : `VuePoupi` (`etatNeige(ferme, t).poupi`), ou ce que la scène en lit. */
export interface PoupiEnScene {
  /** `cache` : mur de glace ; `grotteOuverte` : il dépasse le nez ; `retrouve` : grotte vide. */
  etat: 'cache' | 'grotteOuverte' | 'retrouve';
  confiance?: number | undefined;
  flocons?: number | undefined;
}

/** Id de Poupi pour la sélection, le suivi de la caméra et `onPositionEcran`. */
export const ID_POUPI = 'poupi';

export interface MontGivreProps {
  /** Les Givre de l'île, dans l'ordre de leurs places (NEIGE.givreSurIle). */
  givres: readonly GivreEnScene[];
  poupi: PoupiEnScene;
  /** Givre (son id) ou Poupi (`ID_POUPI`) choisi : anneau doré à ses pieds. */
  selectionId?: string | null | undefined;
  /** Menu ouvert sur ce Givre (ou Poupi) : il s'arrête, regarde la caméra, la vue le centre. */
  immobileId?: string | null | undefined;
  /** Position à l'écran du haut de la tête de `immobileId` (comme dans la Prairie). */
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
  /** Appui sur un Givre sauvage. */
  onToucherGivre?: ((id: string) => void) | undefined;
  /** Appui sur Poupi (grotte ouverte). */
  onToucherPoupi?: (() => void) | undefined;
  /** Appui sur la grotte de glace (fermée, ou vide après le départ de Poupi). */
  onToucherGrotte?: (() => void) | undefined;
  /** Appui sur la place du retour (rentrer à la ferme). */
  onToucherPorte?: (() => void) | undefined;
  /** Appui ailleurs (neige, décor) : fermer le menu. Un glissé ne touche rien. */
  onAutre?: (() => void) | undefined;
  /** Change de valeur → la caméra revient doucement à la vue de départ. */
  recentrer?: number | undefined;
  /** Réduction des mouvements : flocons immobiles, pas de sauts ni de frissons. */
  mouvementReduit?: boolean | undefined;
}

const PALETTE: Palette = PALETTES.neige;
const SANS_DECALAGE = { x: 0, z: 0 } as const;
/** Les sapins du Mont Givre, dodus comme sur le rendu B1 (le feuillage déborde un peu de sa case). */
const TAILLE_SAPIN = 1.2;
/** Nombre de petits flocons qui tombent (léger : une seule instance). */
const NB_FLOCONS = 36;
/** Zone d'appui d'un cochon d'Inde (rayon), comme dans la Prairie. */
const RAYON_APPUI = 0.6 * ECHELLE_COCHON;
const TAILLE_SOL_APPUI = 200;
const SEUIL_POSITION = 0.5;

/** Les toucher : un glissé (la vue tourne) ne touche rien. */
export function toucher(f: (() => void) | undefined) {
  return (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    f?.();
  };
}

/** Le Mont Givre (voir l'en-tête du fichier). */
export function MontGivre({
  givres,
  poupi,
  selectionId = null,
  immobileId = null,
  onPositionEcran,
  onToucherGivre,
  onToucherPoupi,
  onToucherGrotte,
  onToucherPorte,
  onAutre,
  recentrer,
  mouvementReduit = false,
}: MontGivreProps): JSX.Element {
  const palette = PALETTE;
  const positions = useRef<Positions>(new Map());
  const grotte = centreBrique(GROTTE);
  return (
    <GestionQualite>
      <CameraLibre
        recul={1}
        recentrer={recentrer}
        mouvementReduit={mouvementReduit}
        suivi={{ id: immobileId, positions }}
        bornes={ILE_GIVRE}
        decalage={SANS_DECALAGE}
      />
      <Ciel palette={palette} />
      <RenduMaquette palette={palette} />
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.5]} />
      <Soleil palette={palette} ile={ILE_GIVRE} decalage={SANS_DECALAGE} />
      <SolGivre palette={palette} />
      <Fige>
        <DecorFixe palette={palette} />
      </Fige>
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[TAILLE_SOL_APPUI, 0.01, TAILLE_SOL_APPUI]}
        position={[0, -0.02, 0]}
        onClick={toucher(onAutre)}
      />
      <group
        name="grotte-de-glace"
        position={[grotte[0], 0, grotte[1]]}
        rotation={[0, GROTTE.angle, 0]}
        onClick={toucher(onToucherGrotte ?? onAutre)}
      >
        <GrotteNeige palette={palette} ouverte={poupi.etat !== 'cache'} />
        <mesh
          name="zone-grotte"
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          scale={[2.1, 1.8, 2]}
          position={[0, 0.9, 0]}
        />
      </group>
      {/* Comme à la ferme (25 décembre 2026) : un sol de neige sans fin, une forêt de sapins qui
          se perd dans la brume, et le portail en pierre du retour, avec son panneau. */}
      <PreSansFin
        ile={ILE_GIVRE}
        teintes={palette.sol.tuiles.neige}
        brume={palette.ambiance.brume}
      />
      <Foret palette={palette} ile={ILE_GIVRE} monde="neige" />
      <PortailMonde
        palette={palette}
        p={{ id: 'ferme', bord: 'fond', ...portailSur(ILE_GIVRE, 'fond') }}
        ouvert
        niveau={null}
        onToucher={onToucherPorte ?? onAutre}
        onAutre={onAutre}
        mouvementReduit={mouvementReduit}
      />
      {givres.map((g, k) => (
        <GivreSauvage
          key={g.id}
          givre={g}
          place={k}
          palette={palette}
          selectionne={g.id === selectionId}
          immobile={g.id === immobileId}
          onToucher={onToucherGivre}
          onPositionEcran={onPositionEcran}
          positions={positions}
          mouvementReduit={mouvementReduit}
        />
      ))}
      {poupi.etat === 'grotteOuverte' && (
        <PoupiGrotte
          poupi={poupi}
          palette={palette}
          selectionne={selectionId === ID_POUPI}
          immobile={immobileId === ID_POUPI}
          onToucher={onToucherPoupi}
          onPositionEcran={onPositionEcran}
          positions={positions}
          mouvementReduit={mouvementReduit}
        />
      )}
      <Flocons palette={palette} immobile={mouvementReduit} />
      <GrosFlocons palette={palette} immobile={mouvementReduit} />
    </GestionQualite>
  );
}

/** Tuiles de neige et de glace (damier très doux, sans joint) en un seul appel de dessin. */
function SolGivre({ palette }: { palette: Palette }) {
  const ref = useRef<InstancedMesh>(null);
  const n = CASES_GIVRE;
  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const o = new Object3D();
    const c = new Color();
    let k = 0;
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        const [x, z] = centreCase(i, j);
        o.position.set(x, -EPAISSEUR_TUILE / 2, z);
        o.updateMatrix();
        tuiles.setMatrixAt(k, o.matrix);
        tuiles.setColorAt(k, c.set(couleurTuile(palette, genreGivre(i, j), x, z)));
        k++;
      }
    }
    tuiles.instanceMatrix.needsUpdate = true;
    if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;
  }, [palette, n]);
  return <instancedMesh ref={ref} args={[GEO_TUILE, materiauDesTuiles(), n * n]} receiveShadow />;
}

/** Tout le décor qui ne bouge jamais (fusionné par `Fige`). */
function DecorFixe({ palette }: { palette: Palette }) {
  const mare = centreBrique(MARE);
  const igloo = centreBrique(IGLOO);
  return (
    <group>
      <group position={[mare[0], 0, mare[1]]}>
        <MareGelee
          palette={palette}
          largeur={MARE.largeur}
          profondeur={MARE.profondeur}
          rayon={RAYON_MARE}
        />
      </group>
      {SAPINS.map((s) => {
        const [x, z] = centreCase(s.i, s.j);
        return (
          <group key={`${s.i},${s.j}`} position={[x, 0, z]} rotation={[0, s.tour, 0]}>
            <SapinNeige palette={palette} taille={s.taille * TAILLE_SAPIN} />
          </group>
        );
      })}
      {ROCHERS.map((r) => {
        const [x, z] = centreCase(r.i, r.j);
        return (
          <group key={`${r.i},${r.j}`} position={[x, 0, z]} rotation={[0, r.tour, 0]}>
            <RocherNeige palette={palette} taille={r.taille} />
          </group>
        );
      })}
      <group position={[igloo[0], 0, igloo[1]]} rotation={[0, IGLOO.angle, 0]}>
        <IglooNeige palette={palette} />
      </group>
    </group>
  );
}

/** Petits flocons qui tombent doucement (une seule instance, quelques dizaines de billes). */
export function Flocons({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const ref = useRef<InstancedMesh>(null);
  const liste = useMemo(() => flocons(NB_FLOCONS), []);
  const o = useMemo(() => new Object3D(), []);
  const temps = useRef(0);
  useFrame((_, delta) => {
    const m = ref.current;
    if (!m) return;
    if (!immobile) temps.current = avancerTemps(temps.current, delta);
    const t = temps.current;
    liste.forEach((f, k) => {
      const y = hauteurFlocon(f, t);
      o.position.set(f.x + Math.sin(t * 0.7 + f.phase) * f.derive, y, f.z);
      o.scale.setScalar(f.taille);
      o.updateMatrix();
      m.setMatrixAt(k, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh
      ref={ref}
      args={[GEO.bille, matLumineux(palette.neige.flocon), NB_FLOCONS]}
      frustumCulled={false}
    />
  );
}

/** Gros flocon de feutrine (six branches rondes et un cœur), pour le ciel. */
function geoGrosFlocon(): BufferGeometry {
  const morceaux: BufferGeometry[] = [new SphereGeometry(0.27, 18, 12)];
  for (let k = 0; k < 6; k++) {
    morceaux.push(
      new CapsuleGeometry(0.15, 0.3, 6, 12).translate(0, 0.38, 0).rotateZ((k * Math.PI) / 3),
    );
  }
  return mergeGeometries(morceaux) ?? new SphereGeometry(0.3);
}
const GEO_GROS_FLOCON = geoGrosFlocon();

/** Gros flocons qui flottent haut dans le ciel, au-dessus du fond de l'île (rendu B1). */
const GROS_FLOCONS: ReadonlyArray<readonly [number, number, number, number]> = [
  [-3.5, 6.2, -4.5, 0.9],
  [1.5, 7.4, -5.5, 0.7],
  [-6.5, 4.6, 0.5, 0.6],
  [5.5, 5.6, -3.0, 0.75],
  [-1.0, 8.2, -2.0, 0.55],
];

function GrosFlocons({ palette, immobile }: { palette: Palette; immobile: boolean }) {
  const refs = useRef<Array<Mesh | null>>([]);
  const n = palette.neige;
  useFrame(({ clock, camera }) => {
    const t = immobile ? 0 : clock.elapsedTime;
    refs.current.forEach((m, k) => {
      if (!m) return;
      const [x, y, z] = GROS_FLOCONS[k]!;
      m.position.set(x, y + Math.sin(t * 0.6 + k * 1.7) * 0.25, z);
      // Toujours de face (comme des peluches accrochées dans le ciel), qui tournent un peu.
      m.quaternion.copy(camera.quaternion);
      m.rotateZ(t * 0.15 + k);
    });
  });
  return (
    <>
      {GROS_FLOCONS.map(([, , , s], k) => (
        <mesh
          key={k}
          ref={(m) => {
            refs.current[k] = m;
          }}
          geometry={GEO_GROS_FLOCON}
          material={matLumineux(n.neige)}
          scale={[s, s, s * 0.7]}
        />
      ))}
    </>
  );
}

const texturesJauge = new Map<string, CanvasTexture>();

/** Jauge de confiance : pilule crème, `max` flocons, les `n` premiers en bleu. */
function textureJauge(palette: Palette, n: number, max: number): CanvasTexture {
  const j = palette.neige;
  const m = palette.marche;
  const cle = [n, max, j.jauge, j.jaugeVide, m.bulle, m.trait].join('|');
  const deja = texturesJauge.get(cle);
  if (deja) return deja;
  const pas = 44;
  const l = pas * max + 28;
  const h = 60;
  const toile = document.createElement('canvas');
  toile.width = l;
  toile.height = h;
  const ctx = toile.getContext('2d');
  if (ctx) {
    ctx.fillStyle = m.bulleBord;
    ctx.beginPath();
    ctx.roundRect(1, 1, l - 2, h - 2, h / 2);
    ctx.fill();
    ctx.fillStyle = m.bulle;
    ctx.beginPath();
    ctx.roundRect(5, 5, l - 10, h - 10, h / 2 - 4);
    ctx.fill();
    ctx.lineCap = 'round';
    for (let k = 0; k < max; k++) {
      const cx = 14 + pas / 2 + k * pas;
      const cy = h / 2;
      ctx.strokeStyle = k < n ? j.jauge : j.jaugeVide;
      ctx.lineWidth = 5;
      for (let b = 0; b < 3; b++) {
        const a = (b * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(cx - Math.cos(a) * 14, cy - Math.sin(a) * 14);
        ctx.lineTo(cx + Math.cos(a) * 14, cy + Math.sin(a) * 14);
        ctx.stroke();
      }
    }
  }
  const t = new CanvasTexture(toile);
  t.colorSpace = SRGBColorSpace;
  texturesJauge.set(cle, t);
  return t;
}

/** Jauge de flocons au-dessus de la tête (visible dès le premier flocon gagné). */
function Jauge({ palette, n, max }: { palette: Palette; n: number; max: number }) {
  const map = textureJauge(palette, Math.max(0, Math.min(n, max)), max);
  const largeur = 0.27 * max + 0.17;
  return (
    <sprite position={[0, HAUT_COCHON + 0.3, 0]} scale={[largeur, 0.36, 1]} renderOrder={10}>
      <spriteMaterial map={map} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

/** Ce qui suit un cochon d'Inde de l'île à l'écran (menu ouvert sur lui). */
export function useSuiviEcran(
  id: string,
  immobile: boolean,
  onPositionEcran: MontGivreProps['onPositionEcran'],
) {
  const point = useRef(new Vector3());
  const derniere = useRef({ x: Number.NaN, y: Number.NaN, visible: false });
  useEffect(() => {
    if (immobile) derniere.current.x = Number.NaN;
  }, [immobile]);
  return (
    camera: Parameters<Vector3['project']>[0],
    size: { width: number; height: number },
    x: number,
    z: number,
  ) => {
    if (!immobile || !onPositionEcran) return;
    const v = point.current.set(x, HAUT_COCHON, z).project(camera);
    const sx = ((v.x + 1) / 2) * size.width;
    const sy = ((1 - v.y) / 2) * size.height;
    const visible =
      v.z >= -1 && v.z <= 1 && sx >= 0 && sx <= size.width && sy >= 0 && sy <= size.height;
    const d = derniere.current;
    if (
      Number.isNaN(d.x) ||
      visible !== d.visible ||
      Math.abs(sx - d.x) > SEUIL_POSITION ||
      Math.abs(sy - d.y) > SEUIL_POSITION
    ) {
      d.x = sx;
      d.y = sy;
      d.visible = visible;
      onPositionEcran(id, { x: sx, y: sy, visible });
    }
  };
}

/** Écart d'angle le plus court (radians). */
export function ecartAngle(de: number, vers: number): number {
  return Math.atan2(Math.sin(vers - de), Math.cos(vers - de));
}

/** Sa place dans la carte partagée des positions (suivi de la caméra, distances). */
export function usePosition(
  id: string,
  positions: { current: Positions },
  moi: { current: Position },
) {
  useEffect(() => {
    const carte = positions.current;
    carte.set(id, moi.current);
    return () => {
      carte.delete(id);
    };
  }, [id, positions, moi]);
}

interface PropsCochonIle {
  palette: Palette;
  selectionne: boolean;
  immobile: boolean;
  onPositionEcran: MontGivreProps['onPositionEcran'];
  positions: { current: Positions };
  mouvementReduit: boolean;
}

/**
 * Un Givre sauvage : le cochon d'Inde de la ferme (popcorn.glb) recoloré en Givre (graine = son
 * id), qui se promène timidement autour de sa place. Sa posture trahit son caractère (HUMEURS de
 * @foliii/content) : le timide reste tassé près d'un sapin et frissonne, le curieux penche la
 * tête et fait de petits bonds sur place, le gourmand renifle le sol. Jauge pleine : petits
 * sauts de joie.
 */
function GivreSauvage({
  givre,
  place,
  palette,
  selectionne,
  immobile,
  onToucher,
  onPositionEcran,
  positions,
  mouvementReduit,
}: PropsCochonIle & {
  givre: GivreEnScene;
  place: number;
  onToucher: MontGivreProps['onToucherGivre'];
}) {
  const { id, humeur, pleine } = givre;
  const maison = maisonGivre(humeur, place);
  const moi = useRef<Position>({ x: maison[0], z: maison[1], taille: 1 });
  usePosition(id, positions, moi);
  const racine = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const anneau = useRef<Mesh>(null);
  const temps = useRef(0);
  const etat = useRef({
    x: maison[0],
    z: maison[1],
    cible: maison as readonly [number, number],
    marche: false,
    attente: 0.5 + place * 0.7,
    angle: 0.8 + place * 1.9,
  });
  const suivre = useSuiviEcran(id, immobile, onPositionEcran);
  const reglage = PROMENADE[humeur];

  useFrame(({ camera, size }, delta) => {
    temps.current = avancerTemps(temps.current, delta);
    const t = temps.current + place * 3.1;
    const dt = Math.min(delta, 0.1);
    const e = etat.current;
    if (immobile) {
      // Menu ouvert : il s'arrête et regarde la caméra.
      e.marche = false;
      e.attente = Math.max(e.attente, 1);
      const d = camera.getWorldDirection(new Vector3());
      const ecart = ecartAngle(e.angle, Math.atan2(-d.x, -d.z));
      e.angle += mouvementReduit ? ecart : ecart * Math.min(1, dt * 6);
    } else if (!e.marche) {
      e.attente -= dt;
      if (e.attente <= 0) {
        e.cible = prochaineCible(humeur, maison, [e.x, e.z], Math.random);
        e.marche = e.cible[0] !== e.x || e.cible[1] !== e.z;
        if (!e.marche) e.attente = 1;
      }
    } else {
      const dx = e.cible[0] - e.x;
      const dz = e.cible[1] - e.z;
      const distance = Math.hypot(dx, dz);
      const [p0, p1] = reglage.pause;
      if (distance < 0.05) {
        e.marche = false;
        e.attente = (p0 + Math.random() * (p1 - p0)) * (mouvementReduit ? 3 : 1);
      } else {
        const pas = Math.min(distance, reglage.vitesse * dt);
        const nx = e.x + (dx / distance) * pas;
        const nz = e.z + (dz / distance) * pas;
        if (tropPres(positions.current, moi.current, nx, nz)) {
          // Un copain sur le chemin : il s'arrête poliment et repart ailleurs.
          e.marche = false;
          e.attente = 0.4 + Math.random() * 0.8;
        } else {
          e.x = nx;
          e.z = nz;
        }
        const ecart = ecartAngle(e.angle, Math.atan2(dx, dz));
        e.angle += ecart * Math.min(1, dt * 7);
      }
    }
    moi.current.x = e.x;
    moi.current.z = e.z;

    // Posture selon le caractère (jamais en mouvement réduit).
    const calme = mouvementReduit;
    let tasse = 1;
    let roulis = 0;
    let tangage = 0;
    let bond = 0;
    let tour = 0;
    if (!calme && !e.marche) {
      if (humeur === 'timide') {
        tasse = 0.9;
        // Petit frisson de temps en temps.
        const cycle = t % 3.4;
        if (cycle < 0.45) roulis = Math.sin(cycle * 55) * 0.045;
      } else if (humeur === 'curieux') {
        roulis = Math.sin(t * 1.1) * 0.15;
        const cycle = t % 2.6;
        if (cycle < 0.36) bond = Math.sin((cycle / 0.36) * Math.PI) * 0.14;
      } else {
        // Gourmand : il renifle le sol, par petites séries.
        if (Math.sin(t * 0.9) > 0) tangage = 0.12 + Math.sin(t * 17) * 0.05;
      }
      if (pleine && !immobile) {
        const j = poseJoie((t % 3.2) / 1.3);
        bond = Math.max(bond, j.hauteur * 0.8);
        tour = j.tour;
      }
    }
    if (humeur === 'timide' && !calme) tasse = Math.min(tasse, 0.94);
    const respire = calme ? 1 : 1 + Math.sin(t * 3) * 0.025;
    const appui = e.marche && !calme ? Math.abs(Math.sin(t * 11)) : 1;
    const ey = tasse * respire * (0.96 + 0.04 * appui);
    const ex = echelleVolume(ey);
    if (racine.current) racine.current.position.set(e.x, 0, e.z);
    if (modele.current) {
      modele.current.position.y = bond * ECHELLE_COCHON + (e.marche && !calme ? appui * 0.05 : 0);
      modele.current.rotation.order = 'YXZ';
      modele.current.rotation.y = e.angle + tour;
      modele.current.rotation.x = tangage;
      modele.current.rotation.z = roulis + (e.marche && !calme ? Math.sin(t * 11) * 0.04 : 0);
      modele.current.scale.set(ECHELLE_COCHON * ex, ECHELLE_COCHON * ey, ECHELLE_COCHON * ex);
    }
    if (anneau.current) anneau.current.scale.setScalar(calme ? 1 : 1 + Math.sin(t * 4) * 0.06);
    suivre(camera, size, e.x, e.z);
  });

  return (
    <group
      ref={racine}
      name={`givre-${id}`}
      position={[maison[0], 0, maison[1]]}
      onClick={toucher(onToucher ? () => onToucher(id) : undefined)}
    >
      <mesh
        geometry={GEO.cylindre}
        material={MAT_INVISIBLE}
        scale={[RAYON_APPUI * 2, HAUT_COCHON + 0.3, RAYON_APPUI * 2]}
        position={[0, (HAUT_COCHON + 0.3) / 2, 0]}
      />
      {selectionne && (
        <mesh
          ref={anneau}
          geometry={GEO.anneau}
          material={mat(palette.selection)}
          position={[0, 0.04, 0]}
        />
      )}
      <OmbreDouce c={palette.lumiere.ombre} s={[1.25 * ECHELLE_COCHON, 1.4 * ECHELLE_COCHON]} />
      <group ref={modele}>
        <CochonModele graine={id} type="givre" nom={`givre-${id}`} palette={palette} />
      </group>
      {givre.confiance > 0 && <Jauge palette={palette} n={givre.confiance} max={givre.flocons} />}
    </group>
  );
}

/**
 * Poupi dans la grotte ouverte : il dépasse le nez de l'entrée, regarde à droite et à gauche,
 * respire, et avance un tout petit peu de temps en temps (rendu B1).
 */
function PoupiGrotte({
  poupi,
  palette,
  selectionne,
  immobile,
  onToucher,
  onPositionEcran,
  positions,
  mouvementReduit,
}: PropsCochonIle & { poupi: PoupiEnScene; onToucher: MontGivreProps['onToucherPoupi'] }) {
  const pose = posePoupi();
  const moi = useRef<Position>({ x: pose.x, z: pose.z, taille: 1 });
  usePosition(ID_POUPI, positions, moi);
  const modele = useRef<Group>(null);
  const temps = useRef(0);
  const angle = useRef(pose.angle);
  const suivre = useSuiviEcran(ID_POUPI, immobile, onPositionEcran);
  const [debut] = useState(() => Math.random() * 10);
  useFrame(({ camera, size }, delta) => {
    temps.current = avancerTemps(temps.current, delta);
    const t = temps.current + debut;
    const dt = Math.min(delta, 0.1);
    let vise = pose.angle;
    if (immobile) {
      const d = camera.getWorldDirection(new Vector3());
      vise = Math.atan2(-d.x, -d.z);
    } else if (!mouvementReduit) {
      vise = pose.angle + Math.sin(t * 0.5) * 0.45;
    }
    angle.current += ecartAngle(angle.current, vise) * (mouvementReduit ? 1 : Math.min(1, dt * 3));
    // Il avance le nez un peu, puis recule vers sa grotte.
    const avance = mouvementReduit ? 0 : Math.max(0, Math.sin(t * 0.35)) * 0.14;
    const respire = mouvementReduit ? 1 : 1 + Math.sin(t * 2.6) * 0.025;
    const ex = echelleVolume(respire);
    if (modele.current) {
      modele.current.position.set(0, 0, avance);
      modele.current.rotation.y = angle.current;
      modele.current.scale.set(ECHELLE_COCHON * ex, ECHELLE_COCHON * respire, ECHELLE_COCHON * ex);
    }
    suivre(camera, size, pose.x, pose.z);
  });
  return (
    <group name="poupi" position={[pose.x, 0, pose.z]} onClick={toucher(onToucher)}>
      <mesh
        geometry={GEO.cylindre}
        material={MAT_INVISIBLE}
        scale={[RAYON_APPUI * 2, HAUT_COCHON + 0.3, RAYON_APPUI * 2]}
        position={[0, (HAUT_COCHON + 0.3) / 2, 0]}
      />
      {selectionne && (
        <mesh geometry={GEO.anneau} material={mat(palette.selection)} position={[0, 0.04, 0]} />
      )}
      <group ref={modele}>
        <CochonModele graine="poupi" type="poupi" nom="poupi" palette={palette} />
      </group>
      <OmbreDouce c={palette.lumiere.ombre} s={[1.5, 1.6]} opacite={0.4} />
      {(poupi.confiance ?? 0) > 0 && (
        <Jauge palette={palette} n={poupi.confiance ?? 0} max={poupi.flocons ?? 7} />
      )}
    </group>
  );
}
