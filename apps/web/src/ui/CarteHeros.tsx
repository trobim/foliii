import { MONDES, TEXTES_MARCHE, TEXTES_MONDES, TYPES, type MondeAventureId } from '@foliii/content';
import { Vignette } from './Carnet';
import { Dialogue } from './Dialogues';
import { ICONES_MARCHE, Illustration } from './Illustrations';
import { remplir, TI } from './textes';

/**
 * La carte plein écran « Mimou te fait confiance ! » : le héros d'un monde rejoint la ferme (ou
 * gagne son pouvoir, s'il y vit déjà), avec ce qu'il rapporte. Même habillage que celle de Poupi (CartePoupi.tsx), aux couleurs du monde.
 */
export function CarteHeros({ monde, onFermer }: { monde: MondeAventureId; onFermer: () => void }) {
  const { heros, recompenses } = MONDES[monde];
  const type = TYPES.find((t) => t.id === heros.type);
  const { pieces, xp } = recompenses.heros;
  return (
    <Dialogue
      titre={TEXTES_MONDES[monde].libelles.heros}
      onAnnuler={onFermer}
      classe="dialogue-poupi"
      classeVoile={`voile-poupi voile-${monde}`}
    >
      <div className="poupi-portrait" aria-hidden="true">
        <span className="poupi-eclat" />
        {type && <Vignette type={type} obtenu />}
      </div>
      {!heros.rejoint && <p className="poupi-pouvoir">{TEXTES_MONDES[monde].heros.gagne}</p>}
      <ul className="poupi-gains">
        <li className="pastille-gain">
          <Illustration emoji={ICONES_MARCHE.piece} classe="gain-icone" />
          {`+${remplir(TEXTES_MARCHE.libelles.pieces, { n: pieces })}`}
        </li>
        <li className="pastille-gain">
          <Illustration emoji={ICONES_MARCHE.etoile} classe="gain-icone" />
          {`+${remplir(TEXTES_MARCHE.libelles.xp, { n: xp })}`}
        </li>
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
