import { Canvas } from '@react-three/fiber';
import { HEROS } from '@foliii/content';
import { Ferme } from './scene/Ferme';

export function App() {
  const heros = HEROS.filter((h) => h.id === 'mimou' || h.id === 'poupi');
  return (
    <main>
      <h1 className="titre">Guinea Pig Foliii</h1>
      <Canvas
        orthographic
        shadows
        camera={{ position: [10, 10, 10], zoom: 70 }}
        style={{ position: 'absolute', inset: 0 }}
        role="img"
        aria-label="Mimou et Poupi sur une tuile d'herbe"
      >
        <Ferme heros={heros} />
      </Canvas>
      <p className="bulle">{heros.map((h) => h.nom).join(' et ')} t'attendent !</p>
    </main>
  );
}
