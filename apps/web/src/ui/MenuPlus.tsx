import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { BoutonRond } from './BoutonAction';
import { pointsSurArc } from './geometrie';
import { IconePlus } from './Icones';
import { A_AJOUTER_AU_CONTENU as AJ } from './textes';

export type EntreePlus = 'construire' | 'carnet' | 'boutique';
const ENTREES: readonly EntreePlus[] = ['construire', 'carnet', 'boutique'];

/** Rayon de l'éventail autour du « + » (px CSS). */
export const RAYON_EVENTAIL = 160;
/**
 * La dernière entrée (à gauche du « + », à sa hauteur) a son libellé au-dessus, pour ne pas
 * pendre sous le bas de l'écran : le « + » reste aligné sur Recentrer.
 *
 * L'éventail s'ouvre du haut (un peu à gauche, 350°, pour que le libellé du haut ne touche pas
 * le bord droit) vers la gauche (270°) : il reste dans l'écran, en bas à droite.
 */
export const POINTS_EVENTAIL = pointsSurArc(ENTREES.length, RAYON_EVENTAIL, 350, 270);

const ID_EVENTAIL = 'eventail-plus';

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  onEntree: (e: EntreePlus) => void;
}

/** Gros bouton « + » en bas à droite, qui s'ouvre en éventail : Construire, Carnet, Boutique. */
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
              emoji={AJ.emojis[e]}
              texte={AJ[e]}
              onClick={() => onEntree(e)}
              x={POINTS_EVENTAIL[i]?.x ?? 0}
              y={POINTS_EVENTAIL[i]?.y ?? 0}
              dessus={i === ENTREES.length - 1}
            />
          ))}
        </div>
      )}
      <button
        type="button"
        className={ouvert ? 'bouton rond plus ouvert' : 'bouton rond plus'}
        aria-label={AJ.plus}
        aria-expanded={ouvert}
        aria-controls={ouvert ? ID_EVENTAIL : undefined}
        onClick={onBasculer}
      >
        <IconePlus />
      </button>
    </div>
  );
}
