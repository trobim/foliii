import type { CasseTete } from '@foliii/protocol';
import { eclairer } from './lumiere';
import { lire } from './plateau';
import type { Outil, Piece, Plateau, Sens } from './types';

/**
 * Le casse-tête qu'un joueur invente pour un ami : une grille de lettres où tout est en place,
 * solution comprise. L'ami reçoit la même, ses miroirs et ses verres revenus dans le tiroir.
 */

/** Ce que l'ami devra reposer. Les autres lettres sont celles des niveaux (types.ts). */
const OUTILS: Readonly<Record<string, readonly [Outil, Sens]>> = {
  '/': ['miroir', '/'],
  '\\': ['miroir', '\\'],
  p: ['prisme', '/'],
  R: ['rouge', '/'],
  B: ['bleu', '/'],
};
/** Au-delà, le tiroir de l'ami serait trop serré pour les doigts. */
export const OUTILS_MAX = 6;

export const outilDe = (lettre: string): readonly [Outil, Sens] | undefined => OUTILS[lettre];
const lettreDe = ({ outil, sens }: Piece): string =>
  Object.keys(OUTILS).find((l) => {
    const [o, s] = OUTILS[l]!;
    return o === outil && (o !== 'miroir' || s === sens);
  })!;

/** La lettre d'une case changée. */
export const ecrire = (grille: CasseTete, x: number, y: number, lettre: string): CasseTete =>
  grille.map((l, i) => (i === y ? l.slice(0, x) + lettre + l.slice(x + 1) : l));

/** Le plateau que recevra l'ami, et les objets là où l'inventeur les a mis. */
export function demonter(grille: CasseTete): { plateau: Plateau; pieces: Piece[] } {
  const pieces = grille.flatMap((ligne, y) =>
    [...ligne].flatMap((lettre, x): Piece[] => {
      const [outil, sens] = OUTILS[lettre] ?? [];
      return outil && sens ? [{ outil, sens, x, y }] : [];
    }),
  );
  const carte = grille.map((l) => [...l].map((k) => (OUTILS[k] ? '.' : k)).join(''));
  // Rangés par sorte : l'ordre du tiroir ne dit rien de la solution.
  return { plateau: lire({ carte, tiroir: pieces.map((q) => q.outil).sort() }), pieces };
}
/** Le plateau de l'ami avec ses objets posés, tel qu'il le renvoie. */
export const remonter = (invente: CasseTete, pieces: readonly Piece[]): CasseTete =>
  pieces.reduce(
    (g, q) => ecrire(g, q.x, q.y, lettreDe(q)),
    invente.map((l) => [...l].map((k) => (OUTILS[k] ? '.' : k)).join('')),
  );

/** Ce qui manque pour l'envoyer ; null : il est bon. */
export type Defaut = 'torche' | 'grain' | 'eteint' | 'facile' | 'trop';
export function defaut(grille: CasseTete): Defaut | null {
  const { plateau, pieces } = demonter(grille);
  const { torches, grains } = plateau;
  if (!torches.length) return 'torche';
  if (!grains.length) return 'grain';
  if (pieces.length > OUTILS_MAX) return 'trop';
  if (eclairer(plateau, pieces).allumes.size < grains.length) return 'eteint';
  // Tout brille sans rien poser : il n'y a rien à chercher.
  return eclairer(plateau, []).allumes.size === grains.length ? 'facile' : null;
}

/** La réponse de l'ami : le même plateau, sans objet de plus, et tous les grains éclairés. */
export function resout(invente: CasseTete, reponse: CasseTete): boolean {
  const { plateau } = demonter(invente);
  const { pieces } = demonter(reponse);
  const pareil = remonter(reponse, []).join() === remonter(invente, []).join();
  const reste = [...plateau.tiroir];
  const permis = pieces.every((q) => {
    const i = reste.indexOf(q.outil);
    if (i >= 0) reste.splice(i, 1);
    return i >= 0;
  });
  return pareil && permis && eclairer(plateau, pieces).allumes.size === plateau.grains.length;
}
