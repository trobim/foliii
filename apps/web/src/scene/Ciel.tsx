import { useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, Texture } from 'three';
import type { Palette } from './palettes';
import { cadrageCiel, HAUTEUR_CIEL, LARGEUR_CIEL, peindreCiel } from './cielPeint';

/**
 * Fond de ciel peint (couleurs de la palette du monde) : bleu pastel en haut, pêche claire à
 * l'horizon, et des nuages en feutrine au-dessus de la ferme. Posé en `scene.background` (aucun
 * appel de dessin en plus) ; `RenduMaquette` le reprend dans sa passe finale. La texture fait le
 * tour de l'île et défile quand la caméra tourne. Peinte une seule fois (2048 × 512).
 */
export function Ciel({ palette }: { palette: Palette }) {
  // La scène est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { cielHaut, cielMilieu, cielBas } = palette.lumiere;
  const { nuage, nuageOmbre } = palette.ambiance;
  const texture = useMemo(() => {
    const toile = document.createElement('canvas');
    toile.width = LARGEUR_CIEL;
    toile.height = HAUTEUR_CIEL;
    const ctx = toile.getContext('2d');
    if (ctx) {
      peindreCiel(ctx, { haut: cielHaut, milieu: cielMilieu, bas: cielBas, nuage, nuageOmbre });
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    return t;
  }, [cielHaut, cielMilieu, cielBas, nuage, nuageOmbre]);

  useLayoutEffect(() => {
    const { scene } = lire();
    const avant = scene.background;
    scene.background = texture;
    return () => {
      scene.background = avant;
      texture.dispose();
    };
  }, [lire, texture]);

  // Le ciel suit l'azimut de la caméra (le tour de l'île) : quelques opérations par image.
  // Lu sur la scène (objet Three.js réglé à chaque image), pas sur la valeur mémorisée.
  useFrame(({ camera, scene, size }) => {
    const fond = scene.background;
    if (!(fond instanceof Texture)) return;
    const { repetition, decalage } = cadrageCiel(
      size.width / Math.max(size.height, 1),
      Math.atan2(camera.position.x, camera.position.z),
    );
    fond.repeat.x = repetition;
    fond.offset.x = decalage;
    fond.updateMatrix();
  }, -3);

  return null;
}
