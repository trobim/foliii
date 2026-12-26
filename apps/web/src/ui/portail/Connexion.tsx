import { useEffect, useId, useRef } from 'react';
import { TEXTES, TEXTES_INVITATION, TEXTES_PORTAIL } from '@foliii/content';
import type { Ferme } from '@foliii/game-core';
import type { CreerCompteReponse, EntrerReponse } from '@foliii/protocol';
import type { Api } from '../api';
import { FormulaireCompte } from '../Compte';
import logo from '../images/logo.webp';

const T = TEXTES.compte.accueil;

interface Props {
  api: Pick<Api, 'creer' | 'entrer'>;
  fermeLocale: () => Ferme;
  onCree: (r: CreerCompteReponse) => void;
  onEntre: (r: EntrerReponse) => void;
  /** La session du joueur a expiré pendant qu'il jouait : on le lui dit. */
  sessionFinie: boolean;
  /** Le code apporté par le lien d'une invitation : on crée son compte, rien d'autre à choisir. */
  invitation: string | null;
  /** « J'ai déjà un compte » : la page de connexion habituelle. */
  onSansInvitation: () => void;
}

/**
 * Connexion de la page des jeux : sans compte, on ne passe pas (décision de Fabio, 12 décembre
 * 2026). Le grand titre Foliii, la carte Entrer / Créer, et derrière un motif de petits jouets en
 * feutrine : aucun jeu ni personnage en particulier, pour convenir à tous les jeux, présents et à
 * venir (choix de Fabio, 25 décembre 2026). Pas de bouton pour fermer.
 */
export function Connexion({
  api,
  fermeLocale,
  onCree,
  onEntre,
  sessionFinie,
  invitation,
  onSansInvitation,
}: Props) {
  const idTitre = useId();
  const carte = useRef<HTMLDivElement>(null);
  useEffect(() => {
    carte.current?.querySelector<HTMLElement>('[data-focus-depart]')?.focus();
  }, [invitation]);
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
          className="dialogue carte-compte"
          role="dialog"
          aria-modal="true"
          aria-labelledby={idTitre}
        >
          <h2 id={idTitre} className={invitation ? 'dialogue-titre' : 'masque'}>
            {invitation ? TEXTES_INVITATION.invite : T.connexion}
          </h2>
          {invitation && <p className="dialogue-texte">{TEXTES_INVITATION.creeTonCompte}</p>}
          <FormulaireCompte
            key={invitation}
            invitationDonnee={invitation}
            api={api}
            fermeLocale={fermeLocale}
            onCree={onCree}
            onEntre={onEntre}
            ongletDepart={invitation ? 'creer' : 'entrer'}
            titre={T.connexion}
          />
        </div>
        {invitation ? (
          <button
            type="button"
            className="connexion-invitation connexion-deja"
            onClick={onSansInvitation}
          >
            {TEXTES_INVITATION.dejaCompte}
          </button>
        ) : (
          <p className="connexion-invitation">{T.sansInvitation}</p>
        )}
      </div>
    </div>
  );
}
