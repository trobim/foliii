import { useLayoutEffect } from 'react';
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
 * En portrait, la Prairie tient tout entière en largeur : un agrandissement coupait Piquou et
 * le biberon sur téléphone.
 */
const AGRANDI_PORTRAIT = 1;

/** Zoom de départ de la caméra pour un canvas de cette taille (et seulement de cette taille). */
export function zoomDepart(largeur: number, hauteur: number): number {
  const portrait = hauteur > largeur;
  return zoomPrairie(portrait ? largeur * AGRANDI_PORTRAIT : largeur, hauteur, PART_PRAIRIE);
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
