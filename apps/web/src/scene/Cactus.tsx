import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Bloc } from './partage';
import type { Palette } from './palettes';

interface Props {
  palette: Palette;
  position: readonly [number, number, number];
  /** Mouvement réduit : Piquou reste immobile, le bras levé pour dire bonjour. */
  immobile?: boolean;
}

/**
 * Le cactus kawaii, mascotte du jeu : gros yeux brillants, joues roses, petite fleur rose,
 * petits bras. Il se balance doucement et agite un bras pour dire bonjour.
 * Il regarde vers la caméra isométrique.
 */
export function Cactus({ palette, position, immobile = false }: Props) {
  const corps = useRef<Group>(null);
  const bras = useRef<Group>(null);
  const c = palette.cactus;

  useFrame(({ clock }) => {
    const t = immobile ? 0 : clock.elapsedTime;
    if (corps.current) corps.current.rotation.z = Math.sin(t * 1.6) * 0.07;
    if (bras.current) bras.current.rotation.z = -0.5 - Math.max(0, Math.sin(t * 2.2)) * 0.7;
  });

  return (
    <group position={position as [number, number, number]} rotation={[0, Math.PI / 4, 0]}>
      {/* Pot */}
      <Bloc g="pot" c={c.pot} p={[0, 0.25, 0]} s={[0.8, 0.5, 0.8]} ombre />
      <Bloc g="cylindre" c={c.potBord} p={[0, 0.5, 0]} s={[0.9, 0.12, 0.9]} />
      <group ref={corps} position={[0, 0.55, 0]}>
        {/* Corps en colonne à facettes */}
        <Bloc
          g="cylindre"
          c={c.corps}
          p={[0, 0.55, 0]}
          s={[0.66, 1.1, 0.66]}
          r={[0, Math.PI / 8, 0]}
          ombre
        />
        <Bloc g="boule" c={c.corps} p={[0, 1.1, 0]} s={[0.68, 0.5, 0.68]} />
        {/* Côtes plus claires, sur les côtés (le devant garde le visage) */}
        {[-2.4, -1.4, 1.4, 2.4].map((a) => (
          <Bloc
            key={a}
            c={c.corpsClair}
            p={[Math.sin(a) * 0.31, 0.6, Math.cos(a) * 0.31]}
            s={[0.06, 0.9, 0.06]}
            r={[0, a, 0]}
          />
        ))}
        {/* Bras gauche, levé tranquille */}
        <group position={[-0.32, 0.55, 0]} rotation={[0, 0, 0.5]}>
          <Bloc
            g="cylindre"
            c={c.corps}
            p={[-0.14, 0, 0]}
            s={[0.2, 0.3, 0.2]}
            r={[0, 0, Math.PI / 2]}
          />
          <Bloc g="cylindre" c={c.corps} p={[-0.26, 0.14, 0]} s={[0.2, 0.32, 0.2]} />
        </group>
        {/* Bras droit qui salue */}
        <group ref={bras} position={[0.32, 0.55, 0]}>
          <Bloc
            g="cylindre"
            c={c.corps}
            p={[0.14, 0, 0]}
            s={[0.2, 0.3, 0.2]}
            r={[0, 0, Math.PI / 2]}
          />
          <Bloc g="cylindre" c={c.corps} p={[0.26, 0.14, 0]} s={[0.2, 0.32, 0.2]} />
        </group>
        {/* Visage (vers +z, donc vers la caméra) */}
        {[-1, 1].map((cote) => (
          <group key={cote}>
            <Bloc c={c.yeux} p={[cote * 0.14, 0.78, 0.33]} s={[0.15, 0.19, 0.04]} />
            <Bloc c={c.reflet} p={[cote * 0.14 + 0.03, 0.83, 0.355]} s={[0.06, 0.06, 0.02]} />
            <Bloc c={c.reflet} p={[cote * 0.14 - 0.03, 0.74, 0.355]} s={[0.03, 0.03, 0.02]} />
            <Bloc c={c.joues} p={[cote * 0.25, 0.64, 0.3]} s={[0.12, 0.07, 0.04]} />
          </group>
        ))}
        <Bloc c={c.bouche} p={[0, 0.64, 0.34]} s={[0.1, 0.035, 0.03]} />
        <Bloc c={c.bouche} p={[-0.06, 0.66, 0.34]} s={[0.03, 0.04, 0.03]} />
        <Bloc c={c.bouche} p={[0.06, 0.66, 0.34]} s={[0.03, 0.04, 0.03]} />
        {/* Petite fleur rose sur la tête */}
        <group position={[0.08, 1.36, 0.05]} rotation={[0.25, 0, -0.2]}>
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2;
            return (
              <Bloc
                key={k}
                g="caillou"
                c={c.petale}
                p={[Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12]}
                s={[0.16, 0.07, 0.16]}
              />
            );
          })}
          <Bloc g="caillou" c={c.coeurFleur} p={[0, 0.03, 0]} s={[0.12, 0.08, 0.12]} />
        </group>
      </group>
    </group>
  );
}
