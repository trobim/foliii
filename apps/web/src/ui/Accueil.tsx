import { useEffect, useId, useRef, useState } from 'react';
import { useProgress } from '@react-three/drei';
import { TEXTES } from '@foliii/content';
import type { Ferme } from '@foliii/game-core';
import type { CreerCompteReponse, EntrerReponse } from '@foliii/protocol';
import type { Api } from './api';
import { FormulaireCompte } from './Compte';
import { IconePiquou } from './Icones';
import fond from './images/accueil-fond.webp';
import heros from './images/heros-carte.webp';
import logo from './images/logo.webp';

const T = TEXTES.compte.accueil;

/** L'écran d'accueil reste au moins ce temps (le titre a le temps d'être vu). */
export const ACCUEIL_DUREE_MIN_MS = 900;
/** Au-delà, « Jouer » apparaît même si un modèle 3D traîne (il finira derrière). */
export const ACCUEIL_SECOURS_MS = 20_000;

/**
 * Pourcentage montré par la barre de chargement : jamais vide (5 % dès le départ), jamais
 * plein avant la fin (99 % au plus), 100 % une fois prêt.
 */
export function pourcentAccueil(pret: boolean, progres: number, total: number): number {
  if (pret) return 100;
  if (total === 0) return 5;
  return Math.min(99, Math.max(5, Math.round(progres)));
}

interface PropsAccueil {
  onJouer: () => void;
}

/**
 * Écran d'accueil (rendu Gemini « Accueil A ») : titre en feutrine, Popcorn et Chocolat sur leur
 * île avec Piquou, une barre de chargement où glisse une botte de foin, puis « Jouer ».
 * La ferme se charge derrière (modèles 3D, sons) : c'est aussi l'écran de chargement.
 */
export function EcranAccueil({ onJouer }: PropsAccueil) {
  const { active, progress, total } = useProgress();
  const [dureeMin, setDureeMin] = useState(false);
  const [secours, setSecours] = useState(false);
  const bouton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const a = window.setTimeout(() => setDureeMin(true), ACCUEIL_DUREE_MIN_MS);
    const b = window.setTimeout(() => setSecours(true), ACCUEIL_SECOURS_MS);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);
  const pret = secours || (dureeMin && !active);
  const pourcent = pourcentAccueil(pret, progress, total);
  useEffect(() => {
    if (pret) bouton.current?.focus();
  }, [pret]);

  return (
    <div className="page-accueil accueil" data-testid="accueil" data-pret={pret ? '' : undefined}>
      <img className="accueil-fond" src={fond} alt={TEXTES.interface.titre} />
      <div className="accueil-bas">
        <div
          className="accueil-barre"
          role="progressbar"
          aria-label={T.barre}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pourcent}
        >
          <span className="accueil-barre-remplie" style={{ width: `${pourcent}%` }}>
            <span className="accueil-foin" aria-hidden="true" />
          </span>
        </div>
        {pret ? (
          <button
            ref={bouton}
            type="button"
            className="bouton dialogue-bouton principal accueil-jouer"
            onClick={onJouer}
          >
            {T.jouer}
          </button>
        ) : (
          <p className="accueil-chargement" aria-live="polite">
            {T.chargement}
          </p>
        )}
      </div>
    </div>
  );
}

interface PropsConnexion {
  api: Pick<Api, 'creer' | 'entrer'>;
  fermeLocale: () => Ferme;
  onCree: (r: CreerCompteReponse) => void;
  onEntre: (r: EntrerReponse) => void;
}

/**
 * Page de connexion (rendu Gemini « Connexion A ») : avant le jeu, sans compte, on ne passe pas
 * (décision de Fabio, 12 décembre 2026). Carte Entrer / Créer, Popcorn et Chocolat qui
 * dépassent par-dessus, la ferme floutée derrière. Pas de bouton pour fermer.
 */
export function PageConnexion({ api, fermeLocale, onCree, onEntre }: PropsConnexion) {
  const idTitre = useId();
  const carte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    carte.current?.querySelector<HTMLElement>('[data-focus-depart]')?.focus();
  }, []);
  return (
    <div className="voile voile-haut page-connexion" data-testid="connexion">
      <div className="connexion-contenu">
        <img className="connexion-logo" src={logo} alt={TEXTES.interface.titre} />
        <div
          ref={carte}
          className="dialogue carte-compte carte-connexion"
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitre}
        >
          <img className="connexion-heros" src={heros} alt="" aria-hidden="true" />
          <h2 id={idTitre} className="masque">
            {T.connexion}
          </h2>
          <FormulaireCompte
            api={api}
            fermeLocale={fermeLocale}
            onCree={onCree}
            onEntre={onEntre}
            ongletDepart="entrer"
            titre={T.connexion}
          />
        </div>
        <p className="connexion-invitation">{T.sansInvitation}</p>
        <div className="connexion-piquou" aria-hidden="true">
          <span className="connexion-bulle">{T.bulle}</span>
          <IconePiquou classe="connexion-piquou-avatar" />
        </div>
      </div>
    </div>
  );
}
