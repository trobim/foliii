import { useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { zoomPrairie } from '../scene/Prairie';
import { CLE_DISTANCE_DEPART, distancePourEchelle } from '../scene/CameraLibre';

/** Part de la hauteur du canvas donnée à la Prairie (le haut de l'écran garde Piquou et les jetons). */
export const PART_PRAIRIE = 0.86;

/**
 * En portrait, la Prairie descend un peu : le haut de l'écran porte Piquou et les jetons, le
 * bas reste libre. Décalage en px, qui ne dépend que de la taille du canvas.
 */
export function decalagePortrait(largeur: number, hauteur: number): number {
  return hauteur > largeur ? Math.round((hauteur - largeur) * 0.12) : 0;
}

/**
 * En portrait, la Prairie est un peu agrandie mais tient en largeur : Piquou, le biberon et le
 * foin restent entiers à l'écran (2,25 les coupait sur téléphone). Depuis la bande du village
 * (île de 10 cases), les deux portes magiques des coins doivent rester entières : 1,12.
 */
const AGRANDI_PORTRAIT = 1.12;

/**
 * En paysage (tablette, ordinateur), la ferme commence un peu en retrait : toute l'île de 10 cases et
 * ses deux arches tiennent avec de la marge (Fabio, 12 décembre 2026 : 1,05 était bien trop près).
 */
const AGRANDI_PAYSAGE = 0.8;

/**
 * Hauteur de la caméra de départ en portrait (x = z = 10) : vue un peu plus plongeante (50° depuis la
 * verticale), la ferme en losange est plus haute et remplit mieux un écran en hauteur.
 * En paysage, [10, 10, 10] (vue isométrique).
 */
export const HAUTEUR_CAMERA_PORTRAIT = (10 * Math.SQRT2) / Math.tan((50 * Math.PI) / 180);

/** La Prairie vue à 50° est plus haute qu'en isométrique, dans ce rapport. */
const HAUTEUR_PLONGEE = 1.1;

/** Zoom de départ de la caméra pour un canvas de cette taille (et seulement de cette taille). */
export function zoomDepart(largeur: number, hauteur: number): number {
  const portrait = hauteur > largeur;
  // Vue plus plongeante en portrait : la ferme est plus haute à l'écran (≈ 1,25 fois).
  return portrait
    ? zoomPrairie(largeur * AGRANDI_PORTRAIT, hauteur / HAUTEUR_PLONGEE, PART_PRAIRIE)
    : Math.round(zoomPrairie(largeur, hauteur, PART_PRAIRIE) * AGRANDI_PAYSAGE);
}

/**
 * Zoom de départ de la caméra : il ne dépend que de la taille du canvas. Rien d'autre
 * (bulle de Piquou, menu...) ne le réécrit, sinon le zoom choisi par le joueur sauterait.
 */
export function Cadrage() {
  // La caméra est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const largeur = useThree((s) => s.size.width);
  const hauteur = useThree((s) => s.size.height);
  const angleChoisi = useRef(false);

  // Une seule fois, avant la première image : la caméra libre lit ensuite cette vue de départ.
  useLayoutEffect(() => {
    if (angleChoisi.current) return;
    angleChoisi.current = true;
    if (hauteur > largeur) lire().camera.position.set(10, HAUTEUR_CAMERA_PORTRAIT, 10);
  }, [lire, largeur, hauteur]);

  useLayoutEffect(() => {
    const { camera } = lire();
    // Caméra en perspective : la ferme garde la même taille à l'écran qu'avec l'ancien zoom
    // orthographique (pixels par unité au niveau du centre), en reculant la caméra.
    const distance = distancePourEchelle(zoomDepart(largeur, hauteur), hauteur);
    const r = camera.position.length() || 1;
    camera.position.multiplyScalar(distance / r);
    camera.userData[CLE_DISTANCE_DEPART] = distance;
    camera.zoom = 1;
    const d = decalagePortrait(largeur, hauteur);
    if (d === 0) camera.clearViewOffset();
    else camera.setViewOffset(largeur, hauteur, 0, -d, largeur, hauteur);
    camera.updateProjectionMatrix();
  }, [lire, largeur, hauteur]);

  return null;
}
