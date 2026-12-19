import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Object3D } from 'three';
import {
  chercherObjet,
  nomObjet,
  repereObjet,
  reperesTuto,
  type NomRepere,
  type Reperes,
} from './reperesTuto';

/** Un objet trouvé est relu dans la scène toutes ces images (il a pu partir, ou un autre venir). */
const RELIRE_TOUTES = 30;

/**
 * Dans le Canvas : calcule à chaque image la position écran des repères demandés par le tuto
 * (voir reperesTuto.ts). Ne dessine rien et ne provoque aucun rendu React.
 */
export function ReperesTuto({ reperes = reperesTuto }: { reperes?: Reperes }) {
  const cache = useRef(new Map<string, { objet: Object3D | null; image: number }>());
  const image = useRef(0);
  useFrame(({ scene, camera, size }) => {
    const demandes = reperes.demandes();
    if (demandes.length === 0) return;
    const n = ++image.current;
    for (const nom of demandes as NomRepere[]) {
      const cle = nomObjet(nom, reperes.cochonEnvie());
      if (!cle) {
        reperes.ecrire(nom, null);
        continue;
      }
      const id = JSON.stringify(cle);
      let entree = cache.current.get(id);
      const perdu = entree?.objet && entree.objet.parent === null;
      if (!entree || perdu || n - entree.image >= RELIRE_TOUTES) {
        entree = { objet: chercherObjet(scene, cle), image: n };
        cache.current.set(id, entree);
      }
      reperes.ecrire(nom, entree.objet ? repereObjet(entree.objet, camera, size) : null);
    }
  });
  return null;
}
