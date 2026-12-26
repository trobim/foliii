import { describe, expect, it } from 'vitest';
import { eclairer, gagne, lire, niveauDe, posable, suivre, type Piece, type Plateau } from '.';
import { aider, solutionDe } from './indice';

/** Lâche tout et regarde si le montage gagne. */
function reussit(p: Plateau, pieces: readonly Piece[]): boolean {
  let etat = p.depart;
  for (let i = 0; i < 200; i++) {
    const suite = suivre(p, pieces, etat);
    if (!suite) break;
    etat = suite.etat;
  }
  return p.chute
    ? gagne(p, pieces, etat)
    : eclairer(p, pieces).allumes.size === p.grains.length && gagne(p, pieces, etat);
}
/** Demande des indices jusqu'au bout ; rend combien il en a fallu. */
function jusquAuBout(p: Plateau, depart: Piece[]): number {
  let pieces: readonly Piece[] = depart;
  for (let n = 0; n < 20; n++) {
    const mieux = aider(p, pieces);
    if (!mieux) {
      expect(reussit(p, pieces)).toBe(true);
      return n;
    }
    pieces = mieux.pieces;
    // Jamais plus d'objets que dans le tiroir.
    for (const q of pieces)
      expect(pieces.filter((o) => o.outil === q.outil).length).toBeLessThanOrEqual(
        p.tiroir.filter((o) => o === q.outil).length,
      );
  }
  throw new Error('les indices tournent en rond');
}

const NIVEAUX = [...Array.from({ length: 20 }, (_, i) => i + 1), 24, 37, 58, 90, 143, 260, 777];

describe('les indices', () => {
  it.each(NIVEAUX)('niveau %i : un indice par objet, et le niveau est gagné', (n) => {
    const p = lire(niveauDe(n));
    expect(jusquAuBout(p, [])).toBe(solutionDe(p).length);
  });

  it.each(NIVEAUX)('niveau %i : corrige aussi un plateau tout faux', (n) => {
    const p = lire(niveauDe(n));
    const faux: Piece[] = [];
    // Tout le tiroir, aux dernières places possibles, dans l'ordre inverse.
    for (const outil of [...p.tiroir].reverse())
      for (let i = p.largeur * p.hauteur - 1; i >= 0; i--) {
        const [x, y] = [i % p.largeur, Math.floor(i / p.largeur)];
        if (!posable(p, outil, x, y) || faux.some((q) => q.x === x && q.y === y)) continue;
        faux.push({ outil, sens: '\\', x, y });
        break;
      }
    jusquAuBout(p, faux);
  });
});
