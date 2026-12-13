import { useEffect, useId, useRef, useState } from 'react';
import { TEXTES } from '@foliii/content';
import type { Ferme } from '@foliii/game-core';
import type { CreerCompteReponse, EntrerReponse } from '@foliii/protocol';
import type { Api } from './api';
import { retirerAccueilStatique, useChargement } from './chargement';
import { FormulaireCompte } from './Compte';
import { IconePiquou } from './Icones';
import { prechargerSons } from './sons';
import fond from './images/accueil-fond.webp';
import heros from './images/heros-carte.webp';
import logo from './images/logo.webp';

const T = TEXTES.compte.accueil;

/** L'écran d'accueil reste au moins ce temps (le titre a le temps d'être vu). */
export const ACCUEIL_DUREE_MIN_MS = 900;
/** Au-delà, « Jouer » apparaît même si un modèle 3D traîne (il finira derrière). */
export const ACCUEIL_SECOURS_MS = 20_000;

interface PropsAccueil {
  onJouer: () => void;
  /** La ferme du compte a été lue (ou il n'y a pas de compte). */
  sauvegarde: boolean;
  /** Volume des effets (Réglages) : à 0, les petits sons ne sont pas chargés. */
  effets: number;
}

/**
 * Écran d'accueil (rendu Gemini « Accueil A ») : titre en feutrine, Popcorn et Chocolat sur leur
 * île avec Piquou, une barre de chargement où glisse une botte de foin, puis « Jouer ».
 * La même image est déjà dans index.html (montrée avant le code) : cet écran prend sa place
 * sans que rien ne bouge, puis la barre apparaît et avance une seule fois, jusqu'à ce que tout
 * soit prêt (modèles 3D, textures, sons, police, ferme du compte : voir chargement.ts).
 */
export function EcranAccueil({ onJouer, sauvegarde, effets }: PropsAccueil) {
  // En attente tant que le chargement des sons n’a pas dit combien il y en a.
  const [sons, setSons] = useState({ charges: 0, total: 1 });
  // Une seule fois, au volume de départ (le réglage changé ensuite ne relance rien).
  const [volumeDepart] = useState(effets);
  useEffect(() => {
    prechargerSons(volumeDepart, (charges, total) => setSons({ charges, total }));
  }, [volumeDepart]);
  const chargement = useChargement({ sauvegarde, sons });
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
  // L'image d'abord : la barre n'apparaît qu'une fois notre image (la même que celle
  // d'index.html, déjà en cache) affichable ; l'accueil d'index.html s'en va à ce moment-là.
  const image = useRef<HTMLImageElement>(null);
  const [imagePrete, setImagePrete] = useState(false);
  useEffect(() => {
    const img = image.current;
    let vivant = true;
    const prete = () => {
      if (!vivant) return;
      retirerAccueilStatique();
      setImagePrete(true);
    };
    // decode() : l'image est vraiment prête à peindre (pas seulement téléchargée).
    const decodee = img && typeof img.decode === 'function' ? img.decode() : Promise.resolve();
    void decodee.then(prete, prete);
    return () => {
      vivant = false;
    };
  }, []);
  // Une fois « Jouer » montré, il reste (même si un fichier 3D de plus se met à charger).
  const [dejaPret, setDejaPret] = useState(false);
  const pretMaintenant = imagePrete && (secours || (dureeMin && chargement.pret));
  if (pretMaintenant && !dejaPret) setDejaPret(true);
  const pret = dejaPret || pretMaintenant;
  const pourcent = pret ? 100 : chargement.pourcent;
  useEffect(() => {
    if (pret) bouton.current?.focus();
  }, [pret]);

  return (
    <div className="page-accueil accueil" data-testid="accueil" data-pret={pret ? '' : undefined}>
      <img ref={image} className="accueil-fond" src={fond} alt={TEXTES.interface.titre} />
      <div className={imagePrete ? 'accueil-bas' : 'accueil-bas accueil-bas-cache'}>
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
  /** Compte ouvert, sa ferme et ses modèles 3D se chargent encore (la page reste, bouton occupé). */
  attente?: boolean;
}

/**
 * Page de connexion (rendu Gemini « Connexion A ») : avant le jeu, sans compte, on ne passe pas
 * (décision de Fabio, 12 décembre 2026). Carte Entrer / Créer, Popcorn et Chocolat qui
 * dépassent par-dessus, la ferme floutée derrière. Pas de bouton pour fermer.
 */
export function PageConnexion({
  api,
  fermeLocale,
  onCree,
  onEntre,
  attente = false,
}: PropsConnexion) {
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
            occupe={attente}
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
