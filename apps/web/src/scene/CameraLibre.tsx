import { useEffect, useRef, type ComponentRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';

/** Angle vertical (depuis la verticale) : ni vue de dessus, ni vue rasante. */
export const ANGLE_MIN = (25 * Math.PI) / 180;
export const ANGLE_MAX = (65 * Math.PI) / 180;
/** Zoom permis, par rapport au zoom de départ choisi par l'interface. */
export const ZOOM_MIN = 0.7;
export const ZOOM_MAX = 2.5;
/** Vitesse du retour doux du zoom quand on recentre (par seconde). */
const VITESSE_RETOUR = 5;
/**
 * Distance de la caméra à la cible. En orthographique, elle ne change pas l'image, mais les
 * rayons des appuis partent du plan de la caméra : assez loin, ils touchent toujours le sol,
 * même en bas d'un écran de téléphone dézoomé et caméra basse.
 */
const DISTANCE = 50;

type Controles = ComponentRef<typeof OrbitControls>;

interface Props {
  /** Change de valeur → retour doux à la vue de départ (azimut, angle et zoom initiaux). */
  recentrer?: number | undefined;
  mouvementReduit: boolean;
}

interface Etat {
  /** Zoom de référence, toujours celui que l'interface a posé sur la caméra (zoomPrairie). */
  zoomDepart: number;
  azimut: number;
  polaire: number;
  /** Zoom laissé par la scène à la fin de l'image précédente (pour repérer l'interface). */
  zoomVu: number;
  angles: boolean;
  retour: boolean;
}

/**
 * Caméra libre de la Prairie : un doigt (ou la souris) tourne autour de la ferme, deux doigts
 * (ou la molette) zooment. Pas de déplacement latéral, amorti doux, angles et zoom bornés.
 * Le zoom de départ reste celui de la caméra créée par l'interface : si l'interface le change
 * (nouvelle taille d'écran), il devient la nouvelle référence.
 */
export function CameraLibre({ recentrer, mouvementReduit }: Props) {
  const controles = useRef<Controles>(null);
  const etat = useRef<Etat>({
    zoomDepart: 0,
    azimut: 0,
    polaire: 0,
    zoomVu: Number.NaN,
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

  // Avant OrbitControls (priorité -1) : repère un zoom écrit par l'interface (tout zoom
  // changé par OrbitControls est noté aussitôt dans `zoomVu`, voir onChange).
  useFrame(({ camera }) => {
    const c = controles.current;
    if (!c) return;
    const e = etat.current;
    if (!e.angles) {
      // Vue de départ : la position de la caméra posée par l'interface, autour de la cible.
      const dx = camera.position.x - c.target.x;
      const dy = camera.position.y - c.target.y;
      const dz = camera.position.z - c.target.z;
      const r = Math.hypot(dx, dy, dz);
      e.azimut = Math.atan2(dx, dz);
      e.polaire = Math.acos(Math.min(1, Math.max(-1, dy / r)));
      e.angles = true;
      if (r > 0) {
        camera.position
          .set(dx, dy, dz)
          .multiplyScalar(DISTANCE / r)
          .add(c.target);
        camera.updateMatrixWorld();
      }
    }
    if (camera.zoom !== e.zoomVu) {
      e.zoomDepart = camera.zoom;
      c.minZoom = camera.zoom * ZOOM_MIN;
      c.maxZoom = camera.zoom * ZOOM_MAX;
      e.retour = false;
    }
  }, -2);

  // Après OrbitControls : retour doux du zoom, puis note le zoom laissé par la scène.
  useFrame(({ camera }, delta) => {
    const e = etat.current;
    if (e.retour) {
      const ecart = e.zoomDepart - camera.zoom;
      if (mouvementReduit || Math.abs(ecart) < 0.01 * e.zoomDepart) {
        camera.zoom = e.zoomDepart;
        e.retour = false;
      } else {
        camera.zoom += ecart * (1 - Math.exp(-Math.min(delta, 0.1) * VITESSE_RETOUR));
      }
      camera.updateProjectionMatrix();
    }
    e.zoomVu = camera.zoom;
  });

  return (
    <OrbitControls
      ref={controles}
      makeDefault
      enablePan={false}
      enableDamping={!mouvementReduit}
      dampingFactor={0.08}
      rotateSpeed={0.7}
      minPolarAngle={ANGLE_MIN}
      maxPolarAngle={ANGLE_MAX}
      onChange={() => {
        // OrbitControls vient de bouger la caméra (glissé, molette, pincement, amorti).
        const c = controles.current;
        if (c) etat.current.zoomVu = c.object.zoom;
      }}
      onStart={() => {
        // Le joueur reprend la main : le retour automatique s'arrête.
        etat.current.retour = false;
      }}
    />
  );
}
