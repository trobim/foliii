import { Hasard } from './hasard';
import { LARGEUR, SOL } from './reglages';
import { milieuDe, type Relief } from './relief';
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
 * Les portes de ce combat. Un pic seul : la porte la plus forte, juste au-dessus. Sinon la facile en
 * bas, la moyenne au-dessus de la montagne, la petite tout en haut. En duel, pareil des deux côtés.
 */
export function creerPortes(n: Niveau, r: Relief): Porte[] {
  // Le premier niveau apprend à viser.
  if (n.numero === 1) return [];
  const cx = n.duel ? LARGEUR / 2 : milieuDe(n);
  const h = new Hasard(n.graine + 11);
  const portes: Porte[] = [];
  const mettre = (multiple: Multiple, x: number, vise: number): void => {
    const haut = HAUT_PORTE[multiple];
    const y = placeLibre(r, x, vise, multiple);
    if (y === null) return;
    // Deux portes ne se chevauchent pas.
    if (
      portes.some(
        (p) => Math.abs(p.x - x) < 36 && Math.abs(p.y - y) < (p.haut + haut) / 2 + AUTOUR.haut + 4,
      )
    )
      return;
    portes.push({ x, y, haut, multiple });
  };
  /** Le plus haut de la roche autour de `x` : entre deux pics, la porte se cacherait. */
  const sommet = (x: number): number => r.sommet(x - 30, 60, n.monde === 'grotte' ? 90 : 0);
  if (n.obstacle === 'sommet') {
    mettre(10, cx, sommet(cx) - AUTOUR.bas - 3 - HAUT_PORTE[10] / 2);
    return portes;
  }
  const deux = 74 + Math.round(h.tirer() * 10);
  const cinq = n.duel ? 0 : Math.round((h.tirer() - 0.5) * 24);
  const dix = 58 + Math.round(h.tirer() * 22);
  const [avecDeux, avecDix] = [h.tirer() < 0.8, h.tirer() < 0.7];
  mettre(5, cx + cinq, Math.max(58, sommet(cx + cinq) - 14 - HAUT_PORTE[5] / 2));
  if (n.duel) {
    // La même hauteur des deux côtés, là où la roche laisse la place à l'une et à l'autre ; sinon, aucune.
    const [a, b] = [cx - deux, cx + deux];
    const hauteurs = [a, b].map((x) => placeLibre(r, x, 118, 2)).filter((y) => y !== null);
    const y = hauteurs.find((v) => placeLibre(r, a, v, 2) === v && placeLibre(r, b, v, 2) === v);
    if (y !== undefined) for (const x of [a, b]) mettre(2, x, y);
    mettre(10, cx, 28);
  } else {
    if (avecDeux) mettre(2, cx - deux, 118);
    if (avecDix) mettre(10, cx + dix, 28);
  }
  return portes;
}
