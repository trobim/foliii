import { eclairer } from './lumiere';
import { debout, en, plein } from './plateau';
import type { Case, Cause, Etape, Etat, Piece, Plateau } from './types';

/** Où finit ce qui tombe, case par case. Un miroir penché sert de toboggan. */
function tomber(
  p: Plateau,
  pieces: readonly Piece[],
  etat: Etat,
  rang: number,
): { chemin: Case[]; cuit: boolean } {
  const m = etat.mobiles[rang]!;
  const autres = debout(etat).filter((q) => q !== m);
  const chemin: Case[] = [];
  let { x, y } = m;
  const marmite = (cx: number, cy: number): boolean => en(p.marmites, cx, cy) !== undefined;
  const occupe = (cx: number, cy: number): boolean =>
    plein(p, cx, cy) ||
    [etat.glaces, autres, p.grains, p.trous].some((l) => en<Case>(l, cx, cy) !== undefined) ||
    (marmite(cx, cy) && m.genre === 'caisse');
  for (;;) {
    const dessous = en(pieces, x, y + 1);
    if (dessous?.outil === 'miroir') {
      const cote = x + (dessous.sens === '\\' ? 1 : -1);
      if (occupe(cote, y + 1) || en(pieces, cote, y + 1)) break;
      chemin.push({ x, y: y + 1 }, { x: cote, y: y + 1 });
      x = cote;
      y += 1;
    } else {
      if (dessous || occupe(x, y + 1)) break;
      y += 1;
      chemin.push({ x, y });
    }
    if (marmite(x, y)) return { chemin, cuit: true };
  }
  return { chemin, cuit: false };
}

/** Ce qui se passe ensuite ; `null` quand plus rien ne bouge. */
export function suivre(p: Plateau, pieces: readonly Piece[], etat: Etat): Etape | null {
  const { fondus } = eclairer(p, pieces, etat);
  if (fondus.size > 0) {
    const glaces = etat.glaces.filter((_, i) => fondus.has(i));
    return {
      quoi: 'fond',
      glaces,
      etat: { ...etat, glaces: etat.glaces.filter((_, i) => !fondus.has(i)) },
    };
  }
  // Le plus bas tombe d'abord : il libère la place de ceux du dessus.
  const ordre = etat.mobiles
    .map((_, i) => i)
    .sort((a, b) => etat.mobiles[b]!.y - etat.mobiles[a]!.y);
  for (const rang of ordre) {
    if (etat.mobiles[rang]!.cuit) continue;
    const { chemin, cuit } = tomber(p, pieces, etat, rang);
    const fin = chemin.at(-1);
    if (!fin) continue;
    const mobiles = etat.mobiles.map((m, i) => (i === rang ? { ...m, ...fin, cuit } : m));
    return { quoi: 'tombe', rang, chemin, etat: { ...etat, mobiles } };
  }
  return null;
}

/** Tous les grains ont-ils sauté ? */
export function gagne(p: Plateau, pieces: readonly Piece[], etat: Etat): boolean {
  return (
    eclairer(p, pieces, etat).allumes.size === p.grains.length &&
    etat.mobiles.every((m) => m.cuit || m.genre === 'caisse')
  );
}
/** L'état une fois que plus rien ne bouge. */
export function jouer(p: Plateau, pieces: readonly Piece[]): Etat {
  let etat = p.depart;
  for (let e = suivre(p, pieces, etat); e; e = suivre(p, pieces, etat)) etat = e.etat;
  return etat;
}
/** Dit ce qui a manqué, sans dire comment faire. */
export function cause(p: Plateau, pieces: readonly Piece[], etat: Etat): Cause {
  const { rayons, allumes } = eclairer(p, pieces, etat);
  const mal = p.grains.some(
    (g, i) => !allumes.has(i) && rayons.some((r) => r.a.x === g.x && r.a.y === g.y),
  );
  if (mal) return 'couleur';
  if (allumes.size < p.grains.length) return 'lumiere';
  return etat.glaces.length === p.depart.glaces.length ? 'glace' : 'chute';
}
