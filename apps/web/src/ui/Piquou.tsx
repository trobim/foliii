import { TEXTES } from '@foliii/content';
import { TI } from './textes';

const ID_BULLE = 'bulle-piquou';

interface Props {
  texte: string;
  ouverte: boolean;
  onBasculer: () => void;
  onFermer: () => void;
}

/**
 * Piquou en haut à gauche : un bouton rond (avatar) et sa bulle. La bulle reste dans la page
 * quand elle est repliée (masquée à l'œil, lue par les lecteurs d'écran) : le conseil du
 * moment est toujours disponible.
 */
export function Piquou({ texte, ouverte, onBasculer, onFermer }: Props) {
  return (
    <>
      <button
        type="button"
        className="bouton rond piquou"
        data-evite-menu=""
        aria-label={TI.boutonCactus}
        aria-expanded={ouverte}
        aria-controls={ID_BULLE}
        onClick={onBasculer}
      >
        <span aria-hidden="true">{TI.emojis.cactus}</span>
      </button>
      <div
        id={ID_BULLE}
        className={ouverte ? 'bulle' : 'bulle masque'}
        data-evite-menu={ouverte ? '' : undefined}
        role="status"
        aria-label={TI.cactus}
        onClick={onFermer}
      >
        <p className="bulle-texte">
          <strong className="bulle-nom">{TEXTES.nomCactus}</strong>
          <span>{texte}</span>
        </p>
      </div>
    </>
  );
}
