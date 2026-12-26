import { eclairer } from './lumiere';
import { barrages, cordesDe, COURSE, debout, en, plein, poidsDe, surPlace } from './plateau';
import type { Case, Cause, Corde, Etape, Etat, Piece, Plateau } from './types';

type Occupe = (x: number, y: number) => boolean;
/** Ce qui arrête un mobile, à part les objets posés et la marmite. */
function obstacles(p: Plateau, etat: Etat, rang: number): Occupe {
  const m = etat.mobiles[rang]!;
  const autres = debout(etat).filter((q) => q !== m);
  const listes = [etat.glaces, autres, p.grains, p.trous, barrages(p, etat)];
  return (x, y) => plein(p, x, y) || listes.some((l) => en<Case>(l, x, y) !== undefined);
}

/** Où finit ce qui tombe, case par case. Un miroir penché sert de toboggan. */
function tomber(
  p: Plateau,
  pieces: readonly Piece[],
  etat: Etat,
  rang: number,
): { chemin: Case[]; cuit: boolean } {
  const m = etat.mobiles[rang]!;
  const libreOuPas = obstacles(p, etat, rang);
  const chemin: Case[] = [];
  let { x, y } = m;
  const marmite = (cx: number, cy: number): boolean => en(p.marmites, cx, cy) !== undefined;
  const occupe = (cx: number, cy: number): boolean =>
    libreOuPas(cx, cy) || (marmite(cx, cy) && m.genre === 'caisse');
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

/** Il ne reste qu'une corde : ce qui y pend se balance, puis s'arrête sous le clou. */
function balancer(
  p: Plateau,
  pieces: readonly Piece[],
  etat: Etat,
  { clou, longueur, mobile }: Corde,
): Case | null {
  const m = etat.mobiles[mobile]!;
  const occupe = obstacles(p, etat, mobile);
  const depart = Math.atan2(m.y - clou.y, m.x - clou.x);
  let fin: Case | null = null;
  let ici: Case = m;
  for (let i = 1; i <= 24; i++) {
    const a = depart + ((Math.PI / 2 - depart) * i) / 24;
    const x = Math.round(clou.x + Math.cos(a) * longueur);
    const y = Math.round(clou.y + Math.sin(a) * longueur);
    if (x === ici.x && y === ici.y) continue;
    // Un obstacle sur le chemin : il reste appuyé contre.
    if (occupe(x, y) || en(pieces, x, y) || en(p.marmites, x, y)) break;
    fin = ici = { x, y };
  }
  return fin;
}

/** Une poulie bouge dès que son côté pèse plus que la porte et que rien ne la bloque. */
function lever(p: Plateau, pieces: readonly Piece[], etat: Etat): Etape | null {
  const tenus = cordesDe(p, pieces, etat).map((q) => q.mobile);
  for (const [i, { porte, charge, poids, caisse }] of p.poulies.entries()) {
    if (etat.levees[i]) continue;
    // Ce qui est tombé sur la nacelle pèse aussi, sauf si une corde le tient.
    const dessus = etat.mobiles.findIndex(
      (m, k) =>
        k !== caisse && !tenus.includes(k) && !m.cuit && m.x === charge.x && m.y === charge.y - 1,
    );
    const pese = (rang: number): number => (etat.mobiles[rang]?.genre === 'caisse' ? 3 : 1);
    const pose = en(pieces, charge.x, charge.y);
    const total =
      (caisse === null ? (pose ? poidsDe(pose.outil) : 0) : pese(caisse)) +
      (dessus < 0 ? 0 : pese(dessus));
    if (total <= poids) continue;
    const bloque = [1, 2].some(
      (d) =>
        plein(p, charge.x, charge.y + d) ||
        en(etat.glaces, charge.x, charge.y + d) ||
        en(debout(etat), charge.x, charge.y + d) ||
        en(debout(etat), porte.x, porte.y - 1 - d),
    );
    if (bloque) continue;
    return {
      quoi: 'leve',
      rang: i,
      etat: {
        ...etat,
        levees: etat.levees.map((l, k) => l || k === i),
        mobiles: etat.mobiles.map((m, k) =>
          k === caisse || k === dessus ? { ...m, y: m.y + COURSE } : m,
        ),
      },
    };
  }
  return null;
}

/** Ce qui se passe ensuite ; `null` quand plus rien ne bouge. */
export function suivre(p: Plateau, toutes: readonly Piece[], etat: Etat): Etape | null {
  const pieces = surPlace(toutes);
  const { fondus } = eclairer(p, pieces, etat);
  if (fondus.size > 0) {
    const glaces = etat.glaces.filter((_, i) => fondus.has(i));
    return {
      quoi: 'fond',
      glaces,
      etat: { ...etat, glaces: etat.glaces.filter((_, i) => !fondus.has(i)) },
    };
  }
  const levee = lever(p, toutes, etat);
  if (levee) return levee;
  const cordes = cordesDe(p, toutes, etat);
  // Le plus bas tombe d'abord : il libère la place de ceux du dessus.
  const ordre = etat.mobiles
    .map((_, i) => i)
    .sort((a, b) => etat.mobiles[b]!.y - etat.mobiles[a]!.y);
  for (const rang of ordre) {
    if (etat.mobiles[rang]!.cuit || p.poulies.some((q) => q.caisse === rang)) continue;
    const tenu = cordes.filter((q) => q.mobile === rang);
    if (tenu.length > 1) continue;
    if (tenu[0]) {
      const fin = balancer(p, pieces, etat, tenu[0]);
      if (!fin) continue;
      const mobiles = etat.mobiles.map((m, i) => (i === rang ? { ...m, ...fin } : m));
      return { quoi: 'balance', rang, corde: tenu[0], fin, etat: { ...etat, mobiles } };
    }
    const { chemin, cuit } = tomber(p, pieces, etat, rang);
    const fin = chemin.at(-1);
    if (!fin) continue;
    const mobiles = etat.mobiles.map((m, i) => (i === rang ? { ...m, ...fin, cuit } : m));
    return { quoi: 'tombe', rang, chemin, etat: { ...etat, mobiles } };
  }
  // Quand tout est calme, le coup de ciseaux suivant.
  const ciseaux = toutes.filter((q) => q.outil === 'ciseaux')[etat.coupes];
  const corde = ciseaux && p.cordes.find((q) => q.clou.x === ciseaux.x && q.clou.y === ciseaux.y);
  return corde ? { quoi: 'coupe', corde, etat: { ...etat, coupes: etat.coupes + 1 } } : null;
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
  const gelee = p.depart.glaces.length > 0 && etat.glaces.length === p.depart.glaces.length;
  return gelee ? 'glace' : 'chute';
}
