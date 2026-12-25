import type { ReactNode } from 'react';
import { IconeFermer, IconeRetour } from './Icones';

interface Props {
  /** `id` du titre, pour `aria-labelledby` de la fenêtre. */
  idTitre?: string;
  titre: string;
  /** Petit dessin devant le titre. */
  icone?: ReactNode;
  /** La croix, toujours en haut à droite. */
  onFermer: () => void;
  nomFermer: string;
  /** La flèche, en haut à gauche, seulement s'il y a un écran d'avant. */
  retour?: { nom: string; onRetour: () => void } | undefined;
  /** Autre chose à gauche, quand il n'y a pas de flèche (les pièces de « Construire »). */
  gauche?: ReactNode;
}

/**
 * Le haut de toutes les fenêtres du jeu (choix de Fabio, 25 décembre 2026) : titre au milieu,
 * croix toujours en haut à droite, flèche à gauche seulement pour revenir à l'écran d'avant.
 */
export function EnTete({ idTitre, titre, icone, onFermer, nomFermer, retour, gauche }: Props) {
  return (
    <header className={gauche && !retour ? 'fenetre-tete avec-gauche' : 'fenetre-tete'}>
      <div className="fenetre-gauche">
        {retour ? (
          <button
            type="button"
            className="bouton rond fenetre-bouton"
            aria-label={retour.nom}
            onClick={retour.onRetour}
          >
            <IconeRetour />
          </button>
        ) : (
          gauche
        )}
      </div>
      <h2 id={idTitre} className="fenetre-titre">
        {icone}
        <span>{titre}</span>
      </h2>
      <button
        type="button"
        className="bouton rond fenetre-bouton fenetre-fermer"
        aria-label={nomFermer}
        onClick={onFermer}
      >
        <IconeFermer />
      </button>
    </header>
  );
}
