import { useLayoutEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { zoomPrairie } from '../scene/Prairie';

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
 * En portrait, la Prairie déborde sur les côtés (comme sur les rendus) : plus grosse, elle
 * remplit l'écran du téléphone au lieu de flotter au milieu du ciel.
 */
const AGRANDI_PORTRAIT = 1.8;

/**
 * Hauteur de la caméra de départ en portrait (x = z = 10) : vue plus plongeante (40° depuis la
 * verticale), la ferme en losange est plus haute et remplit mieux un écran en hauteur.
 * En paysage, [10, 10, 10] (vue isométrique).
 */
export const HAUTEUR_CAMERA_PORTRAIT = (10 * Math.SQRT2) / Math.tan((40 * Math.PI) / 180);

/** La Prairie vue à 40° est plus haute qu'en isométrique, dans ce rapport. */
const HAUTEUR_PLONGEE = 1.25;

/** Zoom de départ de la caméra pour un canvas de cette taille (et seulement de cette taille). */
export function zoomDepart(largeur: number, hauteur: number): number {
  const portrait = hauteur > largeur;
  // Vue plus plongeante en portrait : la ferme est plus haute à l'écran (≈ 1,25 fois).
  return portrait
    ? zoomPrairie(largeur * AGRANDI_PORTRAIT, hauteur / HAUTEUR_PLONGEE, PART_PRAIRIE)
    : zoomPrairie(largeur, hauteur, PART_PRAIRIE);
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
    camera.zoom = zoomDepart(largeur, hauteur);
    const d = decalagePortrait(largeur, hauteur);
    if (d === 0) camera.clearViewOffset();
    else camera.setViewOffset(largeur, hauteur, 0, -d, largeur, hauteur);
    camera.updateProjectionMatrix();
  }, [lire, largeur, hauteur]);

  return null;
}
