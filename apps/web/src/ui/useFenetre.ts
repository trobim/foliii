import { useEffect, type RefObject } from 'react';

/** Les fenêtres ouvertes, la dernière au-dessus : elle seule retient le clavier. */
const ouvertes: HTMLElement[] = [];

const A_TOUCHER =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

/** Le bouton d'avant peut être caché encore un instant (les coins reviennent en fondu). */
const ESSAIS_RETOUR = 10;
const DELAI_RETOUR_MS = 50;

/** Rend le focus à `avant`, sauf si autre chose l'a pris entre-temps. */
function rendreFocus(avant: HTMLElement, essais = ESSAIS_RETOUR) {
  const actif = document.activeElement;
  if (!avant.isConnected || (actif !== null && actif !== document.body)) return;
  avant.focus({ preventScroll: true });
  if (document.activeElement !== avant && essais > 0)
    window.setTimeout(() => rendreFocus(avant, essais - 1), DELAI_RETOUR_MS);
}

/**
 * Le clavier dans une fenêtre (`aria-modal`) : le focus y entre à l'ouverture (sur
 * `data-focus-depart` s'il y en a un), Tab y tourne en rond sans aller aux boutons cachés derrière,
 * et à la fermeture il revient où il était.
 */
export function useFenetre(carte: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const fenetre = carte.current;
    if (!fenetre) return;
    const avant = document.activeElement;
    (fenetre.querySelector<HTMLElement>('[data-focus-depart]') ?? fenetre).focus();
    ouvertes.push(fenetre);
    const tab = (e: KeyboardEvent) => {
      if (e.key !== 'Tab' || ouvertes.at(-1) !== fenetre) return;
      const cibles = [...fenetre.querySelectorAll<HTMLElement>(A_TOUCHER)].filter((c) =>
        c.checkVisibility({ visibilityProperty: true }),
      );
      const bord = e.shiftKey ? cibles[0] : cibles.at(-1);
      const actif = document.activeElement;
      const dedans = actif !== fenetre && fenetre.contains(actif);
      // Au milieu de la fenêtre, le navigateur sait faire ; au bord ou dehors, on boucle.
      if (dedans && actif !== bord) return;
      e.preventDefault();
      (e.shiftKey ? cibles.at(-1) : cibles[0])?.focus();
    };
    document.addEventListener('keydown', tab);
    return () => {
      document.removeEventListener('keydown', tab);
      ouvertes.splice(ouvertes.indexOf(fenetre), 1);
      if (avant instanceof HTMLElement && avant !== document.body) rendreFocus(avant);
    };
  }, [carte]);
}
