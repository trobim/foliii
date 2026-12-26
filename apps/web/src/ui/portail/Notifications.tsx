import { useEffect, useRef, type ReactNode } from 'react';
import {
  GENRES_NOTIFICATIONS,
  TEXTES_NOTIFICATIONS,
  type GenreNotification,
} from '@foliii/content';
import type { Icone } from '@foliii/navigateur';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import chocolat from '../images/prairie/chocolat.webp';
import popcorn from '../images/prairie/popcorn.webp';
import { TI } from '../textes';
import type { EtatNotifications } from './useNotifications';

const T = TEXTES_NOTIFICATIONS;

const ICONES: Readonly<Record<GenreNotification, Icone>> = {
  amis: 'joueurs',
  messages: 'avis',
  nouveau: 'etoile',
  records: 'coupe',
  cadeau: 'cadeau',
};

/** `Dialogue` laisse Échap à l'écran qui l'ouvre. */
function useEchap(reculer: () => void) {
  const dernier = useRef(reculer);
  useEffect(() => {
    dernier.current = reculer;
  });
  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dernier.current();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, []);
}

/** Proposé une seule fois par joueur, quand Foliii est sur l'écran d'accueil. */
export function ProposerNotifications({
  etat,
  onRate,
  onFermer,
}: {
  etat: EtatNotifications;
  /** Dit oui, mais sans réseau : la fenêtre des réglages explique et permet de réessayer. */
  onRate: () => void;
  onFermer: () => void;
}) {
  useEchap(onFermer);
  return (
    <Dialogue titre={T.proposer.titre} onAnnuler={onFermer}>
      <div className="notifications-duo" aria-hidden="true">
        <img src={popcorn} alt="" />
        <IconeCommune nom="cloche" classe="notifications-cloche" />
        <img src={chocolat} alt="" />
      </div>
      <p className="dialogue-texte">{T.proposer.texte}</p>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          disabled={etat.occupe}
          aria-busy={etat.occupe}
          onClick={() => void etat.allumer().then((r) => (r === 'rate' ? onRate() : onFermer()))}
        >
          {T.proposer.oui}
        </button>
        <button type="button" className="bouton dialogue-bouton secondaire" onClick={onFermer}>
          {T.proposer.plusTard}
        </button>
      </div>
    </Dialogue>
  );
}

interface LigneProps {
  icone: Icone;
  nom: string;
  aide: string;
  allume: boolean;
  inactif: boolean;
  onChange: () => void;
}

function Ligne({ icone, nom, aide, allume, inactif, onChange }: LigneProps): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      className="bouton admin-testeur notifications-ligne"
      aria-checked={allume}
      disabled={inactif}
      onClick={onChange}
    >
      <IconeCommune nom={icone} classe="reglage-icone" />
      <span className="admin-joueur-nom">
        {nom}
        <span className="admin-date">{aide}</span>
      </span>
      <span className="interrupteur-piste" aria-hidden="true">
        <span className="interrupteur-bouton" />
      </span>
    </button>
  );
}

/** Le menu « Notifications » : tout éteindre, ou choisir ce qui se dit. */
export function ReglerNotifications({
  etat,
  onRetour,
  onFermer,
}: {
  etat: EtatNotifications;
  onRetour: () => void;
  onFermer: () => void;
}) {
  useEchap(onRetour);
  const { allumees, bloquees, occupe, rate, choix } = etat;
  const souci = bloquees ? T.bloquees : rate ? T.rate : null;
  return (
    <Dialogue
      titre={T.titre}
      classe="fenetre-messages fenetre-notifications"
      fermer={TI.fermer}
      onFermer={onFermer}
      retour={T.retour}
      onAnnuler={onRetour}
    >
      <Ligne
        icone="cloche"
        nom={T.appareil.nom}
        aide={T.appareil.aide}
        allume={allumees}
        inactif={occupe || bloquees}
        onChange={() => void (allumees ? etat.eteindre() : etat.allumer())}
      />
      {/* Juste sous le bouton touché : sur un petit téléphone, le bas ne se voit pas. */}
      <p className="notifications-note" role="status" hidden={souci === null}>
        {souci}
      </p>
      {GENRES_NOTIFICATIONS.map((g) => (
        <Ligne
          key={g}
          icone={ICONES[g]}
          {...T.genres[g]}
          allume={allumees && choix.includes(g)}
          inactif={occupe || !allumees}
          onChange={() =>
            void etat.choisir(
              GENRES_NOTIFICATIONS.filter((x) =>
                x === g ? !choix.includes(g) : choix.includes(x),
              ),
            )
          }
        />
      ))}
      <p className="notifications-note">{T.limites}</p>
    </Dialogue>
  );
}
