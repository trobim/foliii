import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import type { WebGLRenderer } from 'three';
import { PerformanceMonitor, Stats } from '@react-three/drei';
import {
  QUALITES,
  baisser,
  monter,
  plafondQualite,
  qualiteDeDepart,
  reglagesPour,
  seuilsFluidite,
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

/** Délai (ms) après l'arrivée de la scène pendant lequel une baisse est ignorée (chargement des modèles). */
const CHARGEMENT_MS = 4000;

/**
 * Choisit la qualité du rendu d'après l'appareil, puis la baisse d'un cran si le jeu ralentit
 * (seuils : `seuilsFluidite`) et la remonte s'il a de la marge, sans dépasser le plafond de
 * l'appareil. Sur un ordinateur, un niveau quitté parce que trop lent devient le plafond : le
 * jeu ne fait plus l'aller-retour entre deux niveaux (et ne tombe plus en basse au bout de
 * quatre allers-retours).
 * Le niveau en cours est affiché sur `<html data-qualite>` pour les tests et les mesures.
 */
export function GestionQualite({ children }: { children: ReactNode }) {
  const appareil = useMemo(() => lireAppareil(), []);
  const impose = useMemo(() => niveauImpose(), []);
  const montrerFps = useMemo(() => new URLSearchParams(location.search).has('fps'), []);
  const gl = useThree((s) => s.gl);
  const logiciel = useMemo(() => estRenduLogiciel(gl), [gl]);
  const plafondAppareil = logiciel ? 'basse' : plafondQualite(appareil);
  const [plafond, setPlafond] = useState<NiveauQualite>(plafondAppareil);
  const [niveau, setNiveau] = useState<NiveauQualite>(
    () => impose ?? (logiciel ? 'basse' : qualiteDeDepart(appareil)),
  );
  const reglages = useMemo(() => reglagesPour(niveau, appareil), [niveau, appareil]);
  const debut = useRef(0);
  // Lu par les rappels du moniteur (qui peuvent garder une ancienne fermeture).
  const etat = useRef({ niveau, plafond });
  useEffect(() => {
    debut.current = performance.now();
  }, []);
  useEffect(() => {
    etat.current = { niveau, plafond };
  }, [niveau, plafond]);

  useEffect(() => {
    document.documentElement.dataset['qualite'] = niveau;
  }, [niveau]);

  // `?fps` : le niveau de qualité en cours s'affiche sous le compteur (mesures).
  useEffect(() => {
    if (!montrerFps) return;
    const etiquette = document.createElement('div');
    etiquette.setAttribute('aria-hidden', 'true');
    etiquette.style.cssText =
      'position:fixed;left:0;top:48px;z-index:10000;padding:1px 4px;font:11px monospace;' +
      'background:#002;color:#0ff;pointer-events:none';
    etiquette.textContent = `qualité ${niveau}`;
    document.body.appendChild(etiquette);
    return () => etiquette.remove();
  }, [montrerFps, niveau]);

  // Densité de pixels : posée directement sur le moteur de rendu. Passer par `setDpr` de R3F ne
  // tient pas : le <Canvas> remet sa densité par défaut ([1, 2]) à chaque rendu de l'interface
  // (une fois par seconde), et le canvas changeait alors de taille deux fois par seconde (très
  // lent, surtout en rendu logiciel). R3F ne touche au moteur qu'au redimensionnement : on
  // réapplique alors la nôtre (une comparaison par image, rien d'autre).
  useFrame(({ gl }) => {
    const voulue = Math.min(window.devicePixelRatio || 1, reglages.dpr) * reglages.echelle;
    if (Math.abs(gl.getPixelRatio() - voulue) > 0.01) gl.setPixelRatio(voulue);
  });

  const ordinateur = !appareil.tactile;
  return (
    <PerformanceMonitor
      flipflops={4}
      bounds={(frequence) => seuilsFluidite(frequence, appareil)}
      onDecline={() => {
        if (impose || performance.now() - debut.current < CHARGEMENT_MS) return;
        const bas = baisser(etat.current.niveau);
        if (ordinateur) setPlafond(bas);
        setNiveau(bas);
      }}
      onIncline={() => {
        if (impose) return;
        const max = ordinateur ? etat.current.plafond : plafondAppareil;
        setNiveau((n) => monter(n, max));
      }}
      onFallback={() => {
        // Ordinateur : on reste au niveau le plus bas des deux (le plafond appris) ; téléphone :
        // qualité basse comme avant.
        if (!impose) setNiveau(ordinateur ? etat.current.plafond : 'basse');
      }}
    >
      {/* `?fps` dans l'adresse : compteur d'images par seconde (mesures sur téléphone). */}
      {montrerFps && <Stats />}
      <ContexteQualite.Provider value={reglages}>{children}</ContexteQualite.Provider>
    </PerformanceMonitor>
  );
}
