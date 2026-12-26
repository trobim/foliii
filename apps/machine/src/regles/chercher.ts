import { gagne, jouer, suivre } from './essai';
import { eclairer } from './lumiere';
import { en, libre, placesDe, reste } from './plateau';
import type { Case, Etat, Piece, Plateau } from './types';

/** Les cases où un objet de plus changerait quelque chose : sur la lumière, ou sur une chute. */
function utiles(p: Plateau, pieces: readonly Piece[]): Case[] {
  const vues = new Map<string, Case>();
  const noter = (x: number, y: number): void => {
    if (libre(p, x, y) && !en(pieces, x, y)) vues.set(`${x},${y}`, { x, y });
  };
  const eclairees = (etat: Etat): void => {
    for (const { de, a } of eclairer(p, pieces, etat).rayons) {
      const [dx, dy] = [Math.sign(a.x - de.x), Math.sign(a.y - de.y)];
      for (let x = de.x, y = de.y; ; x += dx, y += dy) {
        noter(x, y);
        if (dx * (a.x - x) + dy * (a.y - y) < 1) break;
      }
    }
  };
  let etat = p.depart;
  eclairees(etat);
  for (let e = suivre(p, pieces, etat); e; e = suivre(p, pieces, etat)) {
    etat = e.etat;
    eclairees(etat);
    if (e.quoi === 'tombe') for (const c of e.chemin) noter(c.x, c.y);
    if (e.quoi === 'balance') noter(e.fin.x, e.fin.y);
  }
  return [...vues.values()];
}

/** Toutes les façons de gagner, au plus `max`, chacune sans objet inutile à la fin. */
export function solutions(p: Plateau, max = 50): Piece[][] {
  const trouvees = new Map<string, Piece[]>();
  const vus = new Set<string>();
  const cle = (l: readonly Piece[]): string =>
    l
      .map((q) =>
        // L'ordre des coups de ciseaux compte.
        q.outil === 'ciseaux'
          ? `ciseaux${q.x}${q.y}n${l.filter((r) => r.outil === 'ciseaux').indexOf(q)}`
          : `${q.outil}${q.x}${q.y}${q.outil === 'miroir' ? q.sens : ''}`,
      )
      .sort()
      .join();
  const explorer = (pieces: Piece[]): void => {
    const c = cle(pieces);
    if (vus.has(c) || trouvees.size >= max) return;
    vus.add(c);
    if (gagne(p, pieces, jouer(p, pieces))) {
      trouvees.set(c, pieces);
      return;
    }
    for (const outil of new Set(reste(p, pieces)))
      for (const { x, y } of placesDe(p, outil)?.filter((k) => !en(pieces, k.x, k.y)) ??
        utiles(p, pieces))
        for (const sens of outil === 'miroir' ? (['/', '\\'] as const) : (['/'] as const))
          explorer([...pieces, { outil, x, y, sens }]);
  };
  explorer([]);
  // Une solution qui en contient une autre n'en est pas une de plus.
  const toutes = [...trouvees.values()];
  const cles = toutes.map((s) => new Set(s.map((q) => cle([q]))));
  return toutes.filter(
    (_, i) =>
      !cles.some(
        (a, j) => j !== i && a.size < cles[i]!.size && [...a].every((k) => cles[i]!.has(k)),
      ),
  );
}
