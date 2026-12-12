import { TEXTES } from '@foliii/content';
import { texteDe, type BilanAbsence } from '@foliii/game-core';
import { TI } from './textes';

interface Props {
  bilan: BilanAbsence;
  onFermer: () => void;
}

/**
 * J2+ : la carte « Pendant ton absence », à l'ouverture du jeu, dans la pile des messages en haut
 * (règle de Fabio : tous les messages en haut). Elle remplace la bulle de Piquou jusqu'au premier
 * toucher (sur elle, sur un cochon d'Inde, sur le sol…). Ce n'est pas un panneau permanent.
 */
export function CarteAbsence({ bilan, onFermer }: Props) {
  return (
    // Toute la carte se touche pour la fermer ; le bouton du bas sert au clavier.
    <section
      className="carte-absence"
      data-evite-menu=""
      role="status"
      aria-label={TEXTES.absence.titre}
      onClick={onFermer}
    >
      <p className="absence-tete">
        <strong className="absence-titre">{TEXTES.absence.titre}</strong>
        <span className="absence-duree">{texteDe(bilan.duree)}</span>
      </p>
      <ul className="absence-lignes">
        {bilan.lignes.map((l, i) => (
          <li key={i}>{texteDe(l)}</li>
        ))}
      </ul>
      <button type="button" className="absence-toucher" aria-label={TI.fermerAbsence}>
        {TEXTES.absence.toucher}
      </button>
    </section>
  );
}
