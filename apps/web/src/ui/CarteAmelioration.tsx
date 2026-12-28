import { ACHATS, TEXTES_MARCHE, type AchatId, type AmeliorableId } from '@foliii/content';
import {
  ALLURES_MAX,
  allureObjet,
  etatAchat,
  prochaineAmelioration,
  type Ferme,
} from '@foliii/game-core';
import { IMAGES_ALLURES, achatDAllure } from './allures';
import { LigneAchat } from './Construire';
import { Dialogue } from './Dialogues';
import { avantagesDe } from './MarcheCartes';
import { TI } from './textes';

const achatDe = (id: AchatId) => ACHATS.find((a) => a.id === id)!;

/**
 * Toucher l'abreuvoir ou la mangeoire (dessin choisi par Fabio, 28 décembre 2026) : son allure en
 * grand, cinq pastilles, et l'amélioration suivante à acheter d'un toucher (la dernière prise : ce qu'elle
 * apporte).
 */
export function CarteAmelioration({
  ferme,
  objet,
  onAcheter,
  onFermer,
}: {
  ferme: Ferme;
  objet: AmeliorableId;
  onAcheter: (achat: AchatId) => void;
  onFermer: () => void;
}) {
  const allure = allureObjet(ferme, objet);
  const actuel = achatDe(achatDAllure(ferme, objet));
  const suivante = prochaineAmelioration(ferme, objet);
  return (
    <Dialogue
      titre={achatDe(objet).nom}
      onAnnuler={onFermer}
      fermer={TI.fermer}
      classe="carte-amelioration"
    >
      <span className="amelioration-image">
        <img
          src={IMAGES_ALLURES[actuel.id]}
          alt={actuel.nom}
          width={384}
          height={384}
          draggable={false}
        />
      </span>
      <span className="amelioration-niveaux" role="img" aria-label={`${allure} / ${ALLURES_MAX}`}>
        {Array.from({ length: ALLURES_MAX }, (_, k) => (
          <span key={k} className={k < allure ? 'plein' : ''} />
        ))}
      </span>
      {suivante ? (
        <ul className="gm-achats amelioration-suivante" aria-label={TEXTES_MARCHE.libelles.acheter}>
          <LigneAchat
            achat={achatDe(suivante)}
            etat={etatAchat(ferme, suivante)}
            onChoisir={() => onAcheter(suivante)}
          />
        </ul>
      ) : (
        <p className="amelioration-bonus">
          {avantagesDe(actuel)
            .map((a) => a.texte)
            .join(' · ')}
        </p>
      )}
    </Dialogue>
  );
}
