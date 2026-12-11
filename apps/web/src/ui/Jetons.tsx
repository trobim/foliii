import { VISAGES } from '@foliii/content';
import { humeur, satisfaction, type Ferme } from '@foliii/game-core';
import { Etoile } from './BoutonAction';
import { Jauge, MiniJauge } from './Jauge';
import { A_AJOUTER_AU_CONTENU as AJ, remplir, TI } from './textes';

interface ChoixProps {
  ferme: Ferme;
  selectionId: string | null;
  /** Cochon d'Inde à aller voir d'abord (conseil de Piquou), s'il n'est pas déjà choisi. */
  cochonConseille: string | null;
  onChoisir: (id: string) => void;
}

/**
 * Choix d'un cochon d'Inde sans toucher la scène (clavier, lecteur d'écran). À l'œil, on choisit
 * en touchant le cochon d'Inde dans la prairie : ce groupe reste donc caché, et ne se montre
 * qu'au focus clavier, comme un lien d'évitement.
 */
export function ChoixCochons({ ferme, selectionId, cochonConseille, onChoisir }: ChoixProps) {
  return (
    <div
      className="cache-focus choix-cochons"
      role="group"
      aria-label={TI.choixCochon}
      data-evite-menu=""
    >
      {ferme.cochons.map((c) => {
        const conseille = c.id === cochonConseille;
        return (
          <div key={c.id} className="jeton">
            <button
              type="button"
              className={`bouton jeton-bouton${conseille ? ' conseille' : ''}`}
              aria-pressed={c.id === selectionId}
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
  );
}

interface CabaneProps {
  proprete: number;
  nettoyerConseille: boolean;
  onNettoyer: () => void;
}

/**
 * La cabane pour le clavier et les lecteurs d'écran. À l'œil, sa propreté est la barre au-dessus
 * du toit et on la nettoie en touchant la cabane dans la scène : ce groupe reste caché et ne se
 * montre qu'au focus clavier, comme le choix des cochons d'Inde.
 */
export function CabaneClavier({ proprete, nettoyerConseille, onNettoyer }: CabaneProps) {
  return (
    <div
      className="cache-focus jeton-cabane"
      role="group"
      aria-label={AJ.cabane}
      data-evite-menu=""
    >
      <Jauge
        nom={TI.jauges.cabane}
        titre={TI.titresJauges.cabane}
        emoji={TI.emojis.cabane}
        valeur={proprete}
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
  );
}
