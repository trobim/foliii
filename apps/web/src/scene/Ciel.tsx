import { useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  CanvasTexture,
  LinearFilter,
  RepeatWrapping,
  SRGBColorSpace,
  Texture,
  Vector3,
} from 'three';
import { ANGLE_MAX, ANGLE_MIN } from './CameraLibre';
import type { Palette } from './palettes';
import { cadrageCiel, HAUTEUR_CIEL, LARGEUR_CIEL, peindreCiel } from './cielPeint';

/**
 * Fond de ciel peint (couleurs de la palette du monde) : bleu pastel en haut, pêche claire à
 * l'horizon, et des nuages en feutrine au-dessus de la ferme. Posé en `scene.background` (aucun
 * appel de dessin en plus) ; `RenduMaquette` le reprend dans sa passe finale. La texture fait le
 * tour de l'île et défile quand la caméra tourne. Elle glisse aussi vers le bas quand la caméra regarde
 * plus à la verticale : vue de dessus, on voit la mer de nuages sous l'île. Peinte une seule fois.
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
    // Toujours agrandie à l'écran : pas de mipmaps (2048 × 1024, 8 Mo au lieu de 11).
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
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
  const direction = useMemo(() => new Vector3(), []);
  // Lu sur la scène (objet Three.js réglé à chaque image), pas sur la valeur mémorisée.
  useFrame(({ camera, scene, size }) => {
    const fond = scene.background;
    if (!(fond instanceof Texture)) return;
    camera.getWorldDirection(direction);
    // Angle depuis la verticale (0 = vue de dessus), ramené à la course de la caméra libre.
    const polaire = Math.acos(Math.min(1, Math.max(-1, -direction.y)));
    const r = cadrageCiel(
      size.width / Math.max(size.height, 1),
      Math.atan2(-direction.x, -direction.z),
      (ANGLE_MAX - polaire) / (ANGLE_MAX - ANGLE_MIN),
    );
    fond.repeat.set(r.repetition, r.repetitionY);
    fond.offset.set(r.decalage, r.decalageY);
    fond.updateMatrix();
  }, -3);

  return null;
}
