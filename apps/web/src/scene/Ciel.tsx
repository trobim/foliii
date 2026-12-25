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
import type { Palette } from './palettes';
import { ANGLE_MAX, ANGLE_MIN } from './CameraLibre';
import { cadrageFond, cadrageTour, HAUTEUR_FOND, LARGEUR_FOND, peindreFond } from './cielPeint';

/**
 * Fond de la Prairie (couleurs de la palette du monde) : ciel en haut, sol pastel loin sous
 * l'île en bas, fondus l'un dans l'autre à l'horizon. Posé en `scene.background` (aucun appel de
 * dessin en plus, texture de 2048 × 1024 sans mipmaps), avec quelques nuages dans le ciel ; `RenduMaquette` le reprend dans sa passe finale.
 * La partie montrée suit l'inclinaison de la caméra : vue de dessus, on ne voit plus que le sol.
 */
export function Ciel({ palette }: { palette: Palette }) {
  // La scène est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { cielHaut, cielMilieu, cielBas, horizon, solLoin, solLoinFonce, etoiles, cielNuit } =
    palette.lumiere;
  const { nuage, nuageOmbre } = palette.ambiance;
  const texture = useMemo(() => {
    const toile = document.createElement('canvas');
    toile.width = LARGEUR_FOND;
    toile.height = HAUTEUR_FOND;
    const ctx = toile.getContext('2d');
    if (ctx) {
      peindreFond(ctx, {
        cielHaut,
        cielMilieu,
        cielBas,
        horizon,
        solLoin,
        solLoinFonce,
        nuage,
        nuageOmbre,
        etoiles,
        cielNuit,
      });
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    t.wrapS = RepeatWrapping;
    t.generateMipmaps = false;
    t.minFilter = LinearFilter;
    return t;
  }, [
    cielHaut,
    cielMilieu,
    cielBas,
    horizon,
    solLoin,
    solLoinFonce,
    nuage,
    nuageOmbre,
    etoiles,
    cielNuit,
  ]);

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
  useFrame(({ camera, scene, size }) => {
    const fond = scene.background;
    if (!(fond instanceof Texture)) return;
    camera.getWorldDirection(direction);
    // Angle depuis la verticale (0 = vue de dessus), ramené à la course de la caméra libre.
    const polaire = Math.acos(Math.min(1, Math.max(-1, -direction.y)));
    const { repetitionY, decalageY } = cadrageFond((ANGLE_MAX - polaire) / (ANGLE_MAX - ANGLE_MIN));
    const { repetition, decalage } = cadrageTour(
      size.width / Math.max(size.height, 1),
      Math.atan2(-direction.x, -direction.z),
    );
    fond.repeat.set(repetition, repetitionY);
    fond.offset.set(decalage, decalageY);
    fond.updateMatrix();
  }, -3);

  return null;
}
