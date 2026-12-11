import type { Heros } from '@foliii/content';
import { CochonLowPoly } from './CochonLowPoly';
import { TuileHerbe } from './TuileHerbe';

/** Première scène : une tuile d'herbe en vue isométrique, avec Mimou et Poupi. */
export function Ferme({ heros }: { heros: readonly Heros[] }) {
  return (
    <>
      <ambientLight intensity={0.7} />
      <directionalLight position={[5, 10, 4]} intensity={1.6} castShadow />
      <TuileHerbe />
      {heros.map((h, i) => (
        <CochonLowPoly
          key={h.id}
          heros={h}
          position={[i === 0 ? -0.9 : 0.9, 0.5, i === 0 ? 0.3 : -0.3]}
          rotationY={i === 0 ? 0.6 : -2.4}
        />
      ))}
    </>
  );
}
