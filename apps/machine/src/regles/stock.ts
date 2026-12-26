import { STOCK } from './infinis';
import { NIVEAUX } from './niveaux';
import type { Niveau, Outil } from './types';

/**
 * Après les niveaux choisis à la main, un grand stock trouvé et vérifié par
 * `tools/machine/generer.ts`. Quand il est fini, il revient en miroir, puis à l'endroit : le
 * chemin ne s'arrête jamais.
 */
const LETTRES: Readonly<Record<string, Outil>> = {
  m: 'miroir',
  p: 'prisme',
  r: 'rouge',
  b: 'bleu',
  l: 'loupe',
  c: 'ciseaux',
  1: 'poids1',
  2: 'poids2',
  3: 'poids3',
};
const lettreDe = (outil: Outil): string => Object.keys(LETTRES).find((l) => LETTRES[l] === outil)!;

/** Une ligne par niveau : la carte, le tiroir, puis les cordes et les poulies en chiffres. */
export function encoder({ carte, tiroir, cordes = [], poulies = [] }: Niveau): string {
  return [
    carte.join('/'),
    tiroir.map(lettreDe).join(''),
    cordes.map(({ clou, vers }) => [...clou, ...vers].join('')).join(' '),
    poulies.map(({ porte, charge, poids }) => [...porte, ...charge, poids].join('')).join(' '),
  ].join('|');
}
export function decoder(ligne: string): Niveau {
  const [carte, tiroir, cordes, poulies] = ligne.split('|') as [string, string, string, string];
  const chiffres = (texte: string): number[][] =>
    texte.split(' ').flatMap((mot) => (mot ? [[...mot].map(Number)] : []));
  return {
    carte: carte.split('/'),
    tiroir: [...tiroir].map((l) => LETTRES[l]!),
    cordes: chiffres(cordes).map(([a, b, c, d]) => ({ clou: [a!, b!], vers: [c!, d!] })),
    poulies: chiffres(poulies).map(([a, b, c, d, e]) => ({
      porte: [a!, b!],
      charge: [c!, d!],
      poids: e!,
    })),
  };
}

const INVERSE: Readonly<Record<string, string>> = { '<': '>', '>': '<', r: 'b', b: 'r' };
/** Le même niveau vu dans un miroir ; le prisme y échange le rouge et le bleu. */
export function retourner({ carte, tiroir, cordes = [], poulies = [] }: Niveau): Niveau {
  const bout = carte[0]!.length - 1;
  const autre = ([x, y]: readonly [number, number]): [number, number] => [bout - x, y];
  return {
    carte: carte.map((l) =>
      [...l]
        .reverse()
        .map((k) => INVERSE[k] ?? k)
        .join(''),
    ),
    tiroir: tiroir.map((o) => (o === 'rouge' ? 'bleu' : o === 'bleu' ? 'rouge' : o)),
    cordes: cordes.map(({ clou, vers }) => ({ clou: autre(clou), vers: autre(vers) })),
    poulies: poulies.map((q) => ({ ...q, porte: autre(q.porte), charge: autre(q.charge) })),
  };
}

/** Le niveau `n`, à partir de 1, sans fin. */
export function niveauDe(n: number): Niveau {
  const main = NIVEAUX[n - 1];
  if (main) return main;
  const rang = n - 1 - NIVEAUX.length;
  const niveau = decoder(STOCK[rang % STOCK.length]!);
  return Math.floor(rang / STOCK.length) % 2 ? retourner(niveau) : niveau;
}
