import { VISAGES } from '@foliii/content';
import { humeur, satisfaction, type Ferme } from '@foliii/game-core';
import { Etoile } from './BoutonAction';
import { Jauge, MiniJauge } from './Jauge';
import { remplir, TI } from './textes';

interface Props {
  ferme: Ferme;
  selectionId: string | null;
  /** Cochon d'Inde à aller voir d'abord (conseil de Piquou), s'il n'est pas déjà choisi. */
  cochonConseille: string | null;
  nettoyerConseille: boolean;
  onChoisir: (id: string) => void;
  onNettoyer: () => void;
}

/**
 * Sous la ligne du haut, à droite : un jeton par cochon d'Inde (visage d'humeur, nom, mini
 * barre de santé), puis la propreté de la cabane et le bouton Nettoyer.
 */
export function Jetons({
  ferme,
  selectionId,
  cochonConseille,
  nettoyerConseille,
  onChoisir,
  onNettoyer,
}: Props) {
  return (
    <div className="jetons">
      <div className="jetons-cochons" role="group" aria-label={TI.choixCochon}>
        {ferme.cochons.map((c) => {
          const choisi = c.id === selectionId;
          const conseille = c.id === cochonConseille;
          return (
            <div key={c.id} className="jeton">
              <button
                type="button"
                className={`bouton jeton-bouton${conseille ? ' conseille' : ''}`}
                aria-pressed={choisi}
                onClick={() => onChoisir(c.id)}
              >
                {conseille && <Etoile />}
                <span className="visage" aria-hidden="true">
                  {VISAGES[humeur(c, ferme)]}
                </span>
                <span className="jeton-nom">{c.nom}</span>
              </button>
              <MiniJauge
                nom={remplir(TI.jauges.sante, { nom: c.nom })}
                valeur={satisfaction(c, ferme)}
              />
            </div>
          );
        })}
      </div>
      <div className="jeton jeton-cabane">
        <Jauge
          nom={TI.jauges.cabane}
          titre={TI.titresJauges.cabane}
          emoji={TI.emojis.cabane}
          valeur={ferme.proprete}
          couleur="cabane"
        />
        <button
          type="button"
          className={`bouton nettoyer bouton-nettoyer${nettoyerConseille ? ' conseille' : ''}`}
          onClick={onNettoyer}
        >
          {nettoyerConseille && <Etoile />}
          <span className="action-emoji" aria-hidden="true">
            {TI.emojis.nettoyer}
          </span>
          {TI.nettoyer}
        </button>
      </div>
    </div>
  );
}
