import type { Case, Corde, Couleur, Etat, Niveau, Outil, Piece, Plateau, Poulie } from './types';

/** De combien monte une porte, et descend ce qui la tire. */
export const COURSE = 2;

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

/** La corde de `a` à `b` passe sur la case. */
function pres(k: Case, a: Case, b: Case): boolean {
  const [vx, vy] = [b.x - a.x, b.y - a.y];
  const t = Math.max(
    0,
    Math.min(1, ((k.x - a.x) * vx + (k.y - a.y) * vy) / (vx * vx + vy * vy || 1)),
  );
  return Math.hypot(k.x - a.x - t * vx, k.y - a.y - t * vy) < 0.5;
}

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
  const rangDe = ([x, y]: readonly [number, number]): number =>
    mobiles.findIndex((m) => m.x === x && m.y === y);
  const cordes: Corde[] = (niveau.cordes ?? []).map(({ clou: [x, y], vers }) => ({
    clou: { x, y },
    mobile: rangDe(vers),
    longueur: Math.hypot(vers[0] - x, vers[1] - y),
  }));
  const poulies: Poulie[] = (niveau.poulies ?? []).map(({ porte, charge, poids }) => {
    const rang = rangDe(charge);
    return {
      porte: { x: porte[0], y: porte[1] },
      charge: { x: charge[0], y: charge[1] },
      poids,
      caisse: rang < 0 ? null : rang,
    };
  });
  const prises = cases.filter(
    (k) =>
      cordes.some((q) => pres(k, q.clou, mobiles[q.mobile]!)) ||
      poulies.some(
        ({ porte, charge }) =>
          (k.x === porte.x && k.y <= porte.y) ||
          (k.x === charge.x && k.y <= charge.y + COURSE) ||
          (k.y === 0 && (k.x - porte.x) * (k.x - charge.x) < 0),
      ),
  );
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
    cordes,
    poulies,
    prises: prises.map(({ x, y }) => ({ x, y })),
    chute: mobiles.length + poulies.length > 0,
    depart: { glaces: nues('g'), mobiles, coupes: 0, levees: poulies.map(() => false) },
  };
}
const dedans = (p: Plateau, x: number, y: number): boolean =>
  x >= 0 && y >= 0 && x < p.largeur && y < p.hauteur;

/** Rien de ce que le niveau impose n'occupe la case. */
export const libre = (p: Plateau, x: number, y: number): boolean =>
  dedans(p, x, y) &&
  ![
    p.torches,
    p.grains,
    p.trous,
    p.marmites,
    p.murs,
    p.depart.glaces,
    p.depart.mobiles,
    p.prises,
  ].some((liste) => en<Case>(liste, x, y));

/** Arrête la lumière comme les chutes : bord, caisse, torche. */
export const plein = (p: Plateau, x: number, y: number): boolean =>
  !dedans(p, x, y) || en(p.murs, x, y) !== undefined || en(p.torches, x, y) !== undefined;

const POIDS: Partial<Readonly<Record<Outil, number>>> = { poids1: 1, poids2: 2, poids3: 3 };
export const poidsDe = (outil: Outil): number => POIDS[outil] ?? 0;
/** Des ciseaux se posent sur le clou de leur corde, un poids sur une nacelle. */
export const placesDe = (p: Plateau, outil: Outil): Case[] | null => {
  if (outil === 'ciseaux') return p.cordes.map((q) => q.clou);
  if (poidsDe(outil)) return p.poulies.filter((q) => q.caisse === null).map((q) => q.charge);
  return null;
};
export const posable = (p: Plateau, outil: Outil, x: number, y: number): boolean => {
  const places = placesDe(p, outil);
  return places ? en(places, x, y) !== undefined : libre(p, x, y);
};
/** Les cordes qui tiennent encore. */
export function cordesDe(p: Plateau, pieces: readonly Piece[], etat: Etat): Corde[] {
  const coupees = pieces.filter((q) => q.outil === 'ciseaux').slice(0, etat.coupes);
  return p.cordes.filter((q) => !en(coupees, q.clou.x, q.clou.y));
}
/** Les portes et les nacelles, là où elles en sont : rien ne les traverse. */
export const barrages = (p: Plateau, etat: Etat): Case[] =>
  p.poulies.flatMap(({ porte, charge, caisse }, i) => {
    const d = etat.levees[i] ? COURSE : 0;
    const battants = [0, 1].map((k) => ({ x: porte.x, y: porte.y - k - d }));
    return caisse === null ? [...battants, { x: charge.x, y: charge.y + d }] : battants;
  });
/** Ce qui agit là où il est posé : ni les ciseaux, ni les poids. */
export const surPlace = (pieces: readonly Piece[]): Piece[] =>
  pieces.filter((q) => q.outil !== 'ciseaux' && !poidsDe(q.outil));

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
