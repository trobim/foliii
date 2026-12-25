import type { Commande } from '../regles';

/** Ce qu'on lit d'une `Gamepad` du navigateur (simple à imiter dans les tests). */
export interface EtatManette {
  readonly axes: readonly number[];
  readonly buttons: readonly { readonly pressed: boolean }[];
}
const SEUIL = 0.4;

/**
 * Boutons par leur PLACE (norme « standard » du navigateur) : 0 en bas, 1 à droite, 2 à gauche,
 * 3 en haut. Sur Switch : B saute, Y et X tirent, A lance le solo, toutes les gâchettes tirent.
 * Chrome voit une paire de Joy-Con comme une seule manette, et un Joy-Con seul comme tenu couché.
 */
export function lireManette(g: EtatManette, c: Commande): void {
  const b = (i: number): boolean => g.buttons[i]?.pressed ?? false;
  const [x = 0, y = 0] = g.axes;
  // Hors norme, la croix arrive parfois sur l'axe 9 : -1 = haut, puis +2/7 par huitième de tour ;
  // au repos, une valeur au-dessus de 1 (ou 0 pile avant le premier appui).
  const croix = g.axes[9] ?? 0;
  const pas = croix !== 0 && Math.abs(croix) <= 1.01 ? Math.round((croix + 1) * 3.5) : -1;
  if (x < -SEUIL || b(14) || [5, 6, 7].includes(pas)) c.gauche = true;
  if (x > SEUIL || b(15) || [1, 2, 3].includes(pas)) c.droite = true;
  if (y < -SEUIL || b(12) || [7, 0, 1].includes(pas)) c.haut = true;
  if (y > SEUIL || b(13) || [3, 4, 5].includes(pas)) c.bas = true;
  // Le stick vise où il veut ; la croix garde ses huit directions.
  if (Math.hypot(x, y) > SEUIL) c.angle = Math.atan2(y, x);
  if (b(0)) c.saut = true;
  if (b(1)) c.solo = true;
  if ([2, 3, 4, 5, 6, 7].some(b)) c.tir = true;
}

/** Boutons − ou +. */
export function boutonPause(g: EtatManette): boolean {
  return [8, 9].some((i) => g.buttons[i]?.pressed);
}

export function manettes(): Gamepad[] {
  // `getGamepads` peut manquer (page non sécurisée) ou être interdit par l'hébergeur.
  try {
    return navigator.getGamepads().filter((g): g is Gamepad => g?.connected ?? false);
  } catch {
    return [];
  }
}
