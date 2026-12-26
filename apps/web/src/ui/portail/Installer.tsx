import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { TEXTES_CADEAU_JOUR, TEXTES_INVITATION } from '@foliii/content';
import type { Icone } from '@foliii/navigateur';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import { remplir } from '../textes';
import { installerFoliii, peutInstaller, suivreInstallation, type Appareil } from './installer';

const T = TEXTES_INVITATION;
const ICONE = '/icones/foliii-180.png';

/** `Dialogue` laisse Échap à l'écran qui l'ouvre. */
function useEchap(onFermer: () => void) {
  useEffect(() => {
    const echap = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFermer();
    };
    document.addEventListener('keydown', echap);
    return () => document.removeEventListener('keydown', echap);
  }, [onFermer]);
}

/** Le lien d'une invitation ouvert par quelqu'un qui a déjà un compte ici. */
export function InvitationPourUnAutre({
  pseudo,
  onFermer,
}: {
  pseudo: string;
  onFermer: () => void;
}) {
  useEchap(onFermer);
  return (
    <Dialogue titre={T.invite} onAnnuler={onFermer}>
      <p className="dialogue-texte">{remplir(T.dejaConnecte, { pseudo })}</p>
      <div className="dialogue-boutons">
        <button type="button" className="bouton dialogue-bouton principal" onClick={onFermer}>
          {TEXTES_CADEAU_JOUR.ok}
        </button>
      </div>
    </Dialogue>
  );
}

/** Les gestes, un par un ; aucun si le navigateur n'installe rien. */
function etapesPour(appareil: Appareil, pseudo: string): [string, ReactNode][] {
  const dessin = (nom: Icone) => <IconeCommune nom={nom} classe="installer-dessin" />;
  const foliii = <img className="installer-dessin" src={ICONE} alt="" />;
  switch (appareil) {
    case 'iphone':
    case 'ipad':
      return [
        [T.apple.partager, dessin('partager')],
        [T.apple.ajouter, dessin('ajouter')],
        // L'icône a sa propre mémoire : il faut entrer une fois de plus.
        [remplir(T.apple.ouvrir, { pseudo }), foliii],
      ];
    case 'android':
    case 'tablette':
      return [
        [T.android.menu, dessin('points')],
        [T.android.ajouter, dessin('ajouter')],
        [T.android.ouvrir, foliii],
      ];
    case 'mac':
      return [
        [T.mac.partager, dessin('partager')],
        [T.mac.ajouter, dessin('ajouter')],
        [remplir(T.mac.ouvrir, { pseudo }), foliii],
      ];
    case 'ordinateur':
      return [
        [T.ordinateur.icone, dessin('installer')],
        [T.ordinateur.ouvrir, foliii],
      ];
    case 'favori':
      return [];
  }
}

/** « Mets Foliii sur ton téléphone » (ou ta tablette, ton ordinateur) : un bouton quand le navigateur le permet, sinon les gestes. */
export function Installer({
  appareil,
  pseudo,
  raison,
  onFermer,
}: {
  appareil: Appareil;
  pseudo: string;
  /** Pourquoi maintenant, si le joueur demandait autre chose. */
  raison?: string;
  onFermer: () => void;
}) {
  const direct = useSyncExternalStore(suivreInstallation, peutInstaller);
  useEchap(onFermer);
  const [occupe, setOccupe] = useState(false);
  const etapes = etapesPour(appareil, pseudo);
  return (
    <Dialogue titre={T.installer[appareil]} classe="fenetre-installer" onAnnuler={onFermer}>
      <img className="installer-icone" src={ICONE} alt="" />
      {raison && <p className="dialogue-texte">{raison}</p>}
      {direct || occupe ? (
        <p className="dialogue-texte">{T.unGeste}</p>
      ) : etapes.length === 0 ? (
        <p className="dialogue-texte">{T.favori}</p>
      ) : (
        <ol className="installer-etapes">
          {etapes.map(([texte, dessin], i) => (
            <li key={texte}>
              <b aria-hidden="true">{i + 1}</b>
              <span>{texte}</span>
              {dessin}
            </li>
          ))}
        </ol>
      )}
      <div className="dialogue-boutons">
        {(direct || occupe) && (
          <button
            type="button"
            className="bouton dialogue-bouton principal"
            disabled={occupe}
            aria-busy={occupe}
            onClick={() => {
              setOccupe(true);
              void installerFoliii()
                .catch(() => false)
                .then((oui) => {
                  setOccupe(false);
                  if (oui) onFermer();
                });
            }}
          >
            {T.boutonInstaller}
          </button>
        )}
        <button type="button" className="bouton dialogue-bouton secondaire" onClick={onFermer}>
          {appareil === 'favori' ? TEXTES_CADEAU_JOUR.ok : T.plusTard}
        </button>
      </div>
    </Dialogue>
  );
}
