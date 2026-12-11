import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { TEXTES } from '@foliii/content';
import { IconeFermer, IconePiquou } from './Icones';
import { Illustration } from './Illustrations';
import { A_AJOUTER_AU_CONTENU as AJ, TI } from './textes';

const ID_AIDE = 'aide-piquou';

interface Props {
  /** Dernier message de Piquou (conseil, salutation, « Bientôt ! »). */
  texte: string;
  /** La bulle du message est montrée (elle se replie seule après quelques secondes). */
  bulleVisible: boolean;
  onFermerBulle: () => void;
  aideOuverte: boolean;
  onAide: () => void;
  onFermerAide: () => void;
}

/**
 * Piquou en haut à gauche. Ses messages s'affichent d'eux-mêmes dans une bulle qui se replie
 * seule ; la bulle reste dans la page repliée (lue par les lecteurs d'écran, cachée à l'œil).
 * Toucher Piquou ouvre l'aide : les gestes du jeu.
 */
export function Piquou({
  texte,
  bulleVisible,
  onFermerBulle,
  aideOuverte,
  onAide,
  onFermerAide,
}: Props) {
  const refAide = useMemo(() => refAvecSortie(), []);
  const bulleMontree = bulleVisible && !aideOuverte;
  return (
    <>
      <button
        type="button"
        className="bouton rond piquou"
        data-evite-menu=""
        aria-label={AJ.aide}
        aria-expanded={aideOuverte}
        aria-controls={aideOuverte ? ID_AIDE : undefined}
        onClick={aideOuverte ? onFermerAide : onAide}
      >
        <IconePiquou classe="piquou-avatar" />
        <span className="piquou-aide" aria-hidden="true">
          ?
        </span>
      </button>
      <div
        className={bulleMontree ? 'bulle' : 'bulle masque'}
        data-evite-menu={bulleMontree ? '' : undefined}
        role="status"
        aria-label={TI.cactus}
        onClick={onFermerBulle}
      >
        <p className="bulle-texte">
          <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
          <span>{texte}</span>
        </p>
      </div>
      {aideOuverte && (
        <div
          ref={refAide}
          id={ID_AIDE}
          className="bulle aide"
          data-evite-menu=""
          role="region"
          aria-label={AJ.aideTitre}
        >
          <p className="aide-titre">{AJ.aideTitre}</p>
          <button
            type="button"
            className="bouton rond fermer"
            aria-label={AJ.fermerAide}
            onClick={onFermerAide}
          >
            <IconeFermer />
          </button>
          <ul className="aide-gestes">
            {AJ.gestes.map((g) => (
              <li key={g.texte}>
                <span className="aide-emoji" aria-hidden="true">
                  <Illustration emoji={g.emoji} />
                </span>
                {g.texte}
              </li>
            ))}
          </ul>
        </div>
      )}
    </>
  );
}
