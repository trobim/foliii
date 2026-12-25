import { useEffect, useId, useRef } from 'react';
import { TEXTES, TEXTES_PORTAIL } from '@foliii/content';
import type { Ferme } from '@foliii/game-core';
import type { CreerCompteReponse, EntrerReponse } from '@foliii/protocol';
import type { Api } from '../api';
import { FormulaireCompte } from '../Compte';
import { IconePiquou } from '../Icones';
import heros from '../images/heros-carte.webp';
import logo from '../images/logo.webp';

const T = TEXTES.compte.accueil;

interface Props {
  api: Pick<Api, 'creer' | 'entrer'>;
  fermeLocale: () => Ferme;
  onCree: (r: CreerCompteReponse) => void;
  onEntre: (r: EntrerReponse) => void;
  /** La session du joueur a expiré pendant qu'il jouait : on le lui dit. */
  sessionFinie: boolean;
}

/**
 * Connexion de la page des jeux : sans compte, on ne passe pas (décision de Fabio, 12 décembre
 * 2026). Carte Entrer / Créer, Popcorn en feutrine et Chocolat en pixels qui dépassent
 * par-dessus, les deux mondes floutés derrière. Pas de bouton pour fermer.
 */
export function Connexion({ api, fermeLocale, onCree, onEntre, sessionFinie }: Props) {
  const idTitre = useId();
  const carte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    carte.current?.querySelector<HTMLElement>('[data-focus-depart]')?.focus();
  }, []);
  return (
    <div className="voile voile-haut page-connexion" data-testid="connexion">
      <div className="connexion-contenu">
        <img className="connexion-logo" src={logo} alt={TEXTES_PORTAIL.titre} />
        {sessionFinie && (
          <p className="connexion-invitation" role="status">
            {TEXTES.compte.erreurs.nonConnecte}
          </p>
        )}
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
