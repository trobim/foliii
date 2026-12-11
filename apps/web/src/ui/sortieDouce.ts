/** Durée de l'animation de sortie (ms), à garder d'accord avec style.css (.fantome). */
export const DUREE_SORTIE = 170;

/** Vrai quand les animations sont coupées (réglage du système ou du joueur). */
function mouvementsCoupes(parent: Element): boolean {
  return (
    parent.closest('.mouvement-reduit') !== null ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
  );
}

/**
 * Fait disparaître en douceur un panneau que React vient de retirer : une copie inerte (cachée
 * aux lecteurs d'écran, au clavier et aux doigts) reste à sa place le temps de l'animation de
 * sortie, puis s'efface. Aucun saut : le panneau rétrécit et s'estompe là où il était.
 */
export function sortieDouce(el: HTMLElement | null, parent: HTMLElement | null): void {
  if (!el || !parent || mouvementsCoupes(parent)) return;
  const copie = el.cloneNode(true) as HTMLElement;
  copie.removeAttribute('id');
  copie.removeAttribute('role');
  copie.removeAttribute('aria-label');
  for (const n of copie.querySelectorAll('[id]')) n.removeAttribute('id');
  copie.setAttribute('aria-hidden', 'true');
  copie.inert = true;
  copie.classList.add('fantome');
  parent.appendChild(copie);
  window.setTimeout(() => copie.remove(), DUREE_SORTIE);
}

/**
 * Ref de rappel qui garde l'élément et son parent, et lance sa sortie douce quand React le
 * retire. À créer une fois par panneau (useMemo ou useCallback).
 */
export function refAvecSortie(suite?: (el: HTMLElement | null) => void) {
  let courant: HTMLElement | null = null;
  let parent: HTMLElement | null = null;
  return (el: HTMLElement | null) => {
    if (el) {
      courant = el;
      parent = el.parentElement;
    } else {
      sortieDouce(courant, parent);
      courant = null;
    }
    suite?.(el);
  };
}
