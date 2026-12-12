import { forwardRef, useEffect, useRef, type Ref } from 'react';
import type { ObjetId, Rotation } from '@foliii/content';
import type { CaseFerme } from '@foliii/game-core';
import { IconeOk, IconeTourner } from './Icones';
import { nomObjet, TP } from './deplacement';

interface BarreProps {
  objet: ObjetId;
  rotation: Rotation;
  coin: CaseFerme | null;
  valide: boolean;
  /** Le doigt tient l'objet : les boutons s'effacent (il n'y a qu'une main sur un téléphone). */
  glisse: boolean;
  /** Change de valeur : le bouton Tourner fait une petite secousse (aucune rotation ne va ici). */
  secousse: number;
  onTourner: () => void;
  onOk: () => void;
  /** Ouvert au clavier : le focus va sur Tourner. */
  focus: boolean;
}

/**
 * Boutons de l'objet posé mais encore ajustable : « Tourner » (un quart de tour) et « OK »
 * (fini). Posés sous l'objet par GestePlacement (style.transform), dans l'écran. Un mot chacun,
 * boutons « jouet » de 64 px de haut.
 */
export const BarrePlacement = forwardRef(function BarrePlacement(
  { objet, rotation, coin, valide, glisse, secousse, onTourner, onOk, focus }: BarreProps,
  ref: Ref<HTMLDivElement>,
) {
  const tourner = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (focus) tourner.current?.focus();
  }, [focus, objet]);
  const premiere = useRef(secousse);
  useEffect(() => {
    const el = tourner.current;
    if (!el || secousse === premiere.current) return;
    el.classList.remove('secoue');
    // Relance l'animation (lecture de la taille entre les deux).
    void el.offsetWidth;
    el.classList.add('secoue');
  }, [secousse]);
  return (
    <div
      ref={ref}
      className={glisse ? 'barre-placement glisse' : 'barre-placement'}
      role="group"
      aria-label={nomObjet(objet)}
      data-testid="barre-placement"
      data-objet={objet}
      data-i={coin?.i ?? ''}
      data-j={coin?.j ?? ''}
      data-rotation={rotation}
      data-valide={valide}
      data-glisse={glisse}
      data-evite-menu=""
    >
      <button
        ref={tourner}
        type="button"
        className="bouton dialogue-bouton secondaire bouton-placement"
        data-testid="placement-tourner"
        onClick={onTourner}
        onAnimationEnd={(e) => e.currentTarget.classList.remove('secoue')}
      >
        <IconeTourner />
        {TP.tourner}
      </button>
      <button
        type="button"
        className="bouton dialogue-bouton principal bouton-placement"
        data-testid="placement-ok"
        onClick={onOk}
      >
        <IconeOk />
        {TP.ok}
      </button>
    </div>
  );
});

/**
 * Déplacer un objet sans toucher la scène (clavier, lecteur d'écran, tests) : un jeton par objet
 * présent, caché et visible au focus seulement (comme les autres jetons). Il ouvre l'objet en mode
 * ajustable : flèches pour bouger d'une case, R ou Tourner, Entrée pour OK, Échap pour annuler.
 */
export function PlacementClavier({
  presents,
  choisi,
  onChoisir,
}: {
  presents: readonly ObjetId[];
  choisi: ObjetId | null;
  onChoisir: (objet: ObjetId) => void;
}) {
  if (presents.length === 0) return null;
  return (
    <div
      className="cache-focus jeton-placement"
      role="group"
      aria-label={TP.astuce}
      data-evite-menu=""
    >
      {presents.map((id) => (
        <button
          key={id}
          type="button"
          className="bouton bouton-emplacement"
          data-testid={`deplacer-${id}`}
          data-objet={id}
          aria-pressed={id === choisi}
          onClick={() => onChoisir(id)}
        >
          {TP.deplacer(id)}
        </button>
      ))}
    </div>
  );
}
