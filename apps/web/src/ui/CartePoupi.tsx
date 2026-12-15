import { NEIGE, TEXTES_MARCHE, TEXTES_NEIGE, TYPES } from '@foliii/content';
import { Vignette } from './Carnet';
import { Dialogue } from './Dialogues';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { remplir, TI } from './textes';

/**
 * La carte plein écran « Poupi te fait confiance ! » (rendu NEIGE-D) : le héros de la Neige
 * rejoint la ferme. Son portrait, ce qu'il rapporte (pièces et XP de NEIGE.recompenses.poupi),
 * et un seul bouton pour revenir à l'île.
 */
export function CartePoupi({ onFermer }: { onFermer: () => void }) {
  const poupi = TYPES.find((t) => t.id === NEIGE.poupi.type);
  const { pieces, xp } = NEIGE.recompenses.poupi;
  return (
    <Dialogue
      titre={TEXTES_NEIGE.libelles.poupiConfiance}
      onAnnuler={onFermer}
      classe="dialogue-poupi"
      classeVoile="voile-poupi"
    >
      <div className="poupi-portrait" aria-hidden="true">
        <span className="poupi-eclat" />
        {poupi && <Vignette type={poupi} obtenu />}
      </div>
      <ul className="poupi-gains">
        {pieces > 0 && (
          <li className="pastille-gain">
            <Illustration emoji={ICONES_MARCHE.piece} classe="gain-icone" />
            {`+${remplir(TEXTES_MARCHE.libelles.pieces, { n: pieces })}`}
          </li>
        )}
        {xp > 0 && (
          <li className="pastille-gain">
            <Illustration emoji={ICONES_MARCHE.etoile} classe="gain-icone" />
            {`+${remplir(TEXTES_MARCHE.libelles.xp, { n: xp })}`}
          </li>
        )}
      </ul>
      <div className="dialogue-boutons">
        <button
          type="button"
          className="bouton dialogue-bouton principal"
          data-focus-depart=""
          onClick={onFermer}
        >
          {TI.fermer}
        </button>
      </div>
    </Dialogue>
  );
}
