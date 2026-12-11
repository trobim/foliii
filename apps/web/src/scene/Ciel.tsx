import { useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { Palette } from './palettes';

/**
 * Fond de ciel en dégradé (couleurs de la palette du monde) : bleu doux en haut, plus pâle vers
 * l'horizon, une touche d'eau claire tout en bas, comme sous l'île des rendus. Posé en
 * `scene.background` : aucun appel de dessin en plus, texture de 2 × 256 pixels.
 */
export function Ciel({ palette }: { palette: Palette }) {
  // La scène est lue dans l'effet (via get) : c'est un objet Three.js qu'on règle, pas un état React.
  const lire = useThree((s) => s.get);
  const { cielHaut, cielMilieu, cielBas } = palette.lumiere;
  const texture = useMemo(() => {
    const toile = document.createElement('canvas');
    toile.width = 2;
    toile.height = 256;
    const ctx = toile.getContext('2d');
    if (ctx) {
      const g = ctx.createLinearGradient(0, 0, 0, 256);
      g.addColorStop(0, cielHaut);
      g.addColorStop(0.55, cielMilieu);
      g.addColorStop(1, cielBas);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 2, 256);
    }
    const t = new CanvasTexture(toile);
    t.colorSpace = SRGBColorSpace;
    return t;
  }, [cielHaut, cielMilieu, cielBas]);

  useLayoutEffect(() => {
    const { scene } = lire();
    const avant = scene.background;
    scene.background = texture;
    return () => {
      scene.background = avant;
      texture.dispose();
    };
  }, [lire, texture]);

  return null;
}
