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
    }
  }, -2);

  // Après OrbitControls : retour doux de la distance de départ.
  useFrame(({ camera }, delta) => {
    const e = etat.current;
    const c = controles.current;
    if (!e.retour || !c || !Number.isFinite(e.distanceDepart)) return;
    const actuelle = camera.position.distanceTo(c.target);
    const ecart = e.distanceDepart - actuelle;
    const suivante =
      mouvementReduit || Math.abs(ecart) < 0.01 * e.distanceDepart
        ? e.distanceDepart
        : actuelle + ecart * (1 - Math.exp(-Math.min(delta, 0.1) * VITESSE_RETOUR));
    if (suivante === e.distanceDepart) e.retour = false;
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
      dampingFactor={0.08}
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
