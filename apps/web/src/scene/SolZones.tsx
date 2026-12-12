import { useLayoutEffect, useMemo, useRef } from 'react';
import { Color, Object3D, type InstancedMesh } from 'three';
import type { CaseZone } from '@foliii/content';
import { EPAISSEUR_TUILE, GEO_TUILE, materiauDesTuiles } from './Decor';
import { boite, mat } from './partage';
import type { Palette } from './palettes';
import { couleurTuile } from './tuiles';
import { debordsSocle, rectZone, type RectZone } from './zonesPlan';

/** Case (0, 0) : la ferme, déjà dessinée par `Sol`. */
const FERME: CaseZone = { colonne: 0, rangee: 0 };

/**
 * Sol des zones de terrain collées à la ferme (monde plus grand) : les mêmes tuiles en mosaïque
 * que l'île de la ferme (même géométrie, même matériau, damier calé sur le monde : aucune
 * couture), en un seul appel de dessin pour toutes les zones, posées sur le même socle (couche
 * d'herbe, tranche de terre). Chaque socle passe un peu sous ses voisines (`debordsSocle`) : la
 * jonction ne se voit pas. Décor qui ne bouge pas : à poser dans un `Fige` dont la clé change
 * avec les zones et la taille de la ferme.
 */
export function SolZones({
  palette,
  zones,
  taille,
}: {
  palette: Palette;
  /** Les zones achetées (sans la ferme), cases de la grille des zones. */
  zones: readonly CaseZone[];
  /** Côté de la ferme (8 à 14) : les zones s'écartent quand elle grandit. */
  taille: number;
}) {
  const ref = useRef<InstancedMesh>(null);
  const rects = useMemo(() => zones.map((z) => rectZone(z, taille)), [zones, taille]);
  const nombre = rects.reduce((n, r) => n + (r.xMax - r.xMin) * (r.zMax - r.zMin), 0);

  useLayoutEffect(() => {
    const tuiles = ref.current;
    if (!tuiles) return;
    const o = new Object3D();
    const couleur = new Color();
    let n = 0;
    for (const r of rects) {
      for (let x = r.xMin + 0.5; x < r.xMax; x++) {
        for (let z = r.zMin + 0.5; z < r.zMax; z++) {
          o.position.set(x, -EPAISSEUR_TUILE / 2, z);
          o.updateMatrix();
          tuiles.setMatrixAt(n, o.matrix);
          tuiles.setColorAt(n, couleur.set(couleurTuile(palette, 'herbe', x, z)));
          n++;
        }
      }
    }
    tuiles.instanceMatrix.needsUpdate = true;
    if (tuiles.instanceColor) tuiles.instanceColor.needsUpdate = true;
  }, [rects, palette]);

  if (zones.length === 0) return null;
  const voisines = [FERME, ...zones];
  return (
    <group name="sol-zones">
      <instancedMesh
        key={nombre}
        ref={ref}
        args={[GEO_TUILE, materiauDesTuiles(), nombre]}
        receiveShadow
      />
      {zones.map((z, k) => (
        <SocleZone
          key={`${z.colonne},${z.rangee}`}
          palette={palette}
          rect={rects[k]!}
          deborde={debordsSocle(z, voisines)}
        />
      ))}
    </group>
  );
}

/** Le socle d'une zone : mêmes trois couches que celui de l'île (Sol, Decor.tsx). */
function SocleZone({
  palette,
  rect,
  deborde,
}: {
  palette: Palette;
  rect: RectZone;
  deborde: ReturnType<typeof debordsSocle>;
}) {
  const s = palette.sol;
  const xMin = rect.xMin - deborde.gauche;
  const xMax = rect.xMax + deborde.droite;
  const zMin = rect.zMin - deborde.fond;
  const zMax = rect.zMax + deborde.devant;
  const l = xMax - xMin;
  const p = zMax - zMin;
  return (
    <group position={[(xMin + xMax) / 2, 0, (zMin + zMax) / 2]}>
      <mesh
        geometry={boite(l + 0.06, 0.3, p + 0.06, 0.15, 6)}
        material={mat(s.joint)}
        position={[0, -0.21, 0]}
        receiveShadow
      />
      <mesh
        geometry={boite(l + 0.02, 0.55, p + 0.02, 0.27, 6)}
        material={mat(s.terre)}
        position={[0, -0.6, 0]}
      />
      <mesh
        geometry={boite(l - 0.16, 0.3, p - 0.16, 0.15, 6)}
        material={mat(s.terreFoncee)}
        position={[0, -0.95, 0]}
      />
    </group>
  );
}
