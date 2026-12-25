import { coupsPossibles, duo, suitesEn } from './grille';
import type { Hasard } from './hasard';
import { commencer, jouer } from './jouer';
import type { Niveau, Partie } from './types';

/** Le meilleur coup à première vue : nourrir d'abord, fabriquer des spéciales ensuite. */
export function choisirCoup(p: Partie, h: Hasard | null): [number, number] | null {
  let mieux: [number, number] | null = null;
  let note = -Infinity;
  const veut = new Set(p.convives.flatMap((c) => (c.tours > 0 ? [c.envie] : [])));
  for (const [a, b] of coupsPossibles(p.grille)) {
    const [pa, pb] = [p.grille[a]!, p.grille[b]!];
    let n = 0;
    if (duo(pa, pb)) n = 14;
    else {
      const g = [...p.grille];
      g[a] = pb;
      g[b] = pa;
      for (const i of [a, b]) {
        const { h: x, v: y } = suitesEn(g, i);
        const taille = (x >= 3 ? x : 0) + (y >= 3 ? y : 0);
        if (taille === 0) continue;
        n += taille * (veut.has(g[i]!.aliment!) ? 3 : 1);
        if (taille >= 4) n += 5;
        if (g[i]!.special) n += 5;
      }
    }
    // Un enfant ne voit pas tout : l'hésitation du robot fait varier ses parties.
    n += h ? h.tirer() * 6 : 0;
    if (n > note) [note, mieux] = [n, [a, b]];
  }
  return mieux;
}

/** Joue jusqu'à la victoire et rend le nombre de coups (Infinity : pas gagné en `limite` coups). */
export function coupsPourGagner(niveau: Niveau, h: Hasard | null, limite: number): number {
  let p: Partie = commencer({ ...niveau, coups: limite });
  while (p.fin === null) {
    const coup = choisirCoup(p, h);
    if (!coup) return Infinity;
    p = jouer(p, coup[0], coup[1], false)!.partie;
  }
  return p.fin === 'gagne' ? limite - p.coups : Infinity;
}
