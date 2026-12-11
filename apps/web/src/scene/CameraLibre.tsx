import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import type { Camera } from 'three';

/** Angle vertical (depuis la verticale) : ni vue de dessus, ni vue rasante. */
export const ANGLE_MIN = (25 * Math.PI) / 180;
export const ANGLE_MAX = (65 * Math.PI) / 180;
/**
 * Champ de vision vertical de la caméra en perspective : étroit, comme un téléobjectif. L'image
 * reste presque isométrique (la ferme ne se déforme pas), mais garde une vraie profondeur :
 * effet « maquette photographiée de près » des rendus de référence.
 */
export const FOV_PRAIRIE = 30;
/** Zoom permis (rapprochement), par rapport à la distance de départ choisie par l'interface. */
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 2.5;
/** Vitesse du retour doux de la distance quand on recentre (par seconde). */
const VITESSE_RETOUR = 5;
/** Vitesse du zoom amorti (molette, pincement) : le zoom glisse au lieu de sauter. */
const VITESSE_ZOOM = 9;

/**
 * Prochaine distance de la caméra : elle rejoint `cible` en douceur (amorti exponentiel,
 * indépendant du nombre d'images par seconde) et s'y pose quand l'écart devient invisible.
 */
export function distanceAmortie(
  actuelle: number,
  cible: number,
  delta: number,
  vitesse: number,
): number {
  const suivante = actuelle + (cible - actuelle) * (1 - Math.exp(-Math.min(delta, 0.1) * vitesse));
  return Math.abs(cible - suivante) < 0.002 * Math.abs(cible) ? cible : suivante;
}

/**
 * Distance caméra-cible qui montre `pixelsParUnite` pixels CSS par unité de la scène au niveau
 * de la cible, pour un canvas de `hauteur` px (équivalent perspective d'un zoom orthographique).
 */
export function distancePourEchelle(pixelsParUnite: number, hauteur: number, fov = FOV_PRAIRIE) {
  return hauteur / (2 * Math.tan((fov * Math.PI) / 360) * Math.max(pixelsParUnite, 1e-3));
}

/** Clé posée par l'interface sur `camera.userData` : distance de départ (unités). */
export const CLE_DISTANCE_DEPART = 'distanceDepart';

/** Distance de départ posée par l'interface sur la caméra, ou NaN si absente. */
export function distanceDepartDe(camera: Camera): number {
  const d: unknown = camera.userData[CLE_DISTANCE_DEPART];
  return typeof d === 'number' ? d : Number.NaN;
}

type Controles = ComponentRef<typeof OrbitControls>;

interface Props {
  /** Change de valeur → retour doux à la vue de départ (azimut, angle et distance initiaux). */
  recentrer?: number | undefined;
  mouvementReduit: boolean;
}

interface Etat {
  /** Distance de référence, toujours celle que l'interface a posée (userData.distanceDepart). */
  distanceDepart: number;
  azimut: number;
  polaire: number;
  angles: boolean;
  retour: boolean;
  /** Distance affichée (amortie) et distance visée par le joueur. NaN : à relire sur la caméra. */
  lisse: number;
  cible: number;
}

/**
 * Caméra libre de la Prairie (caméra en perspective, focale étroite) : un doigt (ou la souris)
 * tourne autour de la ferme, deux doigts (ou la molette) rapprochent ou éloignent la caméra.
 * Pas de déplacement latéral, amorti doux, angles et distance bornés. La distance de départ
 * reste celle posée par l'interface : si l'interface la change (nouvelle taille d'écran), elle
 * devient la nouvelle référence.
 */
export function CameraLibre({ recentrer, mouvementReduit }: Props) {
  const controles = useRef<Controles>(null);
  const etat = useRef<Etat>({
    distanceDepart: Number.NaN,
    azimut: 0,
    polaire: 0,
    angles: false,
    retour: false,
    lisse: Number.NaN,
    cible: Number.NaN,
  });

  // Recentrer : seulement quand la valeur change (pas au premier affichage).
  const precedent = useRef(recentrer);
  useEffect(() => {
    if (recentrer === precedent.current) return;
    precedent.current = recentrer;
    const c = controles.current;
    const e = etat.current;
    if (!c || !e.angles) return;
    // Avec l'amorti, OrbitControls rejoint ces angles en douceur ; sans, d'un coup.
    c.setAzimuthalAngle(e.azimut);
    c.setPolarAngle(e.polaire);
    e.retour = true;
  }, [recentrer]);

  // Avant OrbitControls : lit la vue de départ et repère une distance posée par l'interface.
  useFrame(({ camera }) => {
    const c = controles.current;
    if (!c) return;
    const e = etat.current;
    if (!e.angles) {
      const dx = camera.position.x - c.target.x;
      const dy = camera.position.y - c.target.y;
      const dz = camera.position.z - c.target.z;
      const r = Math.hypot(dx, dy, dz);
      e.azimut = Math.atan2(dx, dz);
      e.polaire = Math.acos(Math.min(1, Math.max(-1, dy / (r || 1))));
      e.angles = true;
    }
    const d = distanceDepartDe(camera);
    if (Number.isFinite(d) && d !== e.distanceDepart) {
      e.distanceDepart = d;
      c.minDistance = d / ZOOM_MAX;
      c.maxDistance = d / ZOOM_MIN;
      e.retour = false;
      // L'interface a replacé la caméra (nouvelle taille d'écran) : pas d'amorti pour ce saut.
      e.lisse = Number.NaN;
    }
  }, -2);

  // Après OrbitControls : zoom amorti et retour doux de la distance de départ.
  // OrbitControls applique le zoom d'un coup ; on note où le joueur veut aller (cible) et la
  // caméra y glisse en douceur.
  useFrame(({ camera }, delta) => {
    const e = etat.current;
    const c = controles.current;
    if (!c) return;
    const actuelle = camera.position.distanceTo(c.target);
    if (!Number.isFinite(e.lisse)) {
      e.lisse = actuelle;
      e.cible = actuelle;
    }
    if (Math.abs(actuelle - e.lisse) > 1e-6 * e.lisse) {
      const voulue = e.cible * (actuelle / (e.lisse || 1));
      e.cible = Math.min(Math.max(voulue, c.minDistance), c.maxDistance);
    }
    if (e.retour && Number.isFinite(e.distanceDepart)) e.cible = e.distanceDepart;
    const suivante = mouvementReduit
      ? e.cible
      : distanceAmortie(e.lisse, e.cible, delta, e.retour ? VITESSE_RETOUR : VITESSE_ZOOM);
    if (e.retour && suivante === e.cible) e.retour = false;
    e.lisse = suivante;
    if (Math.abs(suivante - actuelle) < 1e-6 * suivante) return;
    camera.position
      .sub(c.target)
      .multiplyScalar(suivante / (actuelle || 1))
      .add(c.target);
    camera.updateMatrixWorld();
  });

  return (
    <OrbitControls
      ref={controles}
      makeDefault
      enablePan={false}
      enableDamping={!mouvementReduit}
      dampingFactor={0.06}
      rotateSpeed={0.7}
      zoomSpeed={0.8}
      minPolarAngle={ANGLE_MIN}
      maxPolarAngle={ANGLE_MAX}
      onStart={() => {
        // Le joueur reprend la main : le retour automatique s'arrête.
        etat.current.retour = false;
      }}
    />
  );
}
