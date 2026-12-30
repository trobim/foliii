import { Hasard } from './hasard';
import { LARGEUR, SOL } from './reglages';
import type { Relief } from './relief';
import { milieuDe } from './socle';
import type { Multiple, Niveau, Porte } from './types';

/** Hauteur de chaque porte : plus elle multiplie, plus elle est petite. */
export const HAUT_PORTE: Record<Multiple, number> = { 2: 46, 5: 40, 10: 30 };
/** La moitié de sa largeur, entre les deux colonnes. */
export const DEMI_PORTE: Record<Multiple, number> = { 2: 12, 5: 10, 10: 8 };
/** Un obus à cet endroit passe par le milieu de la porte, de côté ou en tombant. */
export const dansLaPorte = (p: Porte, x: number, y: number): boolean => {
  const [dx, dy] = [Math.abs(x - p.x), Math.abs(y - p.y)];
  return dx < DEMI_PORTE[p.multiple] && dy < p.haut / 2 && (dx < 4 || dy < 4);
};
/** Ce que garde chaque obus multiplié : ensemble ils frappent plus fort, pas dix fois plus. */
export const PART_PORTE: Record<Multiple, number> = { 2: 1, 5: 0.9, 10: 0.8 };
/** Une cosse multipliée s'ouvre sur moins de pois : cinquante d'un coup, ce serait trop. */
export const POIS_PORTE: Record<Multiple, number> = { 2: 3, 5: 2, 10: 2 };
/** Le temps entre deux obus qui sortent d'une porte, en secondes. */
export const FILE_PORTE = 0.055;
/** De quoi dessiner ses colonnes et ses épis : rien ne doit toucher la roche. */
const AUTOUR = { haut: 7, bas: 4, cote: 5 };

/** Le milieu du trou libre le plus proche de `y` où cette porte tient ; null : pas la place. */
function placeLibre(r: Relief, x: number, y: number, multiple: Multiple): number | null {
  const haut = HAUT_PORTE[multiple];
  const cote = DEMI_PORTE[multiple] + AUTOUR.cote;
  const besoin = haut + AUTOUR.haut + AUTOUR.bas;
  let mieux: number | null = null;
  let debut = 0;
  for (let k = 0; k <= SOL - 16; k++) {
    const libre = k < SOL - 16 && [-1, -0.5, 0, 0.5, 1].every((c) => !r.lire(x + c * cote, k));
    if (libre) continue;
    if (k - debut >= besoin) {
      const min = debut + AUTOUR.haut + haut / 2;
      const max = k - AUTOUR.bas - haut / 2;
      const ici = Math.round(Math.max(min, Math.min(max, y)));
      if (mieux === null || Math.abs(ici - y) < Math.abs(mieux - y)) mieux = ici;
    }
    debut = k + 1;
  }
  return mieux;
}

/**
 * La porte de ce combat, s'il en a une : la x10 au ras d'un pic seul, la x5 au-dessus de la montagne,
 * la x2 plus bas, devant. En duel, toujours au milieu : pareil pour les deux.
 */
export function creerPortes(n: Niveau, r: Relief): Porte[] {
  if (!n.porte) return [];
  const cx = n.duel ? LARGEUR / 2 : milieuDe(n);
  const h = new Hasard(n.graine + 11);
  // Entre deux falaises, il n'y a de place qu'au-dessus.
  const devant = (m: Multiple): boolean => m === 2 && !n.duel && n.obstacle !== 'falaise';
  const placer = (multiple: Multiple): Porte | null => {
    const haut = HAUT_PORTE[multiple];
    const x = devant(multiple) ? cx - 74 - Math.round(h.tirer() * 10) : cx;
    // Le plus haut de la roche autour : entre deux pics, la porte se cacherait.
    const roche = r.sommet(x - 30, 60, n.monde === 'grotte' ? 90 : 0);
    const vise = devant(multiple)
      ? 118
      : n.obstacle === 'sommet' || n.obstacle === 'falaise'
        ? roche - AUTOUR.bas - 3 - haut / 2
        : Math.max(58, roche - 14 - haut / 2);
    const y = placeLibre(r, x, vise, multiple);
    return y === null ? null : { x, y, haut, multiple, servie: [false, false] };
  };
  // Pas la place pour celle-là ? Une plus petite.
  const porte = placer(n.porte) ?? placer(5) ?? placer(10);
  return porte ? [porte] : [];
}
