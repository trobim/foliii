import { useLayoutEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { CanvasTexture, LinearFilter, SRGBColorSpace, Texture, Vector3 } from 'three';
import type { Palette } from './palettes';
import { ANGLE_MAX, ANGLE_MIN } from './CameraLibre';
import { cadrageFond, HAUTEUR_FOND, peindreFond } from './cielPeint';

/**
 * Fond de la Prairie (couleurs de la palette du monde) : ciel en haut, sol pastel loin sous
 * l'île en bas, fondus l'un dans l'autre à l'horizon. Posé en `scene.background` (aucun appel de
 * dessin en plus, texture de 2 × 512 pixels) ; `RenduMaquette` le reprend dans sa passe finale.
 * La partie montrée suit l'inclinaison de la caméra : vue de dessus, on ne voit plus que le sol.
 */
export function Ciel({ palette }: { palette: Palette }) {
  // La scène est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { cielHaut, cielMilieu, cielBas, horizon, solLoin, solLoinFonce } = palette.lumiere;
  const texture = useMemo(() => {
    const toile = document.createElement('canvas');
    toile.width = 2;
    toile.height = HAUTEUR_FOND;
    const ctx = toile.getContext('2d');
    if (ctx) {
      peindreFond(ctx, 2, { cielHaut, cielMilieu, cielBas, horizon, solLoin, solLoinFonce });
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    return t;
  }, [cielHaut, cielMilieu, cielBas, horizon, solLoin, solLoinFonce]);

  useLayoutEffect(() => {
    const { scene } = lire();
    const avant = scene.background;
    scene.background = texture;
    return () => {
      scene.background = avant;
      texture.dispose();
    };
  }, [lire, texture]);

  const direction = useMemo(() => new Vector3(), []);
  // Lu sur la scène (objet Three.js réglé à chaque image), pas sur la valeur mémorisée.
  useFrame(({ camera, scene }) => {
    const fond = scene.background;
    if (!(fond instanceof Texture)) return;
    camera.getWorldDirection(direction);
    // Angle depuis la verticale (0 = vue de dessus), ramené à la course de la caméra libre.
    const polaire = Math.acos(Math.min(1, Math.max(-1, -direction.y)));
    const { repetitionY, decalageY } = cadrageFond((ANGLE_MAX - polaire) / (ANGLE_MAX - ANGLE_MIN));
    fond.repeat.set(1, repetitionY);
    fond.offset.set(0, decalageY);
    fond.updateMatrix();
  }, -3);

  return null;
}
