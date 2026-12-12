import { useEffect, useRef, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import { CapsuleGeometry, LatheGeometry, Vector2, type BufferGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { BarreSante } from './BarreSante';
import { HAUT_COCHON, SEUIL_GLISSE } from './CochonPromeneur';
import { GEO, MAT_INVISIBLE, OmbreDouce, matPelage } from './partage';
import type { Palette } from './palettes';
import { NID } from './plan';

/** La naissance en cours, vue par la scène. */
export interface NidEnScene {
  /** Ids des deux parents : ils se blottissent dans le nid. */
  parents: readonly [string, string];
  /** Avancement de 0 (début) à 1 (naissance) : `progressionNid(ferme, maintenant).progression`. */
  progression: number;
}

/** Hauteur du bord du panier (unités). */
const HAUT_PANIER = 0.36;
/** Largeur (px) de la barre du nid : comme celle de la cabane. */
const LARGEUR_BARRE_NID = 64;
/** Zone d'appui : un peu plus large que le panier, et haute pour couvrir la barre. */
export const ZONE_NID = { rayon: NID.rayon + 0.2, hauteur: HAUT_COCHON + 0.5 } as const;

let geoPanier: BufferGeometry | null = null;

/**
 * Panier rond en feutre (rayon 1, posé au sol) : fond plat, paroi bombée, bord roulé tout rond.
 * Profil tourné (lathe) avec assez de segments : aucune arête vive.
 */
function panier(): BufferGeometry {
  if (geoPanier) return geoPanier;
  const profil: Array<[number, number]> = [
    [0, 0.14],
    [0.6, 0.14],
    [0.74, 0.17],
    [0.8, 0.24],
    [0.82, 0.32],
    // Bord roulé
    [0.85, 0.37],
    [0.91, 0.39],
    [0.97, 0.37],
    [1.0, 0.32],
    // Paroi extérieure bombée
    [1.0, 0.22],
    [0.98, 0.12],
    [0.94, 0.04],
    [0.88, 0.005],
    [0, 0],
  ];
  // Le tour se fait de l'extérieur vers l'intérieur pour des faces tournées vers le dehors.
  const points = profil.reverse().map(([r, y]) => new Vector2(r, (y / 0.39) * HAUT_PANIER));
  geoPanier = new LatheGeometry(points, 48);
  geoPanier.computeVertexNormals();
  return geoPanier;
}

let geoFoin: BufferGeometry | null = null;

/** Boudins de foin doux posés en couronne sur le coussin, contre le bord (une seule géométrie : un seul appel de dessin). */
function foin(): BufferGeometry {
  if (geoFoin) return geoFoin;
  const boudins: BufferGeometry[] = [];
  const n = 11;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.3;
    const g = new CapsuleGeometry(0.075, 0.22 + (k % 3) * 0.06, 6, 12);
    // Couché le long du bord, un peu penché, toujours le même (pas de hasard).
    g.rotateZ(Math.PI / 2);
    g.rotateY(-a + Math.PI / 2 + ((k % 2) - 0.5) * 0.5);
    g.translate(Math.cos(a) * 0.66, 0.3 + (k % 2) * 0.03, Math.sin(a) * 0.66);
    boudins.push(g);
  }
  geoFoin = mergeGeometries(boudins) ?? new CapsuleGeometry(0.05, 0.2, 6, 12);
  return geoFoin;
}

/**
 * Nid douillet (naissances) : un panier rond en feutre près de la cabane, un coussin pastel et
 * des boudins de foin doux sur le bord. Pendant une naissance, une barre de progression (avec
 * un petit biberon) flotte au-dessus. Touchable : `onToucher` (l'interface dit « Naissance dans
 * 3 min »). Sans `onToucher`, un appui compte comme le décor (`onAutre`).
 */
export function NidDouillet({
  palette,
  nid,
  onToucher,
  onAutre,
}: {
  palette: Palette;
  nid: NidEnScene | null;
  onToucher?: (() => void) | undefined;
  onAutre?: (() => void) | undefined;
}): JSX.Element {
  const c = palette.nid;
  const curseur = useRef(false);
  useEffect(
    () => () => {
      if (curseur.current) document.body.style.cursor = '';
    },
    [],
  );
  const appui = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onToucher) onToucher();
    else onAutre?.();
  };
  const r = NID.rayon;
  return (
    <group
      name="nid"
      position={[NID.x, 0, NID.z]}
      onClick={appui}
      onPointerOver={(ev) => {
        if (!onToucher) return;
        ev.stopPropagation();
        document.body.style.cursor = 'pointer';
        curseur.current = true;
      }}
      onPointerOut={() => {
        if (curseur.current) document.body.style.cursor = '';
        curseur.current = false;
      }}
    >
      <OmbreDouce c={palette.lumiere.ombre} s={[r * 2.5, r * 2.5]} opacite={0.42} />
      <mesh
        geometry={panier()}
        material={matPelage(c.panier, c.coussinClair)}
        scale={[r, 1, r]}
        castShadow
        receiveShadow
      />
      {/* Bord roulé plus foncé, bien dodu */}
      <mesh
        geometry={GEO.tore}
        material={matPelage(c.panierBord, c.panier)}
        scale={[r * 1.84, 1.1, r * 1.84]}
        position={[0, HAUT_PANIER - 0.03, 0]}
        castShadow
      />
      {/* Coussin rond et moelleux au fond */}
      <mesh
        geometry={GEO.boule}
        material={matPelage(c.coussin, c.coussinClair)}
        scale={[r * 1.55, 0.22, r * 1.55]}
        position={[0, 0.17, 0]}
        receiveShadow
      />
      <mesh
        geometry={foin()}
        material={matPelage(c.foin, c.foinClair)}
        scale={[r, 1, r]}
        castShadow
      />
      {/* Zone d'appui invisible, barre comprise */}
      <mesh
        geometry={GEO.cylindre}
        material={MAT_INVISIBLE}
        scale={[ZONE_NID.rayon * 2, ZONE_NID.hauteur, ZONE_NID.rayon * 2]}
        position={[0, ZONE_NID.hauteur / 2, 0]}
      />
      {nid && (
        <BarreSante
          sante={Math.min(1, Math.max(0, nid.progression)) * 100}
          palette={palette}
          tete={HAUT_COCHON * 0.92}
          largeur={LARGEUR_BARRE_NID}
          icone="biberon"
          couleur={c.barre}
        />
      )}
    </group>
  );
}
