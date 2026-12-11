import { useEffect, useMemo, useRef, type JSX } from 'react';
import type { ThreeEvent } from '@react-three/fiber';
import type { DirectionalLight } from 'three';
import type { Heros, VISAGES } from '@foliii/content';
import { Ambiance } from './Ambiance';
import { Ciel } from './Ciel';
import { RenduMaquette } from './RenduMaquette';
import { CameraLibre } from './CameraLibre';
import {
  CochonPromeneur,
  SEUIL_GLISSE,
  type PositionEcran,
  type Positions,
} from './CochonPromeneur';
import { BarreSante } from './BarreSante';
import { HAUT_CABANE, Menage, Saletes, Sol } from './Decor';
import { CabaneModele, ClotureModele, CoinRepasModele, PiquouModele } from './DecorModeles';
import { GEO, MAT_INVISIBLE } from './partage';
import { PALETTES, type Palette } from './palettes';
import { GestionQualite, useQualite } from './Qualite';
import { CABANE, CACTUS, TAILLE, departs } from './plan';

export interface CochonEnScene {
  heros: Heros; // de @foliii/content (couleurs)
  /** N'est plus affichée dans la scène (seule la barre de santé reste). */
  humeur?: keyof typeof VISAGES | undefined;
  animation?: { emoji: string; n: number } | undefined; // n change à chaque action : petit saut + émoji qui s'envole
  /**
   * Santé de 0 à 100 (= `satisfaction()`) : petite barre au-dessus de la tête, verte, jaune
   * ou orange (seuils de `SOINS.humeur`). Pas de barre si absente.
   */
  sante?: number | undefined;
}

export type { PositionEcran };

export interface PrairieProps {
  cochons: CochonEnScene[];
  sale: boolean; // crottes / brins de foin par terre, balai et étincelles près de la cabane
  /** Propreté de la cabane de 0 à 100 : barre au-dessus du toit (mêmes couleurs que la santé). Cachée si absente. */
  propreteCabane?: number | undefined;
  selectionId: string | null;
  /** Appui sur un cochon d'Inde → son id ; appui sur le sol ou le décor → null. Un glissé ne choisit rien. */
  onSelection: (id: string | null) => void;
  /** Appui sur la cabane (zone généreuse, barre comprise) : la nettoyer. Sinon, la cabane compte comme le décor. */
  onCabane?: (() => void) | undefined;
  /** Ce cochon d'Inde s'arrête et se tourne vers la caméra (menu ouvert). */
  immobileId?: string | null | undefined;
  /**
   * Position à l'écran (px CSS, relative au canvas) du haut de la tête du cochon d'Inde
   * `immobileId`, appelée à chaque image où elle bouge de plus d'un demi-pixel.
   */
  onPositionEcran?: ((id: string, p: PositionEcran) => void) | undefined;
  /** Change de valeur → la caméra revient doucement à la vue de départ. */
  recentrer?: number | undefined;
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

/** Zone d'appui invisible de la cabane, plus large que le modèle (doigts d'enfant). */
const ZONE_CABANE = { largeur: 2.9, hauteur: 2.6, profondeur: 2.5 } as const;
/** Largeur (px) de la barre de propreté, un peu plus large que celle des cochons d'Inde. */
const LARGEUR_BARRE_CABANE = 64;

/** Sol invisible, plus grand que l'écran : un appui hors des cochons d'Inde le touche. */
const TAILLE_SOL_APPUI = 200;

/**
 * La Prairie (à poser dans un `<Canvas orthographic shadows>`, caméra en [10, 10, 10] et zoom
 * de `zoomPrairie`) : sol en tuiles, cabane de jardin, clôture, coin repas, cactus kawaii, les
 * cochons d'Inde qui se promènent, et la caméra libre (tourner, zoomer, recentrer).
 */
export function Prairie({
  cochons,
  sale,
  propreteCabane,
  selectionId,
  onSelection,
  onCabane,
  immobileId = null,
  onPositionEcran,
  recentrer,
  mouvementReduit = false,
}: PrairieProps): JSX.Element {
  const palette = PALETTES.prairie;
  const positions = useRef<Positions>(new Map());
  const points = useMemo(() => departs(cochons.length), [cochons.length]);
  const curseurCabane = useRef(false);

  useEffect(
    () => () => {
      if (curseurCabane.current) document.body.style.cursor = '';
    },
    [],
  );

  const appuiSol = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    onSelection(null);
  };

