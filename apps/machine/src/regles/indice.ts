import { solutions } from './chercher';
import { en } from './plateau';
import type { Piece, Plateau } from './types';

const memoire = new WeakMap<Plateau, Piece[]>();
/** La solution du niveau, cherchée une seule fois. */
export function solutionDe(p: Plateau): Piece[] {
  let s = memoire.get(p);
  if (!s) memoire.set(p, (s = solutions(p, 1)[0] ?? []));
  return s;
}

/**
 * Un pas vers la solution : le montage avec un objet de plus à sa place. `null` si tout y est déjà.
 * Quand tout est bien posé sauf un objet en trop, c'est lui qui part.
 */
export function aider<P extends Piece>(
  p: Plateau,
  pieces: readonly P[],
): { pieces: (P | Piece)[]; pose: Piece | null } | null {
  const solution = solutionDe(p);
  const ciseaux = (l: readonly Piece[]): Piece[] => l.filter((q) => q.outil === 'ciseaux');
  const juste = (q: Piece): boolean => {
    const la = en(pieces, q.x, q.y);
    if (la?.outil !== q.outil) return false;
    if (q.outil === 'miroir') return la.sens === q.sens;
    // Les ciseaux doivent aussi couper au bon moment.
    return q.outil !== 'ciseaux' || ciseaux(pieces).indexOf(la) === ciseaux(solution).indexOf(q);
  };
  const pose = solution.find((q) => !juste(q));
  if (!pose) {
    const bonnes = pieces.filter((q) => en(solution, q.x, q.y));
    return bonnes.length < pieces.length ? { pieces: bonnes, pose: null } : null;
  }
  let reste: P[] = pieces.filter((q) => q.x !== pose.x || q.y !== pose.y);
  // Plus d'objet pareil dans le tiroir : on reprend un de ceux qui sont mal posés.
  const total = p.tiroir.filter((o) => o === pose.outil).length;
  if (reste.filter((q) => q.outil === pose.outil).length >= total) {
    const place = (q: P): boolean => solution.some((s) => s.x === q.x && s.y === q.y && juste(s));
    const mal =
      reste.find((q) => q.outil === pose.outil && !place(q)) ??
      reste.find((q) => q.outil === pose.outil);
    reste = reste.filter((q) => q !== mal);
  }
  if (pose.outil !== 'ciseaux') return { pieces: [...reste, pose], pose };
  const avant = ciseaux(reste)[ciseaux(solution).indexOf(pose)];
  const rang = avant ? reste.indexOf(avant as P) : reste.length;
  return { pieces: [...reste.slice(0, rang), pose, ...reste.slice(rang)], pose };
}
