/**
 * Page de démonstration de la scène (serveur de développement : `/src/scene/galerie.html`),
 * pour regarder et capturer les modèles sans l'interface :
 * - `?vue=types` (défaut) : la galerie de toutes les races, les héros et un bébé ;
 * - `?vue=ferme` : la Prairie avec 8 cochons d'Inde (dont des bébés) et une naissance au nid ;
 * - `?vue=naissance` : la Prairie, puis un bébé (Doré) qui apparaît avec un ressort (`?delai=` ms).
 */
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Canvas } from '@react-three/fiber';
import type { TypeId } from '@foliii/content';
import { Cadrage } from '../ui/Cadrage';
import { FOV_PRAIRIE } from './CameraLibre';
import { Galerie } from './Galerie';
import { Prairie, type CochonEnScene } from './Prairie';
import '@fontsource-variable/nunito';

const params = new URLSearchParams(location.search);
const vue = params.get('vue') ?? 'types';
/** `?races=peruvien,sheltie` : seulement ces races, vues de plus près. */
/** `?delai=…` (ms) : moment où le bébé de `?vue=naissance` arrive. */
const delai = Number(params.get('delai') ?? 1000);
const races = params.get('races')?.split(',') as TypeId[] | undefined;

const bebe = (n: number, type: TypeId, taille: number, sante = 85): CochonEnScene => ({
  id: `bebe-${n}`,
  type,
  taille,
  sante,
});

const FERME: CochonEnScene[] = [
  { id: 'popcorn', type: 'popcorn', sante: 90 },
  { id: 'chocolat', type: 'chocolat', sante: 80 },
  bebe(1, 'couronne', 1, 70),
  bebe(2, 'americain', 0.8),
  bebe(3, 'abyssin', 0.55),
  bebe(4, 'teddy', 1, 50),
  bebe(5, 'peruvien', 1),
  bebe(6, 'skinny', 0.7),
];

function Ferme() {
  const naissance = vue === 'naissance';
  const [cochons, setCochons] = useState(naissance ? FERME.slice(0, 6) : FERME);
  const [progression, setProgression] = useState(0.62);
  useEffect(() => {
    if (!naissance) return;
    const t = setTimeout(() => setCochons(FERME.slice(0, 6).concat(bebe(7, 'dore', 0.55))), delai);
    return () => clearTimeout(t);
  }, [naissance]);
  return (
    <Prairie
      cochons={cochons}
      sale={false}
      propreteCabane={80}
      selectionId={null}
      onSelection={() => {}}
      nid={naissance ? null : { parents: ['popcorn', 'chocolat'], progression }}
      onToucherNid={() => setProgression((p) => (p >= 1 ? 0 : Math.min(1, p + 0.2)))}
    />
  );
}

/** En portrait, la caméra de la galerie recule pour que toute la largeur tienne. */
const recul = (races ? 6.5 : 10) * Math.max(1, (1.25 * innerHeight) / innerWidth);

function Vitrine() {
  if (vue === 'types') {
    return (
      <Canvas shadows="percentage" camera={{ position: [recul, recul, recul], fov: 30 }}>
        <color attach="background" args={['#e4ecef']} />
        <Galerie filtre={races} colonnes={races ? 4 : undefined} />
      </Canvas>
    );
  }
  return (
    <Canvas
      shadows="percentage"
      camera={{ position: [10, 10, 10], fov: FOV_PRAIRIE, near: 1, far: 400 }}
    >
      <Cadrage />
      <Ferme />
    </Canvas>
  );
}

createRoot(document.getElementById('racine')!).render(<Vitrine />);
