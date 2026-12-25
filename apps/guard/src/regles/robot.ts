import { avancer, commencer, libre, peutPoser, poser, ramasser } from './partie';
import { ENNEMIS, GARDES, PAS, RANGS } from './reglages';
import type { Defenseur, Niveau, Partie } from './types';

/**
 * Un joueur moyen : il ramasse le popcorn avec un peu de retard, plante du maïs d'abord, puis
 * renforce le rang le plus menacé. Il ne pose qu'un cochon à la fois.
 */
export function conseil(p: Partie): { qui: Defenseur; rang: number; col: number } | null {
  const a = (q: Defenseur) => p.niveau.equipe.includes(q);
  const compte = (rang: number, ...q: Defenseur[]) =>
    p.gardes.filter((g) => g.rang === rang && q.includes(g.qui)).length;
  const danger = Array.from({ length: RANGS }, (_, rang) => {
    const la = p.intrus.filter((e) => (e.qui === 'boss' ? rang > 0 && rang < 4 : e.rang === rang));
    const menace = la.reduce(
      (s, e) => s + ((e.pv + e.casque) / 9) * (e.x < 5 ? 2 : 1) * (ENNEMIS[e.qui].vitesse / 0.24),
      0,
    );
    const force =
      compte(rang, 'bebe') * 1.2 +
      compte(rang, 'mimou') * 2 +
      compte(rang, 'popcorn') * 1.6 +
      compte(rang, 'chocolat') * 0.8 +
      compte(rang, 'geant') * 0.5;
    return { rang, menace, manque: menace - force, force, la };
  });
  const place = (qui: Defenseur, rang: number, cols: number[]) => {
    for (const col of cols) if (libre(p, rang, col)) return { qui, rang, col };
    return null;
  };
  const mais = p.gardes.filter((g) => g.qui === 'mais').length;
  const pire = [...danger].sort((x, y) => y.manque - x.manque)[0]!;
  const urgent = pire.manque > 0.5;
  if (!urgent && mais < 5 && peutPayer(p, 'mais')) {
    for (const rang of [2, 1, 3, 0, 4]) {
      const ou = place('mais', rang, [0]);
      if (ou) return ou;
    }
  }
  const rang = urgent ? pire.rang : [...danger].sort((x, y) => x.force - y.force)[0]!.rang;
  const la = danger[rang]!;
  if (!urgent && la.force > 9) return null;
  if (urgent && la.la.some((e) => e.x < 6.5) && a('geant') && compte(rang, 'geant') === 0) {
    const ou = peutPayer(p, 'geant') ? place('geant', rang, [4, 5, 3]) : null;
    if (ou) return ou;
  }
  const envies: Defenseur[] =
    compte(rang, 'bebe') === 0
      ? ['bebe', 'popcorn', 'mimou', 'chocolat']
      : compte(rang, 'mimou') === 0
        ? ['mimou', 'popcorn', 'bebe', 'chocolat']
        : ['popcorn', 'bebe', 'chocolat', 'mimou'];
  for (const qui of envies) {
    if (!a(qui) || !peutPayer(p, qui)) continue;
    const ou = place(qui, rang, qui === 'mimou' ? [3, 2, 1] : [1, 2, 0, 3]);
    if (ou) return ou;
  }
  return null;
}
const peutPayer = (p: Partie, q: Defenseur): boolean =>
  p.niveau.equipe.includes(q) && p.popcorn >= GARDES[q].prix && (p.recharge[q] ?? 0) <= 0;

/** Un geste du robot : ramasser ce qui traîne depuis un moment, puis poser. */
export function geste(p: Partie): void {
  const vieux = p.grains.find((g) => g.reste < 12);
  if (vieux) ramasser(p, vieux.id);
  const c = conseil(p);
  if (c && peutPoser(p, c.qui, c.rang, c.col)) poser(p, c.qui, c.rang, c.col);
}

/** Joue un niveau jusqu'au bout. */
export function jouerSeul(niveau: Niveau, pas = PAS * 4): Partie {
  const p = commencer(niveau);
  for (let i = 0; !p.fin && p.t < 600; i++) {
    avancer(p, pas);
    if (i % 12 === 0) geste(p);
  }
  return p;
}
