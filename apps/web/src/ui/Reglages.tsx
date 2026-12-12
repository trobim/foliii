import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { IconeReglages } from './Icones';
import { TI } from './textes';

const ID_PANNEAU = 'panneau-reglages';

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  /** Mouvements réduits en vigueur (choix du joueur ou réglage du système). */
  mouvementReduit: boolean;
  /** Le système impose déjà les mouvements réduits : l'interrupteur est verrouillé. */
  imposeParSysteme: boolean;
  onMouvementReduit: (oui: boolean) => void;
  /** J2+ : sons du jeu activés. */
  sons: boolean;
  onSons: (oui: boolean) => void;
  /** Le focus clavier quitte les réglages : le panneau se replie (il ne cache rien derrière lui). */
  onFermer: () => void;
}

/** Bouton ⚙️ en haut à droite et son petit panneau : mouvements réduits, sons. */
export function Reglages({
  ouvert,
  onBasculer,
  mouvementReduit,
  imposeParSysteme,
  onMouvementReduit,
  sons,
  onSons,
  onFermer,
}: Props) {
  const refPanneau = useMemo(() => refAvecSortie(), []);
  return (
    <div
      className="reglages"
      data-evite-menu=""
      onBlur={(e) => {
        const vers = e.relatedTarget;
        if (ouvert && vers instanceof Node && !e.currentTarget.contains(vers)) onFermer();
      }}
    >
      <button
        type="button"
        className="bouton rond bouton-reglages"
        aria-label={TI.reglages}
        aria-expanded={ouvert}
        aria-controls={ouvert ? ID_PANNEAU : undefined}
        onClick={onBasculer}
      >
        <IconeReglages />
      </button>
      {ouvert && (
        <div
          ref={refPanneau}
          id={ID_PANNEAU}
          className="panneau-reglages"
          role="region"
          aria-label={TI.reglages}
        >
          <button
            type="button"
            className="bouton interrupteur"
            aria-pressed={mouvementReduit}
            disabled={imposeParSysteme}
            onClick={() => onMouvementReduit(!mouvementReduit)}
          >
            <span className="interrupteur-texte">{TI.mouvementsReduits}</span>
            <span className="interrupteur-piste" aria-hidden="true">
              <span className="interrupteur-bouton" />
            </span>
          </button>
          <button
            type="button"
            className="bouton interrupteur"
            aria-pressed={sons}
            onClick={() => onSons(!sons)}
          >
            <span className="interrupteur-texte">{TI.sons}</span>
            <span className="interrupteur-piste" aria-hidden="true">
              <span className="interrupteur-bouton" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
