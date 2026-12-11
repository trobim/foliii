import { useLayoutEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { zoomPrairie } from '../scene/Prairie';

interface Props {
  /** Hauteur occupée par l'interface en haut et en bas de l'écran (px). */
  haut: number;
  bas: number;
}

/** Marge autour de la Prairie dans l'espace libre. */
const PART = 0.94;

/**
 * Cadre la caméra pour que la Prairie tienne dans l'espace libre entre la bulle du cactus
 * et le panneau de soins, centrée dans cet espace (le canvas reste plein écran derrière).
 */
export function Cadrage({ haut, bas }: Props) {
  // La caméra est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const largeur = useThree((s) => s.size.width);
  const hauteur = useThree((s) => s.size.height);

  useLayoutEffect(() => {
    const { camera } = lire();
    const libre = Math.max(120, hauteur - haut - bas);
    const centre = haut + libre / 2;
    camera.zoom = zoomPrairie(largeur, libre, PART);
    camera.setViewOffset(largeur, hauteur, 0, hauteur / 2 - centre, largeur, hauteur);
    camera.updateProjectionMatrix();
  }, [lire, largeur, hauteur, haut, bas]);

  return null;
}
