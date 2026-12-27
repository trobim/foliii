/**
 * On entre dans son compte sur la page des jeux, et Piquou souhaite la bienvenue à la ferme, une
 * page plus loin : ce petit mot fait le lien (le temps de l'onglet, lu une seule fois).
 */
export type Bienvenue = 'creation' | 'entree';

const CLE_BIENVENUE = 'foliii.bienvenue';

export function noterBienvenue(b: Bienvenue): void {
  try {
    window.sessionStorage.setItem(CLE_BIENVENUE, b);
  } catch {
    // Stockage refusé : Piquou dira simplement bonjour.
  }
}

export function prendreBienvenue(): Bienvenue | null {
  try {
    const b = window.sessionStorage.getItem(CLE_BIENVENUE);
    window.sessionStorage.removeItem(CLE_BIENVENUE);
    return b === 'creation' || b === 'entree' ? b : null;
  } catch {
    return null;
  }
}

const CLE_CREATION = 'foliii.parents.question';

/** Le joueur dont le compte vient d'être créé ici ; `null` : la question des parents a sa réponse. */
export function noterCreation(joueurId: string | null): void {
  try {
    if (joueurId === null) window.sessionStorage.removeItem(CLE_CREATION);
    else window.sessionStorage.setItem(CLE_CREATION, joueurId);
  } catch {
    // Stockage refusé : la question ne survit pas à un rechargement.
  }
}

export function lireCreation(): string | null {
  try {
    return window.sessionStorage.getItem(CLE_CREATION);
  } catch {
    return null;
  }
}
