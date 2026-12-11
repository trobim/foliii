import { useEffect, useRef, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { VISAGES } from '@foliii/content';
import { Vector3, type Group, type Mesh, type Sprite, type SpriteMaterial } from 'three';
import { BarreSante, PX, PX_CENTRE_VISAGE, unitesParPixel } from './BarreSante';
import { CochonLowPoly } from './CochonLowPoly';
import { GEO, MAT_INVISIBLE, mat, textureEmoji } from './partage';
import type { Palette } from './palettes';
import { ECART, ENCLOS, MARGE_ENCLOS } from './plan';
import type { CochonEnScene } from './Prairie';

/** Une position partagée : chaque cochon d'Inde garde le même objet et le modifie. */
export interface Position {
  x: number;
  z: number;
}

/** Positions de tous les cochons d'Inde, partagées pour ne jamais se chevaucher. */
export type Positions = Map<string, Position>;

interface Props {
  cochon: CochonEnScene;
  index: number;
  /** Point de départ, distinct pour chaque cochon d'Inde (voir `departs` dans plan.ts). */
  depart: readonly [number, number];
  palette: Palette;
  selectionne: boolean;
  onSelection: (id: string) => void;
  positions: RefObject<Positions>;
  mouvementReduit: boolean;
  /** Menu ouvert sur ce cochon d'Inde : il s'arrête et se tourne vers la caméra. */
  immobile: boolean;
  /** Position à l'écran du haut de la tête (seulement quand `immobile`). */
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
}

/** Position à l'écran, en pixels CSS relatifs au canvas. */
export interface PositionEcran {
  x: number;
  y: number;
  visible: boolean;
}

interface Etat {
  x: number;
  z: number;
  cibleX: number;
  cibleZ: number;
  marche: boolean;
  attente: number;
  angle: number;
}

const VITESSE = 0.75; // unités par seconde : une promenade tranquille
const RALENTI_SELECTION = 0.5; // le cochon d'Inde choisi marche moitié moins vite
const PAUSES_REDUITES = 3; // mouvement réduit : pauses trois fois plus longues
const DUREE_SAUT = 0.6;
const DUREE_EMOJI = 1.4;
const DUREE_EMOJI_IMMOBILE = 1;
export const HAUT_COCHON = 0.92; // la barre et le visage flottent juste au-dessus de la tête (et des épis)
const TAILLE_VISAGE_DEPART = 0.8;
const TAILLE_EMOJI = 0.75;
/** Zone d'appui invisible : un cylindre qui couvre le cochon d'Inde et sa bulle. */
// Au plus ECART / 2 : la zone d'un cochon ne doit pas couvrir celui qui est derrière.
const RAYON_APPUI = 0.8;
/** Au-delà de ce déplacement (px) entre l'appui et le relâché, c'est un glissé : on tourne. */
export const SEUIL_GLISSE = 10;
/** Seuil de changement (px) pour signaler une nouvelle position à l'écran. */
const SEUIL_POSITION = 0.5;
/** Vitesse à laquelle le cochon d'Inde immobile se tourne vers la caméra. */
const VITESSE_VERS_CAMERA = 6;

function auHasard(min: number, max: number) {
  return min + Math.random() * (max - min);
}

/** Vrai si un autre cochon d'Inde (que `moi`) est à moins d'ECART du point (x, z). */
function tropPres(positions: Positions, moi: Position, x: number, z: number): boolean {
  for (const p of positions.values()) {
    if (p !== moi && Math.hypot(p.x - x, p.z - z) < ECART) return true;
  }
  return false;
}

/** Vrai si aller en (nx, nz) rapproche `moi` d'un copain déjà trop près. */
function seRapproche(positions: Positions, moi: Position, nx: number, nz: number): boolean {
  for (const p of positions.values()) {
    if (p === moi) continue;
    if (Math.hypot(p.x - nx, p.z - nz) < Math.max(ECART, Math.hypot(p.x - moi.x, p.z - moi.z))) {
      return true;
    }
  }
  return false;
}

/** Un copain exactement au même endroit que `moi` (cas rare) ? */
function superpose(positions: Positions, moi: Position): boolean {
  for (const p of positions.values()) {
    if (p !== moi && Math.hypot(p.x - moi.x, p.z - moi.z) < 0.01) return true;
  }
  return false;
}

function dansEnclos(v: number, min: number, max: number) {
  return Math.min(max - MARGE_ENCLOS, Math.max(min + MARGE_ENCLOS, v));
}

/** Un cochon d'Inde qui se promène dans l'enclos, avec son visage d'humeur au-dessus. */
export function CochonPromeneur({
  cochon,
  index,
  depart,
  palette,
  selectionne,
  onSelection,
  positions,
  mouvementReduit,
  immobile,
  onPositionEcran,
}: Props) {
  const { heros, humeur, animation, sante } = cochon;
  const [departX, departZ] = depart;

  const racine = useRef<Group>(null);
  const modele = useRef<Group>(null);
  const anneau = useRef<Mesh>(null);
  const appuiZone = useRef<Mesh>(null);
  const visage = useRef<Sprite>(null);
  const bulles = useRef<Group>(null);
  const point = useRef(new Vector3());
  const derniere = useRef({ x: Number.NaN, y: Number.NaN, visible: false });
  const envol = useRef<Group>(null);
  const envolMat = useRef<SpriteMaterial>(null);
  const etat = useRef<Etat | null>(null);
  const moi = useRef<Position>({ x: departX, z: departZ });
  const nPrecedent = useRef(animation?.n);
  const sautDemande = useRef(false);
  const sautDebut = useRef<number | null>(null);
  const curseurMis = useRef(false);

  // Une nouvelle action (animation.n change) : petit saut joyeux et émoji qui s'envole.
  const n = animation?.n;
  useEffect(() => {
    if (n !== undefined && n !== nPrecedent.current) sautDemande.current = true;
    nPrecedent.current = n;
  }, [n]);

  // Inscrit la position partagée, et la retire quand le cochon d'Inde quitte la scène.
  const id = heros.id;
  useEffect(() => {
    const carte = positions.current;
    carte.set(id, moi.current);
    return () => {
      carte.delete(id);
    };
  }, [id, positions]);

  // Remet le curseur normal si ce cochon d'Inde l'avait changé et disparaît sous la souris.
  useEffect(
    () => () => {
      if (curseurMis.current) document.body.style.cursor = '';
    },
    [],
  );

  // Devient immobile : la position à l'écran sera signalée à nouveau.
  useEffect(() => {
    if (immobile) derniere.current.x = Number.NaN;
  }, [immobile]);

  useFrame(({ clock, camera, size }, delta) => {
    const t = clock.elapsedTime;
    const dt = Math.min(delta, 0.1);
    const carte = positions.current;
    const ici = moi.current;
    const e = (etat.current ??= {
      x: departX,
      z: departZ,
      cibleX: departX,
      cibleZ: departZ,
      marche: false,
      attente: auHasard(0.4, 1.8),
      angle: 0.6 + index * 1.7,
    });
    const pauses = mouvementReduit ? PAUSES_REDUITES : 1;

    if (superpose(carte, ici)) {
      // Deux cochons d'Inde au même endroit : celui-ci s'écarte d'un petit pas.
      e.x = dansEnclos(e.x + Math.cos(index * 2.4) * 0.4, ENCLOS.xMin, ENCLOS.xMax);
      e.z = dansEnclos(e.z + Math.sin(index * 2.4) * 0.4, ENCLOS.zMin, ENCLOS.zMax);
      e.marche = false;
    }

    if (immobile) {
      // Menu ouvert : il s'arrête et regarde la caméra (dans l'axe de la vue).
      e.marche = false;
      e.attente = Math.max(e.attente, 0.8);
      camera.getWorldDirection(point.current);
      const visee = Math.atan2(-point.current.x, -point.current.z);
      const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
      e.angle += mouvementReduit ? ecart : ecart * Math.min(1, dt * VITESSE_VERS_CAMERA);
    } else if (!e.marche) {
      e.attente -= dt;
      if (e.attente <= 0) {
        // Choisit un nouveau coin de l'enclos, loin des copains.
        for (let essai = 0; essai < 12; essai++) {
          const x = auHasard(ENCLOS.xMin + MARGE_ENCLOS, ENCLOS.xMax - MARGE_ENCLOS);
          const z = auHasard(ENCLOS.zMin + MARGE_ENCLOS, ENCLOS.zMax - MARGE_ENCLOS);
          if (Math.hypot(x - e.x, z - e.z) > 1 && !tropPres(carte, ici, x, z)) {
            e.cibleX = x;
            e.cibleZ = z;
            e.marche = true;
            break;
          }
        }
        if (!e.marche) e.attente = auHasard(0.5, 1.5) * pauses;
      }
    } else {
      const dx = e.cibleX - e.x;
      const dz = e.cibleZ - e.z;
      const distance = Math.hypot(dx, dz);
      if (distance < 0.05) {
        e.marche = false;
        e.attente = auHasard(1.2, 4) * pauses;
      } else {
        const vitesse = VITESSE * (selectionne ? RALENTI_SELECTION : 1);
        const pas = Math.min(distance, vitesse * dt);
        const nx = e.x + (dx / distance) * pas;
        const nz = e.z + (dz / distance) * pas;
        if (tropPres(carte, ici, nx, nz) && seRapproche(carte, ici, nx, nz)) {
          // Un copain sur le chemin : on s'arrête poliment et on repart ailleurs.
          e.marche = false;
          e.attente = auHasard(0.3, 1) * pauses;
        } else {
          e.x = nx;
          e.z = nz;
        }
        // Se tourne doucement vers sa direction de marche.
        const visee = Math.atan2(dx, dz);
        const ecart = Math.atan2(Math.sin(visee - e.angle), Math.cos(visee - e.angle));
        e.angle += ecart * Math.min(1, dt * 8);
      }
    }
    ici.x = e.x;
    ici.z = e.z;

    // Saut joyeux (jamais en mouvement réduit).
    if (sautDemande.current) {
      sautDemande.current = false;
      sautDebut.current = t;
    }
    const ecoule = sautDebut.current === null ? Infinity : t - sautDebut.current;
    const u = mouvementReduit ? 1 : ecoule / DUREE_SAUT;
    const saut = u < 1 ? Math.sin(u * Math.PI) * 0.6 : 0;
    const dandine = e.marche && !mouvementReduit ? Math.abs(Math.sin(t * 11)) * 0.05 : 0;
    const respire = mouvementReduit ? 1 : 1 + Math.sin(t * 3 + index) * 0.025;

    if (racine.current) racine.current.position.set(e.x, 0, e.z);
    if (modele.current) {
      modele.current.position.y = saut + dandine;
      modele.current.rotation.y = e.angle;
      modele.current.rotation.z = e.marche && !mouvementReduit ? Math.sin(t * 11) * 0.04 : 0;
      modele.current.scale.set(1, respire * (u < 1 ? 1 + saut * 0.15 : 1), 1);
    }
    if (anneau.current) {
      anneau.current.scale.setScalar(mouvementReduit ? 1 : 1 + Math.sin(t * 4) * 0.06);
    }

    // Barre de santé et visage d'humeur : taille constante à l'écran, ils suivent le saut.
    const k = unitesParPixel(camera.zoom);
    const taille = PX.visage * k;
    const hautVisage = HAUT_COCHON + (sante === undefined ? PX.visage / 2 : PX_CENTRE_VISAGE) * k;
    if (visage.current) {
      visage.current.scale.set(taille, taille, 1);
      visage.current.position.y = hautVisage + saut + dandine;
    }
    if (bulles.current) bulles.current.position.y = saut + dandine;
    // Zone d'appui : du sol jusqu'en haut de la bulle.
    const hautZone = hautVisage + taille / 2;
    if (appuiZone.current) {
      appuiZone.current.scale.set(RAYON_APPUI * 2, hautZone, RAYON_APPUI * 2);
      appuiZone.current.position.y = hautZone / 2;
    }

    // Émoji de l'action : il monte et disparaît, ou reste immobile 1 s en mouvement réduit.
    const baseEmoji = hautZone + TAILLE_EMOJI * 0.5 + 0.05;
    if (mouvementReduit) {
      const visible = ecoule < DUREE_EMOJI_IMMOBILE;
      if (envol.current) {
        envol.current.position.y = baseEmoji;
        envol.current.visible = visible;
      }
      if (envolMat.current) envolMat.current.opacity = visible ? 1 : 0;
    } else {
      const v = ecoule / DUREE_EMOJI;
      if (envol.current) {
        envol.current.position.y = baseEmoji + Math.min(v, 1) * 1.1;
        envol.current.visible = v < 1;
      }
      if (envolMat.current) envolMat.current.opacity = v < 1 ? 1 - v * v : 0;
    }

    // Position à l'écran du haut de la tête (pour poser le menu autour), sans allocation.
    if (immobile && onPositionEcran) {
      const v = point.current.set(e.x, HAUT_COCHON, e.z).project(camera);
      const x = ((v.x + 1) / 2) * size.width;
      const y = ((1 - v.y) / 2) * size.height;
      const visible =
        v.z >= -1 && v.z <= 1 && x >= 0 && x <= size.width && y >= 0 && y <= size.height;
      const d = derniere.current;
      if (
        Number.isNaN(d.x) ||
        visible !== d.visible ||
        Math.abs(x - d.x) > SEUIL_POSITION ||
        Math.abs(y - d.y) > SEUIL_POSITION
      ) {
        d.x = x;
        d.y = y;
        d.visible = visible;
        onPositionEcran(id, { x, y, visible });
      }
    }
  });

  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    // Un glissé (rotation de la caméra) ne choisit rien.
    if (ev.delta > SEUIL_GLISSE) return;
    onSelection(heros.id);
  };

  return (
    <group
      ref={racine}
      position={[departX, 0, departZ]}
      onClick={appui}
      onPointerOver={(ev) => {
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseurMis.current = true;
      }}
      onPointerOut={() => {
        if (curseurMis.current) document.body.style.cursor = '';
        curseurMis.current = false;
      }}
    >
      {/* Zone d'appui invisible (mais `visible` pour recevoir les appuis) */}
      <mesh ref={appuiZone} geometry={GEO.cylindre} material={MAT_INVISIBLE} />
      {selectionne && (
        <mesh
          ref={anneau}
          geometry={GEO.anneau}
          material={mat(palette.selection)}
          position={[0, 0.04, 0]}
        />
      )}
      <group ref={modele}>
        <CochonLowPoly heros={heros} palette={palette} />
      </group>
      {/* Barre de santé juste au-dessus de la tête (cachée si la santé n'est pas donnée) */}
      {sante !== undefined && (
        <group ref={bulles}>
          <BarreSante sante={sante} palette={palette} tete={HAUT_COCHON} />
        </group>
      )}
      {/* Visage d'humeur : un sprite toujours tourné vers la caméra, jamais caché */}
      <sprite
        ref={visage}
        position={[0, HAUT_COCHON + TAILLE_VISAGE_DEPART / 2, 0]}
        scale={[TAILLE_VISAGE_DEPART, TAILLE_VISAGE_DEPART, 1]}
        renderOrder={10}
      >
        <spriteMaterial
          map={textureEmoji(VISAGES[humeur], palette.bulle)}
          depthTest={false}
          toneMapped={false}
        />
      </sprite>
      {animation && (
        <group ref={envol} position={[0, 2, 0]} visible={false}>
          <sprite scale={[TAILLE_EMOJI, TAILLE_EMOJI, 1]} renderOrder={11}>
            <spriteMaterial
              ref={envolMat}
              map={textureEmoji(animation.emoji)}
              transparent
              opacity={0}
              depthTest={false}
              toneMapped={false}
            />
          </sprite>
        </group>
      )}
    </group>
  );
}
