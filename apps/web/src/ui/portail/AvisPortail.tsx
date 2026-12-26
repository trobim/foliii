import { useState } from 'react';
import { JEUX, TEXTES, TEXTES_CADEAU_JOUR, type JeuId } from '@foliii/content';
import type { Api } from '../api';
import { Avis } from '../Avis';
import { Dialogue } from '../Dialogues';
import { IconeHumeur } from '../Icones';
import { IconeJeu } from './IconeJeu';

const T = TEXTES.compte.avis;

interface Props {
  api: Pick<Api, 'envoyerAvis'>;
  onFermer: () => void;
  /** Retour au menu « Messages ». */
  onRetour: () => void;
}

/**
 * « Ton avis » depuis la page des jeux (demande de Fabio, 25 décembre 2026) : la même carte que
 * dans la ferme, plus le jeu dont on parle (facultatif). Envoyé : un merci et un seul bouton OK.
 */
export function AvisPortail({ api, onFermer, onRetour }: Props) {
  const [jeu, setJeu] = useState<JeuId | null>(null);
  const [envoye, setEnvoye] = useState(false);

  if (envoye) {
    return (
      <Dialogue titre={T.merciTitre} classe="avis-merci" onAnnuler={onFermer}>
        <IconeHumeur humeur="adore" classe="avis-merci-dessin" />
        <p className="dialogue-texte" role="status">
          {T.merciTexte}
        </p>
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onFermer}
        >
          {TEXTES_CADEAU_JOUR.ok}
        </button>
      </Dialogue>
    );
  }
  return (
    <Avis
      api={api}
      ecran={jeu ?? 'accueil'}
      onEnvoye={() => setEnvoye(true)}
      onFermer={onFermer}
      onRetour={onRetour}
    >
      <div className="avis-jeux" role="group" aria-label={T.jeu}>
        <p className="champ-label">{T.jeu}</p>
        <div className="avis-jeux-ligne">
          {JEUX.map(({ id, nom }) => (
            <button
              key={id}
              type="button"
              className="bouton avis-jeu"
              aria-label={nom}
              aria-pressed={jeu === id}
              onClick={() => setJeu(jeu === id ? null : id)}
            >
              <IconeJeu jeu={id} classe="avis-jeu-image" />
            </button>
          ))}
        </div>
      </div>
    </Avis>
  );
}
