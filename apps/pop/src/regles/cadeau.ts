import type { SpecialCadeau } from '@foliii/content/cadeauJour';
import { Hasard } from './hasard';
import type { Partie, Special } from './types';

/**
 * Le cadeau du jour : des aliments du plateau deviennent spéciaux avant le premier coup. Le niveau
 * reste le même pour tous (`creerNiveau`), et rien n'éclate tout seul.
 */
export function poserCadeau(partie: Partie, cadeau: readonly SpecialCadeau[]): Partie {
  if (cadeau.length === 0) return partie;
  const h = new Hasard(partie.alea);
  const libres = partie.grille.flatMap((p, i) =>
    p && !p.objet && !p.prise && p.special === null ? [i] : [],
  );
  const places = h.melanger(libres).slice(0, cadeau.length);
  const grille = [...partie.grille];
  places.forEach((i, k) => {
    const quoi = cadeau[k]!;
    const special: Special = quoi === 'botte' ? h.choisir(['botte-h', 'botte-v'] as const) : quoi;
    const p = grille[i]!;
    grille[i] = { ...p, special, aliment: special === 'arc' ? null : p.aliment };
  });
  return { ...partie, grille };
}
