import type { Case, Couleur, Etat, Niveau, Outil, Piece, Plateau } from './types';

export const LARGEUR = 6;
export const HAUTEUR = 8;

const COULEURS: Readonly<Record<string, Couleur>> = { j: 'jaune', r: 'rouge', b: 'bleu' };
const DIRECTIONS: Readonly<Record<string, readonly [number, number]>> = {
  '>': [1, 0],
  '<': [-1, 0],
  '^': [0, -1],
  v: [0, 1],
};
export const memeCase = (a: Case, b: Case): boolean => a.x === b.x && a.y === b.y;
export const en = <T extends Case>(liste: readonly T[], x: number, y: number): T | undefined =>
  liste.find((c) => c.x === x && c.y === y);

export function lire(niveau: Niveau): Plateau {
  const cases = niveau.carte.flatMap((ligne, y) =>
    [...ligne].map((lettre, x) => ({ lettre, x, y })),
  );
  const de = (lettres: string): (Case & { lettre: string })[] =>
    cases.filter((c) => lettres.includes(c.lettre));
  const nues = (lettres: string): Case[] => de(lettres).map(({ x, y }) => ({ x, y }));
  const mobiles = de('oX').map(({ x, y, lettre }) => ({
    x,
    y,
    genre: lettre === 'o' ? ('grain' as const) : ('caisse' as const),
    cuit: false,
  }));
  return {
    largeur: niveau.carte[0]!.length,
    hauteur: niveau.carte.length,
    torches: de('><^v').map(({ x, y, lettre }) => {
      const [dx, dy] = DIRECTIONS[lettre]!;
      return { x, y, dx, dy };
    }),
    grains: de('jrb').map(({ x, y, lettre }) => ({ x, y, couleur: COULEURS[lettre]! })),
    trous: de('12').map(({ x, y, lettre }) => ({ x, y, paire: lettre })),
    marmites: nues('M'),
    murs: nues('#'),
    tiroir: niveau.tiroir,
    chute: mobiles.length > 0,
    depart: { glaces: nues('g'), mobiles },
  };
}
const dedans = (p: Plateau, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < p.largeur && y < p.hauteur;

/** Rien de ce que le niveau impose n'occupe la case. */
export const libre = (p: Plateau, x: number, y: number): boolean =>
  dedans(p, x, y) &&
  ![p.torches, p.grains, p.trous, p.marmites, p.murs, p.depart.glaces, p.depart.mobiles].some(
    (liste) => en<Case>(liste, x, y),
  );

/** Arrête la lumière comme les chutes : bord, caisse, torche. */
export const plein = (p: Plateau, x: number, y: number): boolean =>
  !dedans(p, x, y) || en(p.murs, x, y) !== undefined || en(p.torches, x, y) !== undefined;

/** Les objets encore dans le tiroir. */
export function reste(p: Plateau, pieces: readonly Piece[]): Outil[] {
  const dehors = pieces.map((q) => q.outil);
  return p.tiroir.filter((o) => {
    const rang = dehors.indexOf(o);
    if (rang < 0) return true;
    dehors.splice(rang, 1);
    return false;
  });
}
export const debout = (etat: Etat): Etat['mobiles'] => etat.mobiles.filter((m) => !m.cuit);
