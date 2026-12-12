import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import { Bloc, OmbreDouce } from './partage';
import type { Palette } from './palettes';

interface Props {
  palette: Palette;
  position: readonly [number, number, number];
  /** Mouvement réduit : Piquou reste immobile, le bras levé pour dire bonjour. */
  immobile?: boolean;
  /** Faux : pas d'ombre douce (un `ObjetPose` la dessine au sol à sa place). */
  ombre?: boolean;
}

/**
 * Le cactus kawaii, mascotte du jeu : gros yeux brillants, joues roses, petite fleur rose,
 * petits bras. Il se balance doucement et agite un bras pour dire bonjour.
 * Il regarde vers la caméra isométrique.
 */
export function Cactus({ palette, position, immobile = false, ombre = true }: Props) {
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
      {ombre && <OmbreDouce c={palette.lumiere.ombre} s={[1.3, 1.3]} />}
      {/* Pot en terre cuite, rebord arrondi */}
      <Bloc g="pot" c={c.pot} p={[0, 0.25, 0]} s={[0.8, 0.5, 0.8]} ombre />
      <Bloc g="tore" c={c.potBord} p={[0, 0.5, 0]} s={[0.84, 1.1, 0.84]} />
      <Bloc g="cylindre" c={c.potBord} p={[0, 0.5, 0]} s={[0.84, 0.1, 0.84]} />
      <group ref={corps} position={[0, 0.5, 0]}>
        {/* Corps en gélule toute ronde */}
        <Bloc
          g="capsule"
          c={c.corps}
          f="pelage"
          v={c.corpsClair}
          p={[0, 0.62, 0]}
          s={[0.68, 0.5, 0.68]}
          ombre
        />
        {/* Côtes plus claires, sur les côtés (le devant garde le visage) */}
        {[-2.5, -1.5, 1.5, 2.5].map((a) => (
          <Bloc
            key={a}
            g="capsule"
            c={c.corpsClair}
            p={[Math.sin(a) * 0.325, 0.6, Math.cos(a) * 0.325]}
            s={[0.08, 0.34, 0.08]}
          />
        ))}
        {/* Bras gauche, levé tranquille */}
        <group position={[-0.3, 0.55, 0]} rotation={[0, 0, 0.5]}>
          <Bloc
            g="capsule"
            c={c.corps}
            f="pelage"
            v={c.corpsClair}
            p={[-0.14, 0, 0]}
            s={[0.2, 0.16, 0.2]}
            r={[0, 0, Math.PI / 2]}
          />
          <Bloc
            g="capsule"
            c={c.corps}
            f="pelage"
            v={c.corpsClair}
            p={[-0.24, 0.13, 0]}
            s={[0.2, 0.2, 0.2]}
          />
        </group>
        {/* Bras droit qui salue */}
        <group ref={bras} position={[0.3, 0.55, 0]}>
          <Bloc
            g="capsule"
            c={c.corps}
            f="pelage"
            v={c.corpsClair}
            p={[0.14, 0, 0]}
            s={[0.2, 0.16, 0.2]}
            r={[0, 0, Math.PI / 2]}
          />
          <Bloc
            g="capsule"
            c={c.corps}
            f="pelage"
            v={c.corpsClair}
            p={[0.24, 0.13, 0]}
            s={[0.2, 0.2, 0.2]}
          />
        </group>
        {/* Visage (vers +z, donc vers la caméra) : gros yeux brillants, joues, sourire */}
        {[-1, 1].map((cote) => (
          <group key={cote}>
            <group position={[cote * 0.13, 0.8, 0.31]} rotation={[0, cote * 0.38, 0]}>
              <Bloc g="bille" f="brillant" c={c.yeux} s={[0.15, 0.18, 0.07]} />
              <Bloc
                g="bille"
                f="lumineux"
                c={c.reflet}
                p={[0.025, 0.04, 0.03]}
                s={[0.055, 0.055, 0.02]}
              />
              <Bloc
                g="bille"
                f="lumineux"
                c={c.reflet}
                p={[-0.03, -0.04, 0.03]}
                s={[0.025, 0.025, 0.015]}
              />
            </group>
            <Bloc
              g="bille"
              c={c.joues}
              p={[cote * 0.23, 0.66, 0.27]}
              r={[0, cote * 0.7, 0]}
              s={[0.12, 0.07, 0.03]}
            />
          </group>
        ))}
        <Bloc g="sourire" c={c.bouche} p={[0, 0.68, 0.335]} s={[0.1, 0.07, 0.06]} />
        {/* Petite fleur rose sur la tête */}
        <group position={[0.08, 1.12, 0.04]} rotation={[0.25, 0, -0.2]}>
          {[0, 1, 2, 3, 4].map((k) => {
            const a = (k / 5) * Math.PI * 2;
            return (
              <Bloc
                key={k}
                g="bille"
                c={c.petale}
                p={[Math.cos(a) * 0.1, 0, Math.sin(a) * 0.1]}
                s={[0.15, 0.07, 0.15]}
              />
            );
          })}
          <Bloc g="bille" c={c.coeurFleur} p={[0, 0.03, 0]} s={[0.1, 0.07, 0.1]} />
        </group>
      </group>
    </group>
  );
}