  const appuiCabane = (ev: ThreeEvent<MouseEvent>) => {
    ev.stopPropagation();
    if (ev.delta > SEUIL_GLISSE) return;
    if (onCabane) onCabane();
    else onSelection(null);
  };

  return (
    <GestionQualite>
      <CameraLibre
        recentrer={recentrer}
        mouvementReduit={mouvementReduit}
        suivi={{ id: immobileId, positions }}
      />
      <Ciel palette={palette} />
      <RenduMaquette palette={palette} />
      <hemisphereLight args={[palette.lumiere.ciel, palette.lumiere.sol, 1.4]} />
      <Soleil palette={palette} />
      <Sol palette={palette} />
      <Ambiance palette={palette} immobile={mouvementReduit} />
      <ClotureModele palette={palette} />
      <mesh
        geometry={GEO.cube}
        material={MAT_INVISIBLE}
        scale={[TAILLE_SOL_APPUI, 0.01, TAILLE_SOL_APPUI]}
        position={[0, -0.02, 0]}
        onClick={appuiSol}
      />
      <group
        onClick={appuiCabane}
        onPointerOver={(ev) => {
          if (!onCabane) return;
          ev.stopPropagation();
          document.body.style.cursor = 'pointer';
          curseurCabane.current = true;
        }}
        onPointerOut={() => {
          if (curseurCabane.current) document.body.style.cursor = '';
          curseurCabane.current = false;
        }}
      >
        <CabaneModele palette={palette} />
        <mesh
          geometry={GEO.cube}
          material={MAT_INVISIBLE}
          scale={[ZONE_CABANE.largeur, ZONE_CABANE.hauteur, ZONE_CABANE.profondeur]}
          position={[CABANE.x, ZONE_CABANE.hauteur / 2, CABANE.z + 0.15]}
        />
        {propreteCabane !== undefined && (
          <group position={[CABANE.x, 0, CABANE.z]}>
            <BarreSante
              sante={propreteCabane}
              palette={palette}
              tete={HAUT_CABANE}
              largeur={LARGEUR_BARRE_CABANE}
            />
          </group>
        )}
      </group>
      <CoinRepasModele palette={palette} />
      <PiquouModele
        palette={palette}
        position={[CACTUS.x, 0, CACTUS.z]}
        immobile={mouvementReduit}
      />
      {sale && <Saletes palette={palette} />}
      {sale && <Menage palette={palette} immobile={mouvementReduit} />}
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
          immobile={cochon.heros.id === immobileId}
          onPositionEcran={onPositionEcran}
        />
      ))}
    </GestionQualite>
  );
}

/**
 * Soleil doux : ombres floues filtrées par la carte graphique (PCF, bords lisses, pas de
 * gros pixels), carte d'ombre et flou selon la qualité. Les ombres « PCSS » ont été retirées :
 * sur téléphone, elles laissaient des carrés clairs et des bords en escalier sous les cochons.
 */
function Soleil({ palette }: { palette: Palette }) {
  const q = useQualite();
  const lumiere = useRef<DirectionalLight>(null);
  useEffect(() => {
    const l = lumiere.current;
    if (!l) return;
    // Nouvelle taille de carte d'ombre : l'ancienne est libérée, Three.js la recrée.
    l.shadow.mapSize.set(q.ombre, q.ombre);
    l.shadow.map?.dispose();
    l.shadow.map = null;
  }, [q.ombre]);
  return (
    <>
      <directionalLight
        ref={lumiere}
        position={[-4, 10, 6]}
        intensity={2.0}
        color={palette.lumiere.soleil}
        castShadow
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={q.rayonOmbre}
        shadow-intensity={0.6}
      />
    </>
  );
}
