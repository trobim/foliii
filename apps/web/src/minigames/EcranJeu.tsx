/**
 * L'écran commun des jeux des mondes (Volcan, puis Jungle et Espace) : plein écran, sa scène 3D,
 * la consigne et la jauge en haut, Quitter, les cartons qui expliquent un raté, la petite fête et
 * les boutons du clavier. Même habillage que l'aventure du Mont Givre (aventure/aventure.css).
 */
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type JSX,
  type ReactNode,
} from 'react';
import { Canvas } from '@react-three/fiber';
import { Illustration } from '../ui/Illustrations';
import './aventure/aventure.css';

/** Durée d'un carton (ms) ; le toucher le passe plus vite. */
const DUREE_CARTON = 1900;
/** Durée de la petite fête quand la jauge est pleine (ms). */
export const DUREE_FETE = 1700;

export interface Carton {
  texte: string;
  suite?: (() => void) | undefined;
}

/** Un carton au milieu de l'écran, puis la suite. */
export function useCarton() {
  const [carton, setCarton] = useState<Carton | null>(null);
  const passer = useCallback(() => {
    if (!carton) return;
    setCarton(null);
    carton.suite?.();
  }, [carton]);
  useEffect(() => {
    if (!carton) return;
    const id = window.setTimeout(passer, DUREE_CARTON);
    return () => window.clearTimeout(id);
  }, [carton, passer]);
  return { carton, montrer: setCarton, passer };
}

export interface ChoixClavier {
  cle: string;
  nom: string;
  faire: () => void;
  /** Le bouton prend (ou perd) le focus au clavier : la scène peut montrer ce qu'il vise. */
  viser?: (oui: boolean) => void;
}

export function EcranJeu({
  nom,
  classe,
  tableau,
  scene,
  consigne,
  aide = null,
  jauge = null,
  clavier = [],
  voile,
  carton = null,
  onCarton,
  fete = null,
  onQuitter,
  quitter,
  children,
}: {
  /** Nom accessible de la fenêtre. */
  nom: string;
  classe: string;
  tableau: string;
  scene: ReactNode;
  /** `null` : pas de consigne (un panneau l'explique déjà). */
  consigne: string | null;
  aide?: string | null;
  jauge?: { nom: string; valeur: number; max: number; emoji: string } | null;
  /** Pour le clavier et les lecteurs d'écran : à l'œil, on touche la scène. */
  clavier?: readonly ChoixClavier[];
  /** Change de valeur : un voile passe (on change d'endroit). */
  voile: string;
  carton?: Carton | null;
  onCarton?: () => void;
  /** Dessin qui jaillit pendant la fête finale (on ne peut plus quitter). */
  fete?: string | null;
  onQuitter: () => void;
  quitter: string;
  children?: ReactNode;
}): JSX.Element {
  const fini = fete !== null;
  useEffect(() => {
    const touche = (ev: KeyboardEvent) => {
      if (ev.key !== 'Escape') return;
      ev.preventDefault();
      if (!fini) onQuitter();
    };
    window.addEventListener('keydown', touche);
    return () => window.removeEventListener('keydown', touche);
  }, [fini, onQuitter]);

  // Le premier choix prend le focus à chaque étape (la barre ne se montre qu'au clavier).
  const barre = useRef<HTMLDivElement>(null);
  const cles = clavier.map((c) => c.cle).join();
  useEffect(() => {
    const b = barre.current;
    if (!b || document.activeElement?.classList.contains('aventure-quitter')) return;
    (b.querySelector<HTMLElement>('button') ?? b).focus({ preventScroll: true });
  }, [cles]);

  return (
    <div
      className={`aventure ${classe} tableau-${tableau}`}
      role="dialog"
      aria-label={nom}
      data-tableau={tableau}
    >
      <Canvas
        className="aventure-scene"
        shadows="percentage"
        gl={{ antialias: false }}
        camera={{ fov: 20, near: 1, far: 400, position: [0, 30, 30] }}
      >
        {scene}
      </Canvas>
      <div key={voile} className="aventure-voile" aria-hidden="true" />
      <div className="aventure-haut">
        {consigne !== null && (
          <p className="aventure-consigne" role="status">
            <strong>{consigne}</strong>
            {aide && <span>{aide}</span>}
          </p>
        )}
        {jauge && (
          <div
            className="aventure-flocons"
            role="meter"
            aria-label={jauge.nom}
            aria-valuemin={0}
            aria-valuemax={jauge.max}
            aria-valuenow={jauge.valeur}
          >
            {Array.from({ length: jauge.max }, (_, i) => (
              <span key={i} className={i < jauge.valeur ? 'plein' : undefined}>
                <Illustration emoji={jauge.emoji} />
              </span>
            ))}
          </div>
        )}
      </div>
      <button type="button" className="aventure-quitter" onClick={onQuitter} disabled={fini}>
        {quitter}
      </button>
      {clavier.length > 0 && (
        <div ref={barre} className="aventure-clavier" tabIndex={-1}>
          {clavier.map((c) => (
            <button
              key={c.cle}
              type="button"
              onClick={c.faire}
              onFocus={(ev) => c.viser?.(ev.currentTarget.matches(':focus-visible'))}
              onBlur={() => c.viser?.(false)}
            >
              {c.nom}
            </button>
          ))}
        </div>
      )}
      {children}
      {fete !== null && (
        <div className="aventure-fete" aria-hidden="true">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} style={{ '--tour': `${i * 30}deg` } as CSSProperties}>
              <Illustration emoji={fete} />
            </span>
          ))}
        </div>
      )}
      {carton && (
        <button type="button" className="aventure-carton" onClick={onCarton} role="alert">
          {carton.texte}
        </button>
      )}
    </div>
  );
}
