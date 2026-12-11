import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { SOINS } from '@foliii/content';
import type { Group, Sprite } from 'three';
import { matPilule } from './partage';
import type { Palette } from './palettes';

/**
 * Mesures de la barre juste au-dessus de la tête (ou du toit), en pixels CSS à l'écran
 * (constantes quel que soit le zoom).
 */
export const PX = {
  ecart: 3,
  barreLargeur: 46,
  barreHauteur: 11,
  bordure: 2.5,
} as const;

/** Plancher de la taille d'un pixel (unités) : très zoomé, la barre grandit avec la scène. */
export const UNITE_PIXEL_MIN = 0.8 / 46;

/** Taille d'un pixel CSS en unités de la scène pour ce zoom (avec un plancher). */
export function unitesParPixel(zoom: number): number {
  return Math.max(UNITE_PIXEL_MIN, 1 / Math.max(zoom, 1));
}

/** Hauteur du centre de la barre au-dessus du haut de la tête, en pixels. */
export const PX_CENTRE_BARRE = PX.ecart + PX.barreHauteur / 2;
/** Hauteur du haut de la barre au-dessus du haut de la tête, en pixels. */
export const PX_HAUT_BARRE = PX.ecart + PX.barreHauteur;

/** Couleur de la barre selon la santé (ou la propreté) : seuils de `SOINS.humeur`. */
export function couleurSante(sante: number, palette: Palette): string {
  if (sante >= SOINS.humeur.content) return palette.sante.bien;
  if (sante >= SOINS.humeur.bof) return palette.sante.moyen;
  return palette.sante.faible;
}

interface Props {
  /** Santé de 0 à 100. */
  sante: number;
  palette: Palette;
  /** Hauteur du haut de la tête (unités de la scène). */
  tete: number;
  /** Largeur de la barre en pixels CSS (par défaut celle des cochons d'Inde). */
  largeur?: number;
}

/**
 * Petite barre de santé (fond foncé arrondi et remplissage coloré), toujours tournée vers
 * la caméra et dessinée par-dessus le décor. Deux sprites, matériaux partagés, aucune
 * allocation par image.
 */
export function BarreSante({ sante, palette, tete, largeur = PX.barreLargeur }: Props) {
  const groupe = useRef<Group>(null);
  const fond = useRef<Sprite>(null);
  const remplissage = useRef<Sprite>(null);
  const part = Math.min(1, Math.max(0, sante / 100));
  const interieur = largeur - PX.bordure * 2;

  useFrame(({ camera }) => {
    const k = unitesParPixel(camera.zoom);
    if (groupe.current) groupe.current.position.y = tete + PX_CENTRE_BARRE * k;
    if (fond.current) fond.current.scale.set(largeur * k, PX.barreHauteur * k, 1);
    if (remplissage.current) {
      const h = PX.barreHauteur - PX.bordure * 2;
      remplissage.current.scale.set(Math.max(part * interieur, h) * k, h * k, 1);
    }
  });

  // Le remplissage part du bord gauche de la barre (à l'écran) : son point d'ancrage est
  // décalé pour que son bord gauche reste collé à celui du fond.
  const largeurRemplie = Math.max(part * interieur, PX.barreHauteur - PX.bordure * 2);
  const ancre = interieur / (2 * largeurRemplie);

  return (
    <group ref={groupe} position={[0, tete, 0]}>
      <sprite ref={fond} material={matPilule(palette.sante.fond)} renderOrder={10} />
      {part > 0 && (
        <sprite
          ref={remplissage}
          material={matPilule(couleurSante(sante, palette))}
          center={[ancre, 0.5]}
          renderOrder={11}
        />
      )}
    </group>
  );
}
