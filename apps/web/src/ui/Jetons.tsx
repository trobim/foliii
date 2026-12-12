import { satisfaction, type Ferme } from '@foliii/game-core';
import { Etoile } from './BoutonAction';
import { Illustration } from './Illustrations';
import { Jauge, MiniJauge } from './Jauge';
import { remplir, TI } from './textes';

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
      aria-label={TI.cabane}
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
        <Illustration emoji={TI.emojis.nettoyer} classe="action-emoji" />
        {TI.nettoyer}
      </button>
    </div>
  );
}

/**
 * Le nid douillet pour le clavier et les lecteurs d'écran (à l'œil, on touche le nid dans la
 * scène) : caché, il n'apparaît qu'au focus, comme la cabane.
 */
export function NidClavier({ ouvert, onToucher }: { ouvert: boolean; onToucher: () => void }) {
  return (
    <div className="cache-focus jeton-nid" data-evite-menu="">
      <button
        type="button"
        className="bouton bouton-nid"
        aria-expanded={ouvert}
        onClick={onToucher}
      >
        {TI.nid}
      </button>
    </div>
  );
}
