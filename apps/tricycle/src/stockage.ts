import type { Stockage } from '@foliii/navigateur/compte';

/** Stockage du navigateur ; en navigation privée stricte, la mémoire de la page. */
function ouvrir(): Stockage {
  try {
    window.localStorage.getItem('popcorn-tricycle');
    return window.localStorage;
  } catch {
    const memoire = new Map<string, string>();
    return { getItem: (c) => memoire.get(c) ?? null, setItem: (c, v) => void memoire.set(c, v) };
  }
}

export const stockage = ouvrir();
