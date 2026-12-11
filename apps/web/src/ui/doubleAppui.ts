/** Délai maximal entre deux appuis pour faire un double appui (ms). */
export const DELAI_DOUBLE_APPUI = 350;

export interface Appui {
  id: string;
  t: number;
}

/**
 * Vrai si cet appui sur `id`, à l'instant `t` (ms), suit un appui sur le même cochon d'Inde
 * depuis moins de `DELAI_DOUBLE_APPUI` : c'est un double appui (il referme la fiche).
 */
export function estDoubleAppui(precedent: Appui | null, id: string, t: number): boolean {
  return precedent !== null && precedent.id === id && t - precedent.t <= DELAI_DOUBLE_APPUI;
}
