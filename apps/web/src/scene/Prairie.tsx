import { useMemo, useRef, type JSX } from 'react';
import type { Heros, VISAGES } from '@foliii/content';
import { Cactus } from './Cactus';
import { CochonPromeneur, type Positions } from './CochonPromeneur';
import { Cabane, CoinRepas, Cloture, Saletes, Sol } from './Decor';
import { PALETTES } from './palettes';
import { CACTUS, TAILLE, departs } from './plan';

export interface CochonEnScene {
  heros: Heros; // de @foliii/content (couleurs)
  humeur: keyof typeof VISAGES; // 'content' | 'bof' | 'triste'
  animation?: { emoji: string; n: number } | undefined; // n change à chaque action : petit saut + émoji qui s'envole
}

export interface PrairieProps {
  cochons: CochonEnScene[];
  sale: boolean; // crottes / brins de foin par terre
  selectionId: string | null;
  onSelection: (id: string) => void; // appui sur un cochon d'Inde
  /**
   * Réduction des mouvements (à brancher sur `prefers-reduced-motion`) : pas de saut,
   * l'émoji de l'action reste immobile 1 s, Piquou ne se balance plus, et les cochons d'Inde
   * se déplacent moins souvent. Faux par défaut.
   */
  mouvementReduit?: boolean;
}

/** Encombrement à l'écran de la Prairie vue en isométrique, en unités de la scène. */
const LARGEUR_ECRAN = TAILLE * Math.SQRT2 + 0.9;
const HAUTEUR_ECRAN = 8.6;

/**
 * Zoom conseillé de la caméra orthographique (position [10, 10, 10]) pour que toute la Prairie
 * tienne à l'écran. `part` = part de la hauteur laissée à la scène (le reste pour l'interface).
 * Exemples : tablette 1024 × 768 → 64 ; téléphone 412 × 915 → 33.
 */
export function zoomPrairie(largeur: number, hauteur: number, part = 0.72): number {
  return Math.max(
    10,
    Math.floor(Math.min(largeur / LARGEUR_ECRAN, (hauteur * part) / HAUTEUR_ECRAN)),
  );
}

/**
 * La Prairie du jalon J1 (à poser dans un `<Canvas orthographic shadows>`) : sol en tuiles,
 * cabane de jardin, clôture, coin repas, cactus kawaii, et les cochons d'Inde qui se promènent.
 */
export function Prairie({
  cochons,
  sale,
  selectionId,
  onSelection,
  mouvementReduit = false,
}: PrairieProps): JSX.Element {
  const palette = PALETTES.prairie;
  const positions = useRef<Positions>(new Map());
  const points = useMemo(() => departs(cochons.length), [cochons.length]);
  return (
    <>
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.6]} />
      <directionalLight
        position={[-4, 10, 6]}
        intensity={1.9}
        color={palette.lumiere.soleil}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0005}
      />
      <Sol palette={palette} />
      <Cloture palette={palette} />
      <Cabane palette={palette} />
      <CoinRepas palette={palette} />
      <Cactus palette={palette} position={[CACTUS.x, 0, CACTUS.z]} immobile={mouvementReduit} />
      {sale && <Saletes palette={palette} />}
      {cochons.map((cochon, index) => (
        <CochonPromeneur
          key={cochon.heros.id}
          cochon={cochon}
          index={index}
          depart={points[index] ?? [0, 0]}
          palette={palette}
          selectionne={cochon.heros.id === selectionId}
          onSelection={onSelection}
          positions={positions}
          mouvementReduit={mouvementReduit}
        />
      ))}
    </>
  );
}
