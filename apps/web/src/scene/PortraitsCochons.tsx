import { Suspense, useRef, useState, type JSX } from 'react';
import { Canvas, useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import type { TypeId } from '@foliii/content';
import { CochonModele } from './CochonModele';
import { MODELES } from './Modele';
import { PALETTES } from './palettes';

export interface Modele3D {
  id: string;
  type: TypeId;
}

/** Les portraits déjà pris : le même cochon d'Inde ne pose qu'une fois. */
const pris = new Map<string, string>();
const cle = (c: Modele3D) => `${c.type}/${c.id}`;
export const portraitPris = (c: Modele3D): string | undefined => pris.get(cle(c));

/**
 * Le portrait 3D de chaque cochon d'Inde de la ferme, pris l'un après l'autre par un seul petit
 * rendu caché (un par vignette épuiserait le téléphone). `onPris` à chaque nouveau portrait.
 */
export function PortraitsCochons({
  cochons,
  onPris,
}: {
  cochons: readonly Modele3D[];
  onPris: () => void;
}): JSX.Element | null {
  const [, encore] = useState(0);
  const c = cochons.find((q) => !pris.has(cle(q)));
  if (!c) return null;
  return (
    <div className="portraits-cochons" aria-hidden="true">
      <Canvas
        dpr={2}
        gl={{ alpha: true, antialias: true, preserveDrawingBuffer: true }}
        camera={{ position: [1.5, 1, 1.9], fov: 26 }}
        onCreated={({ camera }) => camera.lookAt(0, 0.42, 0)}
      >
        <hemisphereLight args={['#ffffff', '#e8d3b0', 1.9]} />
        <directionalLight position={[2, 4, 3]} intensity={1.7} />
        <Suspense fallback={null}>
          <Pose
            key={cle(c)}
            cochon={c}
            onImage={(url) => {
              pris.set(cle(c), url);
              encore((n) => n + 1);
              onPris();
            }}
          />
        </Suspense>
      </Canvas>
    </div>
  );
}

function Pose({ cochon, onImage }: { cochon: Modele3D; onImage: (url: string) => void }) {
  // Attend le vrai modèle : jamais le portrait du modèle de secours.
  useGLTF(MODELES.cochon, false, true);
  const images = useRef(0);
  useFrame(({ gl }) => {
    // L'image précédente est celle de ce cochon d'Inde.
    if (++images.current === 3) onImage(gl.domElement.toDataURL());
  });
  return <CochonModele graine={cochon.id} type={cochon.type} palette={PALETTES.prairie} />;
}
