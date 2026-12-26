import { useState, useSyncExternalStore, type ReactNode } from 'react';
import { TEXTES_INVITATION } from '@foliii/content';
import { Dialogue } from '../Dialogues';
import { IconeCommune } from '../Icones';
import { remplir } from '../textes';
import { installerFoliii, peutInstaller, suivreInstallation, type Appareil } from './installer';

const T = TEXTES_INVITATION;
const ICONE = '/icones/foliii-180.png';

/** « Mets Foliii sur ton téléphone » : un bouton quand le navigateur le permet, sinon les gestes. */
export function Installer({
  appareil,
  pseudo,
  onFermer,
}: {
  appareil: Appareil;
  pseudo: string;
  onFermer: () => void;
}) {
  const direct = useSyncExternalStore(suivreInstallation, peutInstaller);
  const [occupe, setOccupe] = useState(false);
  const etapes: [string, ReactNode][] =
    appareil === 'android'
      ? [
          [T.android.menu, <IconeCommune key="i" nom="points" classe="installer-dessin" />],
          [T.android.ajouter, <IconeCommune key="i" nom="ajouter" classe="installer-dessin" />],
          [T.android.ouvrir, <img key="i" className="installer-dessin" src={ICONE} alt="" />],
        ]
      : [
          [T.apple.partager, <IconeCommune key="i" nom="partager" classe="installer-dessin" />],
          [T.apple.ajouter, <IconeCommune key="i" nom="ajouter" classe="installer-dessin" />],
          [
            // Sur un iPhone, l'icône a sa propre mémoire : il faut entrer une fois de plus.
            remplir(T.apple.ouvrir, { pseudo }),
            <img key="i" className="installer-dessin" src={ICONE} alt="" />,
          ],
        ];
  return (
    <Dialogue titre={T.installer[appareil]} classe="fenetre-installer" onAnnuler={onFermer}>
      <img className="installer-icone" src={ICONE} alt="" />
      {direct || occupe ? (
        <p className="dialogue-texte">{T.unGeste}</p>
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
          {T.plusTard}
        </button>
      </div>
    </Dialogue>
  );
}
