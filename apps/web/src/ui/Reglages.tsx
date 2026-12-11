import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { IconeReglages } from './Icones';
import { A_AJOUTER_AU_CONTENU as AJ } from './textes';

const ID_PANNEAU = 'panneau-reglages';

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  /** Mouvements réduits en vigueur (choix du joueur ou réglage du système). */
  mouvementReduit: boolean;
  /** Le système impose déjà les mouvements réduits : l'interrupteur est verrouillé. */
  imposeParSysteme: boolean;
  onMouvementReduit: (oui: boolean) => void;
  /** Le focus clavier quitte les réglages : le panneau se replie (il ne cache rien derrière lui). */
  onFermer: () => void;
}

/** Bouton ⚙️ en haut à droite et son petit panneau (un seul réglage pour l'instant). */
export function Reglages({
  ouvert,
  onBasculer,
  mouvementReduit,
  imposeParSysteme,
  onMouvementReduit,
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
        aria-label={AJ.reglages}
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
          aria-label={AJ.reglages}
        >
          <button
            type="button"
            className="bouton interrupteur"
            aria-pressed={mouvementReduit}
            disabled={imposeParSysteme}
            onClick={() => onMouvementReduit(!mouvementReduit)}
          >
            <span className="interrupteur-texte">{AJ.mouvementsReduits}</span>
            <span className="interrupteur-piste" aria-hidden="true">
              <span className="interrupteur-bouton" />
            </span>
          </button>
        </div>
      )}
    </div>
  );
}
