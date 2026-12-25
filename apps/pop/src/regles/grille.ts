import { COLONNES, LIGNES } from './reglages';
import type { Aliment, Mission, Piece } from './types';

type Vue = readonly (Piece | null)[];

export const ligne = (i: number): number => Math.floor(i / COLONNES);
export const colonne = (i: number): number => i % COLONNES;
export const place = (l: number, c: number): number => l * COLONNES + c;
export const dedans = (l: number, c: number): boolean =>
  l >= 0 && l < LIGNES && c >= 0 && c < COLONNES;
/** Combien il reste à faire dans la mission du monde. */
export function aFaire(
  mission: Mission | null,
  p: { readonly grille: Vue; readonly feuilles: readonly boolean[] },
): number {
  if (mission === null) return 0;
  if (mission === 'feuilles') return p.feuilles.filter(Boolean).length;
  return p.grille.filter((x) => x && aViser(mission, x)).length;
}
/** Cette pièce est-elle à casser, libérer ou sortir ? Les feuilles, elles, sont sous les pièces. */
export function aViser(mission: Mission, x: Piece): boolean {
  if (mission === 'feuilles') return false;
  if (mission === 'glace') return x.prise === 'glace';
  if (mission === 'lianes') return x.prise === 'liane';
  return (
    x.objet === { pots: 'pot', pasteques: 'pasteque', grains: 'grain', etoiles: 'etoile' }[mission]
  );
}
export const voisines = (a: number, b: number): boolean =>
  Math.abs(ligne(a) - ligne(b)) + Math.abs(colonne(a) - colonne(b)) === 1;

export function autour(i: number): number[] {
  const [l, c] = [ligne(i), colonne(i)];
  return (
    [
      [l - 1, c],
      [l + 1, c],
      [l, c - 1],
      [l, c + 1],
    ] as const
  )
    .filter(([x, y]) => dedans(x, y))
    .map(([x, y]) => place(x, y));
}

export interface Groupe {
  readonly aliment: Aliment;
  readonly cases: readonly number[];
  /** Plus longue suite couchée et plus longue suite debout (0 : aucune). */
  readonly h: number;
  readonly v: number;
}

/** Les alignements de trois ou plus ; ceux qui se croisent ne font qu'un groupe. */
export function groupes(g: Vue): Groupe[] {
  const suites: { cases: number[]; sens: 'h' | 'v'; aliment: Aliment }[] = [];
  const chercher = (n: number, m: number, a: (i: number, j: number) => number, sens: 'h' | 'v') => {
    for (let i = 0; i < n; i++) {
      let debut = 0;
      for (let j = 1; j <= m; j++) {
        const avant = g[a(i, debut)]?.aliment ?? null;
        if (j < m && avant !== null && g[a(i, j)]?.aliment === avant) continue;
        if (avant !== null && j - debut >= 3) {
          const cases = Array.from({ length: j - debut }, (_, k) => a(i, debut + k));
          suites.push({ cases, sens, aliment: avant });
        }
        debut = j;
      }
    }
  };
  chercher(LIGNES, COLONNES, place, 'h');
  chercher(COLONNES, LIGNES, (c, l) => place(l, c), 'v');

  const faits: { aliment: Aliment; cases: Set<number>; h: number; v: number }[] = [];
  for (const s of suites) {
    const touches = faits.filter(
      (f) => f.aliment === s.aliment && s.cases.some((i) => f.cases.has(i)),
    );
    const f = { aliment: s.aliment, cases: new Set(s.cases), h: 0, v: 0 };
    f[s.sens] = s.cases.length;
    for (const t of touches) {
      t.cases.forEach((i) => f.cases.add(i));
      f.h = Math.max(f.h, t.h);
      f.v = Math.max(f.v, t.v);
      faits.splice(faits.indexOf(t), 1);
    }
    faits.push(f);
  }
  return faits.map((f) => ({ ...f, cases: [...f.cases] }));
}

const bouge = (p: Piece | null | undefined): p is Piece =>
  !!p && p.objet !== 'pot' && p.objet !== 'grain' && !p.prise;

/** Longueur des suites couchée et debout qui passent par la case `i`. */
export function suitesEn(g: Vue, i: number): { h: number; v: number } {
  const a = g[i]?.aliment ?? null;
  if (a === null) return { h: 0, v: 0 };
  const [l, c] = [ligne(i), colonne(i)];
  const compter = (dl: number, dc: number): number => {
    let n = 0;
    while (
      dedans(l + dl * (n + 1), c + dc * (n + 1)) &&
      g[place(l + dl * (n + 1), c + dc * (n + 1))]?.aliment === a
    )
      n++;
    return n;
  };
  return { h: 1 + compter(0, -1) + compter(0, 1), v: 1 + compter(-1, 0) + compter(1, 0) };
}

/** Deux pièces spéciales, ou un champignon arc-en-ciel avec n'importe quoi. */
export const duo = (a: Piece, b: Piece): boolean =>
  !a.objet &&
  !b.objet &&
  (a.special === 'arc' || b.special === 'arc' || (a.special !== null && b.special !== null));

/** Échanger ces deux cases voisines donne-t-il quelque chose ? */
export function permis(g: Vue, a: number, b: number): boolean {
  const [pa, pb] = [g[a], g[b]];
  if (!voisines(a, b) || !bouge(pa) || !bouge(pb)) return false;
  if (duo(pa, pb)) return true;
  if (pa.aliment === pb.aliment) return false;
  const essai = [...g];
  essai[a] = pb;
  essai[b] = pa;
  return [a, b].some((i) => {
    const s = suitesEn(essai, i);
    return s.h >= 3 || s.v >= 3;
  });
}

export function coupsPossibles(g: Vue): [number, number][] {
  const sortie: [number, number][] = [];
  for (let i = 0; i < g.length; i++) {
    if (colonne(i) < COLONNES - 1 && permis(g, i, i + 1)) sortie.push([i, i + 1]);
    if (ligne(i) < LIGNES - 1 && permis(g, i, i + COLONNES)) sortie.push([i, i + COLONNES]);
  }
  return sortie;
}
