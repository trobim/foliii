import { useLayoutEffect, useRef, type JSX, type ReactNode } from 'react';
import { BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, type Material } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Clé de regroupement d'un maillage : seuls ceux qui partagent la même matière, les mêmes
 * réglages d'ombre et la même forme de données peuvent être fusionnés sans rien changer à l'image.
 */
export function cleFusion(m: Mesh): string | null {
  if (m instanceof InstancedMesh || Array.isArray(m.material)) return null;
  const mat = m.material as Material;
  // Les matières transparentes sont triées objet par objet : on les laisse telles quelles.
  if (mat.transparent || !m.visible) return null;
  // Un miroir (échelle négative) retournerait les faces une fois fusionné.
  if (m.matrixWorld.determinant() <= 0) return null;
  const g = m.geometry;
  const attributs = Object.keys(g.attributes).sort().join(',');
  // (Les groupes d'une géométrie ne comptent pas : une seule matière dessine tout le maillage.)
  if (Object.keys(g.morphAttributes).length > 0) return null;
  return [mat.uuid, m.castShadow, m.receiveShadow, g.index ? 'i' : 'n', attributs].join('|');
}

/**
 * Décor figé : tout ce qui est dessiné dedans et ne bouge jamais (fleurs, mousses, panneaux…)
 * est fusionné, après le premier affichage, en un maillage par matière. Mêmes formes, mêmes
 * matières, mêmes ombres, donc la même image, mais un appel de dessin par couleur au lieu d'un
 * par petite boule. À ne pas utiliser autour de ce qui bouge, se touche ou change d'aspect :
 * la fusion est faite une seule fois, au montage (un changement de palette ou d'enfant ensuite
 * ne serait pas vu). Pour la refaire, changer la `key` du Fige.
 */
export function Fige({ children }: { children: ReactNode }): JSX.Element {
  const ref = useRef<Group>(null);
  useLayoutEffect(() => {
    const racine = ref.current;
    if (!racine) return;
    racine.updateWorldMatrix(true, true);
    const versRacine = racine.matrixWorld.clone().invert();
    const paquets = new Map<string, { exemple: Mesh; sources: Mesh[] }>();
    racine.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const cle = cleFusion(o);
      if (cle === null) return;
      const p = paquets.get(cle);
      if (p) p.sources.push(o);
      else paquets.set(cle, { exemple: o, sources: [o] });
    });
    const fusionnes: Mesh[] = [];
    const caches: Mesh[] = [];
    const m = new Matrix4();
    for (const { exemple, sources } of paquets.values()) {
      if (sources.length < 2) continue;
      const geos: BufferGeometry[] = sources.map((s) =>
        s.geometry.clone().applyMatrix4(m.multiplyMatrices(versRacine, s.matrixWorld)),
      );
      const geo = mergeGeometries(geos);
      for (const g of geos) g.dispose();
      if (!geo) continue;
      const fusion = new Mesh(geo, exemple.material);
      fusion.castShadow = exemple.castShadow;
      fusion.receiveShadow = exemple.receiveShadow;
      fusion.renderOrder = exemple.renderOrder;
      fusion.name = 'fige';
      fusionnes.push(fusion);
      for (const s of sources) {
        s.visible = false;
        caches.push(s);
      }
    }
    for (const f of fusionnes) racine.add(f);
    return () => {
      for (const f of fusionnes) {
        racine.remove(f);
        f.geometry.dispose();
      }
      for (const s of caches) s.visible = true;
    };
  }, []);
  return <group ref={ref}>{children}</group>;
}
