import type { Apparition, Niveau, Renfort } from './niveau';
import { BAS, CIME, HAUT } from './niveau';
import type { TypeEnnemi } from './reglages';

/** De quoi écrire un niveau en peu de lignes : des listes de positions, rangées toutes seules. */

const ranger = <T extends { x: number }>(liste: T[]): T[] => liste.sort((a, b) => a.x - b.x);

/** Les plateformes de chaque étage. */
export const etages = (e: {
  bas?: number[];
  haut?: number[];
  cime?: number[];
}): Niveau['plateformes'] => {
  const poser = (y: number) => (x: number) => ({ x, y, l: 150 });
  return ranger([
    ...(e.bas ?? []).map(poser(BAS)),
    ...(e.haut ?? []).map(poser(HAUT)),
    ...(e.cime ?? []).map(poser(CIME)),
  ]);
};

/** Les trous (ou les flaques) : position et largeur. */
export const trous = (...t: [x: number, l: number][]): Niveau['boue'] =>
  t.map(([x, l]) => ({ x, l }));

/** Les sacs à franchir, et les caisses à casser. */
export const depots = (d: {
  sacs?: number[];
  carotte?: number[];
  mais?: number[];
}): Niveau['obstacles'] =>
  ranger<Niveau['obstacles'][number]>([
    ...(d.sacs ?? []).map((x) => ({ type: 'sacs' as const, x })),
    ...(d.carotte ?? []).map((x) => ({ type: 'caisse' as const, x, contenu: 'carotte' as const })),
    ...(d.mais ?? []).map((x) => ({ type: 'caisse' as const, x, contenu: 'mais' as const })),
  ]);

/** Les légumes du chemin : une position, ou une position et la hauteur des pieds. */
export const troupe = (
  t: Partial<Record<TypeEnnemi, (number | [x: number, y: number])[]>>,
): Apparition[] =>
  ranger(
    Object.entries(t).flatMap(([type, places]) =>
      places.map((p): Apparition => {
        const base = { type: type as TypeEnnemi };
        return typeof p === 'number' ? { ...base, x: p } : { ...base, x: p[0], y: p[1] };
      }),
    ),
  );

/** Une vague d'arène : qui, d'où, quand, et sa place dans l'écran s'il tombe du ciel. */
export const vague = (
  ...v: [type: TypeEnnemi, cote: Renfort['cote'], apres: number, place?: number][]
): Renfort[] =>
  v.map(([type, cote, apres, place]) => ({
    type,
    cote,
    apres,
    ...(place !== undefined && { place }),
  }));

/** L'arène du boss, tout au bout. */
export const antre = (x: number, boss: TypeEnnemi): Niveau['arenes'][number] => ({
  x,
  vagues: [vague([boss, 'droite', 50])],
});
