/** Tuile d'herbe façon blocs : dessus vert, côtés terre. */
export function TuileHerbe() {
  return (
    <group>
      <mesh position={[0, -0.5, 0]} receiveShadow>
        <boxGeometry args={[4, 1, 4]} />
        <meshStandardMaterial color="#8b5a2b" flatShading />
      </mesh>
      <mesh position={[0, 0.1, 0]} receiveShadow>
        <boxGeometry args={[4, 0.2, 4]} />
        <meshStandardMaterial color="#7ccf4a" flatShading />
      </mesh>
    </group>
  );
}
