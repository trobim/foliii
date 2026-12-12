import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { PerformanceMonitor, Stats } from '@react-three/drei';
import {
  QUALITES,
  baisser,
  monter,
  plafondQualite,
  qualiteDeDepart,
  type Appareil,
  type NiveauQualite,
  type ReglagesQualite,
} from './qualite';

const ContexteQualite = createContext<ReglagesQualite>(QUALITES.moyenne);

/** Réglages de qualité en cours (occlusion, ombres, anticrénelage). */
export function useQualite(): ReglagesQualite {
  return useContext(ContexteQualite);
}

function lireAppareil(): Appareil {
  const tactile =
    typeof matchMedia === 'function' &&
    matchMedia('(pointer: coarse)').matches &&
    !matchMedia('(pointer: fine)').matches;
  return {
    tactile,
    petitCote: Math.min(screen.width, screen.height),
  };
}

/** `?qualite=haute|moyenne|basse` dans l'adresse : niveau imposé, sans réglage automatique (mesures, captures). */
function niveauImpose(): NiveauQualite | null {
  const v = new URLSearchParams(location.search).get('qualite');
  return v === 'haute' || v === 'moyenne' || v === 'basse' ? v : null;
}

/**
 * Vrai si la carte graphique est émulée (SwiftShader, llvmpipe… : machines de CI, vieux
 * ordinateurs sans pilote) : chaque image coûte alors très cher, on reste en qualité basse.
 */
export function estRenduLogiciel(gl: WebGLRenderer): boolean {
  const ctx = gl.getContext();
  const info = ctx.getExtension('WEBGL_debug_renderer_info');
  const nom = String(info ? ctx.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
  return /swiftshader|llvmpipe|software|basic render/i.test(nom);
}

/**
 * Choisit la qualité du rendu d'après l'appareil, puis la baisse d'un cran si le jeu passe sous
 * 40 images/s sur un écran à 60 Hz (seuils de PerformanceMonitor ; et la remonte s'il a de la marge, sans dépasser le plafond de l'appareil).
 * Le niveau en cours est affiché sur `<html data-qualite>` pour les tests et les mesures.
 */
export function GestionQualite({ children }: { children: ReactNode }) {
  const appareil = useMemo(() => lireAppareil(), []);
  const impose = useMemo(() => niveauImpose(), []);
  const montrerFps = useMemo(() => new URLSearchParams(location.search).has('fps'), []);
  const gl = useThree((s) => s.gl);
  const logiciel = useMemo(() => estRenduLogiciel(gl), [gl]);
  const plafond = logiciel ? 'basse' : plafondQualite(appareil);
  const [niveau, setNiveau] = useState<NiveauQualite>(
    () => impose ?? (logiciel ? 'basse' : qualiteDeDepart(appareil)),
  );
  const reglages = QUALITES[niveau];

  useEffect(() => {
    document.documentElement.dataset['qualite'] = niveau;
  }, [niveau]);

  // Le <Canvas> remet sa densité de pixels par défaut à chaque rendu de l'interface : on
  // réapplique la nôtre dès qu'elle s'en écarte (une comparaison par image, rien d'autre).
  useFrame(({ viewport, setDpr }) => {
    const voulue = Math.min(window.devicePixelRatio || 1, reglages.dpr);
    if (Math.abs(viewport.dpr - voulue) > 0.01) setDpr(voulue);
  });

  return (
    <PerformanceMonitor
      flipflops={4}
      onDecline={() => {
        if (!impose) setNiveau(baisser);
      }}
      onIncline={() => {
        if (!impose) setNiveau((n) => monter(n, plafond));
      }}
      onFallback={() => {
        if (!impose) setNiveau('basse');
      }}
    >
      {/* `?fps` dans l'adresse : compteur d'images par seconde (mesures sur téléphone). */}
      {montrerFps && <Stats />}
      <ContexteQualite.Provider value={reglages}>{children}</ContexteQualite.Provider>
    </PerformanceMonitor>
  );
}
