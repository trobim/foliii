import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { TEXTES } from '@foliii/content';
import { IconeFermer, IconePiquou } from './Icones';
import { Illustration } from './Illustrations';
import { TI } from './textes';

const ID_AIDE = 'aide-piquou';

interface Props {
  aideOuverte: boolean;
  onAide: () => void;
  onFermerAide: () => void;
}

interface PropsBulle {
  /** Dernier message de Piquou (conseil, salutation, « Bientôt ! »). */
  texte: string;
  /** La bulle est montrée (elle se replie seule après quelques secondes). */
  visible: boolean;
  onFermer: () => void;
}

/**
 * Bulle des messages de Piquou, posée dans la pile des messages en haut de l'écran (sous Piquou).
 * Elle reste dans la page repliée (lue par les lecteurs d'écran, cachée à l'œil).
 */
export function BullePiquou({ texte, visible, onFermer }: PropsBulle) {
  return (
    <div
      className={visible ? 'bulle' : 'bulle masque'}
      data-evite-menu={visible ? '' : undefined}
      role="status"
      aria-label={TI.cactus}
      onClick={onFermer}
    >
      <p className="bulle-texte">
        <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
        <span>{texte}</span>
      </p>
    </div>
  );
}

/** Piquou en haut à gauche. Le toucher ouvre l'aide : les gestes du jeu. */
export function Piquou({ aideOuverte, onAide, onFermerAide }: Props) {
  const refAide = useMemo(() => refAvecSortie(), []);
  return (
    <>
      <button
        type="button"
        className="bouton rond piquou"
        data-evite-menu=""
        aria-label={TI.aide}
        aria-expanded={aideOuverte}
        aria-controls={aideOuverte ? ID_AIDE : undefined}
        onClick={aideOuverte ? onFermerAide : onAide}
      >
        <IconePiquou classe="piquou-avatar" />
        <span className="piquou-aide" aria-hidden="true">
          ?
        </span>
      </button>
      {aideOuverte && (
        <div
          ref={refAide}
          id={ID_AIDE}
          className="bulle aide"
          data-evite-menu=""
          role="region"
          aria-label={TI.aideTitre}
        >
          <p className="aide-titre">{TI.aideTitre}</p>
          <button
            type="button"
            className="bouton rond fermer"
            aria-label={TI.fermerAide}
            onClick={onFermerAide}
          >
            <IconeFermer />
          </button>
          <ul className="aide-gestes">
            {TEXTES.aide.gestes.map((g) => (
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
