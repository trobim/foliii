import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { BoutonRond } from './BoutonAction';
import { IconePlus } from './Icones';
import { TI } from './textes';

export type EntreePlus = 'construire' | 'carnet' | 'boutique';
const ENTREES: readonly EntreePlus[] = ['construire', 'carnet', 'boutique'];

/** Pas vertical entre deux entrées empilées au-dessus du « + » (px CSS, centre à centre). */
export const PAS_EVENTAIL = 80;

/**
 * Les entrées s'empilent en colonne juste au-dessus du « + » (Construire en bas, puis Carnet,
 * puis Boutique), chacune avec son libellé à gauche du disque : aucun libellé ne peut en
 * chevaucher un autre, quelle que soit la largeur de l'écran.
 */
export const POINTS_EVENTAIL = ENTREES.map((_, i) => ({ x: 0, y: -PAS_EVENTAIL * (i + 1) }));

const ID_EVENTAIL = 'eventail-plus';

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  onEntree: (e: EntreePlus) => void;
}

/** Gros bouton « + » en bas à droite, qui ouvre une colonne : Construire, Carnet, Boutique. */
export function MenuPlus({ ouvert, onBasculer, onEntree }: Props) {
  const refEventail = useMemo(() => refAvecSortie(), []);
  return (
    <div className="plus-zone" data-evite-menu="">
      {ouvert && (
        <div ref={refEventail} id={ID_EVENTAIL} className="eventail">
          {ENTREES.map((e, i) => (
            <BoutonRond
              key={e}
              classe={`entree-plus entree-${e}`}
              emoji={TI.emojis[e]}
              texte={TI[e]}
              onClick={() => onEntree(e)}
              x={POINTS_EVENTAIL[i]?.x ?? 0}
              y={POINTS_EVENTAIL[i]?.y ?? 0}
            />
          ))}
        </div>
      )}
      <button
        type="button"
        className={ouvert ? 'bouton rond plus ouvert' : 'bouton rond plus'}
        aria-label={TI.plus}
        aria-expanded={ouvert}
        aria-controls={ouvert ? ID_EVENTAIL : undefined}
        onClick={onBasculer}
      >
        <IconePlus />
      </button>
    </div>
  );
}
