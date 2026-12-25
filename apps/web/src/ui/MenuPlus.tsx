import { useMemo } from 'react';
import { refAvecSortie } from './sortieDouce';
import { BoutonRond } from './BoutonAction';
import { pointsSurArc } from './geometrie';
import { IconePlus } from './Icones';
import { TI } from './textes';

export type EntreePlus = 'construire' | 'carnet';
const ENTREES: readonly EntreePlus[] = ['construire', 'carnet'];

/**
 * Rayon de l'éventail autour du « + » (px CSS) : serré, puisqu'il n'y a plus de libellé
 * (Fabio, 12 décembre 2026). Deux disques voisins (64 px) restent séparés d'au moins 12 px.
 */
export const RAYON_EVENTAIL = 100;
/**
 * Les entrées sont des icônes seules, sans libellé écrit (choix de Fabio : les libellés se
 * chevauchaient sur téléphone) ; chacune garde son nom accessible.
 *
 * Trois places (la troisième, à gauche du « + », est libre) : l'éventail s'ouvre du haut (juste au-dessus du « + », 360°) vers la gauche (270°) : il reste dans l'écran, en bas à droite.
 */
export const POINTS_EVENTAIL = pointsSurArc(3, RAYON_EVENTAIL, 360, 270);

const ID_EVENTAIL = 'eventail-plus';

interface Props {
  ouvert: boolean;
  onBasculer: () => void;
  onEntree: (e: EntreePlus) => void;
  /** Les entrées montrées (toutes par défaut ; au Mont Givre, le carnet seulement). */
  entrees?: readonly EntreePlus[] | undefined;
}

/** Gros bouton « + » en bas à droite, qui s'ouvre en éventail : Construire et Carnet. */
export function MenuPlus({ ouvert, onBasculer, onEntree, entrees = ENTREES }: Props) {
  const refEventail = useMemo(() => refAvecSortie(), []);
  // Moins d'entrées : elles gardent les premières places de l'éventail (juste au-dessus du « + »).
  return (
    <div className="plus-zone" data-evite-menu="">
      {ouvert && (
        <div ref={refEventail} id={ID_EVENTAIL} className="eventail">
          {entrees.map((e, i) => (
            <BoutonRond
              key={e}
              classe={`entree-plus entree-${e}`}
              emoji={TI.emojis[e]}
              texte={TI[e]}
              onClick={() => onEntree(e)}
              tuto={e === 'carnet' ? 'carnet' : undefined}
              x={POINTS_EVENTAIL[i]?.x ?? 0}
              y={POINTS_EVENTAIL[i]?.y ?? 0}
              sansTexte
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
        data-tuto="plus"
        onClick={onBasculer}
      >
        <IconePlus />
      </button>
    </div>
  );
}
