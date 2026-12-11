import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { Heros } from '@foliii/content';

interface Props {
  heros: Heros;
  position: [number, number, number];
  rotationY: number;
}

/** Cochon d'Inde low-poly construit en code : corps, tête, oreilles, yeux, pattes. */
export function CochonLowPoly({ heros, position, rotationY }: Props) {
  const ref = useRef<Group>(null);
  const { pelage, taches } = heros.couleurs;

  // Petite respiration pour qu'il ait l'air vivant.
  useFrame(({ clock }) => {
    if (ref.current) ref.current.scale.y = 1 + Math.sin(clock.elapsedTime * 3 + position[0]) * 0.03;
  });

  return (
    <group ref={ref} position={position} rotation={[0, rotationY, 0]} name={heros.nom}>
      <mesh castShadow position={[0, 0.05, 0]}>
        <dodecahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color={pelage} flatShading />
      </mesh>
      <mesh castShadow position={[0.1, 0.2, -0.25]} scale={[0.8, 0.6, 0.8]}>
        <dodecahedronGeometry args={[0.4, 0]} />
        <meshStandardMaterial color={taches} flatShading />
      </mesh>
      <mesh castShadow position={[0, 0.15, 0.55]}>
        <dodecahedronGeometry args={[0.36, 0]} />
        <meshStandardMaterial color={pelage} flatShading />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.24, 0.45, 0.5]} rotation={[0, 0, s * 0.5]}>
            <boxGeometry args={[0.16, 0.06, 0.12]} />
            <meshStandardMaterial color={taches} flatShading />
          </mesh>
          <mesh position={[s * 0.15, 0.25, 0.85]}>
            <boxGeometry args={[0.08, 0.08, 0.04]} />
            <meshStandardMaterial color="#1b1b1b" />
          </mesh>
          {[-1, 1].map((z) => (
            <mesh key={z} position={[s * 0.28, -0.42, z * 0.28]}>
              <boxGeometry args={[0.12, 0.12, 0.12]} />
              <meshStandardMaterial color="#f2b8a0" flatShading />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 0.08, 0.9]}>
        <boxGeometry args={[0.1, 0.07, 0.04]} />
        <meshStandardMaterial color="#f28aa0" />
      </mesh>
    </group>
  );
}
