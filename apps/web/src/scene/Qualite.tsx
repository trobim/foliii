import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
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
    coeurs: navigator.hardwareConcurrency || 0,
  };
}

/** `?qualite=haute|moyenne|basse` dans l'adresse : niveau imposé, sans réglage automatique (mesures, captures). */
function niveauImpose(): NiveauQualite | null {
  const v = new URLSearchParams(location.search).get('qualite');
  return v === 'haute' || v === 'moyenne' || v === 'basse' ? v : null;
}

/**
 * Choisit la qualité du rendu d'après l'appareil, puis la baisse d'un cran si le jeu passe sous
 * 50 images/s (et la remonte s'il a de la marge, sans dépasser le plafond de l'appareil).
 * Le niveau en cours est affiché sur `<html data-qualite>` pour les tests et les mesures.
 */
export function GestionQualite({ children }: { children: ReactNode }) {
  const appareil = useMemo(() => lireAppareil(), []);
  const impose = useMemo(() => niveauImpose(), []);
  const plafond = plafondQualite(appareil);
  const [niveau, setNiveau] = useState<NiveauQualite>(() => impose ?? qualiteDeDepart(appareil));
  const setDpr = useThree((s) => s.setDpr);
  const reglages = QUALITES[niveau];

  useEffect(() => {
    setDpr(Math.min(window.devicePixelRatio || 1, reglages.dpr));
    document.documentElement.dataset['qualite'] = niveau;
  }, [setDpr, reglages.dpr, niveau]);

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
      <ContexteQualite.Provider value={reglages}>{children}</ContexteQualite.Provider>
    </PerformanceMonitor>
  );
}
