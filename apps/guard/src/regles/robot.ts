import { taper } from './epreuves';
import {
  avancer,
  commencer,
  libre,
  peutPoser,
  poser,
  poserColis,
  ramasser,
  rangVers,
} from './partie';
import { COLONNES, ENNEMIS, GARDES, GLACE, GRAIN, PAS, PASTEQUE, RANGS } from './reglages';
import { estRenfort } from './renforts';
import { rangFutur, rangsUtiles, surGlace, toucherObjet, utile } from './terrains';
import type { Defenseur, Niveau, Partie, Renfort } from './types';

/** Façon de jouer du robot : vive (il ne traîne jamais) ou comme un enfant qui découvre. */
export interface Joueur {
  /** Secondes entre deux gestes. */
  readonly rythme: number;
  /** Secondes avant de toucher un popcorn tombé. */
  readonly retard: number;
  /** Il oublie un popcorn sur ce nombre-là (0 : aucun). */
  readonly oublie: number;
  /** Il s'arrête de planter à ce nombre de maïs. */
  readonly mais: number;
  /** Secondes entre deux coups au cache-cache, et avant de voir celui qui sort. */
  readonly coup: number;
  readonly oeil: number;
  /** Il se sert aussi des gardes de ce monde. */
  readonly renforts?: true;
}
export const VIF: Joueur = { rythme: 0.8, retard: 2, oublie: 0, mais: 5, coup: 0.4, oeil: 0.3 };
/** Pour les démonstrations. Un niveau doit se gagner sans ses gardes : les deux autres les ignorent. */
export const CURIEUX: Joueur = { ...VIF, renforts: true };
export const DEBUTANT: Joueur = {
  rythme: 2.4,
  retard: 4,
  oublie: 4,
  mais: 3,
  coup: 0.9,
  oeil: 0.75,
};

/** Où chacun sert le mieux, de la meilleure case à la moins bonne. */
const PLACES: Readonly<Record<Renfort, readonly number[]>> = {
  patissier: [1, 0, 2],
  infirmiere: [2, 1, 3],
  tambour: [2, 1, 3],
  ninja: [4, 5, 3],
  jumeaux: [2, 1, 0],
  poupi: [2, 0, 1],
  mineur: [5, 6, 4],
  piquou: [5, 4, 6],
  astronaute: [0, 1, 2],
};
export const colsDe = (qui: Defenseur): readonly number[] =>
  estRenfort(qui)
    ? PLACES[qui]
    : qui === 'geant'
      ? [5, 4, 3]
      : qui === 'mimou'
        ? [3, 2, 1]
        : [1, 0, 2, 3];

/**
 * Il plante du maïs d'abord, puis renforce le rang le plus menacé. Il ne pose qu'un cochon à la
 * fois.
 */
export function conseil(
  p: Partie,
  joueur: Joueur = VIF,
): { qui: Defenseur; rang: number; col: number } | null {
  const a = (q: Defenseur) => p.niveau.equipe.includes(q);
  const compte = (rang: number, ...q: Defenseur[]) =>
    p.gardes.filter((g) => g.rang === rang && q.includes(g.qui)).length;
  const danger = Array.from({ length: RANGS }, (_, rang) => {
    const la = p.intrus.filter((e) =>
      e.qui === 'boss' ? rang > 0 && rang < 4 : rangFutur(p, e) === rang,
    );
    const menace = la.reduce(
      (s, e) =>
        s +
        ((e.pv + e.casque) / 9) *
          (e.x < 5 ? 2 : 1) *
          (ENNEMIS[e.qui].vitesse / 0.24) *
          (surGlace(p.niveau, e) ? GLACE.vitesse : 1),
      0,
    );
    const force =
      compte(rang, 'bebe') * 1.2 +
      compte(rang, 'mimou') * 2 +
      compte(rang, 'popcorn') * 1.6 +
      compte(rang, 'chocolat', 'poupi', 'piquou', 'astronaute') * 0.8 +
      compte(rang, 'patissier', 'jumeaux', 'ninja', 'mineur') * 1.2 +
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
  if (!urgent && mais < joueur.mais && peutPayer(p, 'mais')) {
    for (const rang of [2, 1, 3, 0, 4]) {
      const ou = place('mais', rang, [0]);
      if (ou) return ou;
    }
  }
  const rang = urgent
    ? pire.rang
    : danger
        .filter((d) => rangsUtiles(p.niveau).includes(d.rang))
        .sort((x, y) => x.force - y.force)[0]!.rang;
  const la = danger[rang]!;
  if (!urgent && la.force > 9) return null;
  if (urgent && la.la.some((e) => e.x < 6.5) && a('geant') && compte(rang, 'geant') === 0) {
    const ou = peutPayer(p, 'geant') ? place('geant', rang, [4, 5, 3]) : null;
    if (ou) return ou;
  }
  if (joueur.renforts && compte(rang, 'bebe') > 0)
    for (const qui of p.niveau.equipe) {
      if (!estRenfort(qui) || !peutPayer(p, qui) || compte(rang, qui) > 0) continue;
      const ou = place(qui, rang, [...PLACES[qui]]);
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

/** À la pastèque : du maïs en haut et en bas, puis chaque côté de chaque rang à son tour. */
function conseilPasteque(p: Partie, joueur: Joueur): ReturnType<typeof conseil> {
  const mais = p.gardes.filter((g) => g.qui === 'mais');
  const cotes = PASTEQUE.rangs.flatMap((rang) =>
    ([-1, 1] as const).map((cote) => {
      const la = p.gardes.filter(
        (g) => g.rang === rang && Math.sign(g.col - PASTEQUE.col) === cote,
      );
      const menace = p.intrus
        .filter((e) => e.rang === rang && e.sens === -cote)
        .reduce((s, e) => s + (e.pv + e.casque) / 9, 0);
      return { rang, cote, la, manque: menace - la.length * 1.4 };
    }),
  );
  const pire = [...cotes].sort((x, y) => y.manque - x.manque)[0]!;
  if (pire.manque <= 0.3 && mais.length < joueur.mais && peutPayer(p, 'mais'))
    for (const col of [2, 6, 4, 3, 5])
      for (const rang of [0, 4]) if (libre(p, rang, col)) return { qui: 'mais', rang, col };
  const ordre: Defenseur[] = pire.la.some((g) => g.qui === 'bebe')
    ? ['mimou', 'popcorn', 'geant', 'chocolat', 'bebe']
    : ['bebe', 'mimou', 'popcorn', 'chocolat'];
  for (const qui of ordre) {
    if (!peutPayer(p, qui) || (qui === 'geant' && pire.la.some((g) => g.qui === qui))) continue;
    for (const loin of qui === 'geant' ? [3, 4] : [1, 2, 3]) {
      const col = PASTEQUE.col + pire.cote * loin;
      if (libre(p, pire.rang, col)) return { qui, rang: pire.rang, col };
    }
  }
  return null;
}
/** Au train et au bowling, il sert d'abord le rang le plus pressé. */
function servir(p: Partie): void {
  const w = p.wagons[0];
  if (!w) return;
  const roule = w.qui === 'botte' || w.qui === 'touffe' || w.qui === 'petard';
  const presse = Array.from({ length: RANGS }, (_, rang) => {
    // Une boule roule droit ; un garde attend au bout du chemin.
    const la = p.intrus.filter(
      (e) => (roule ? rangVers(p, e.rang, e.x, 0) : rangFutur(p, e)) === rang,
    );
    const force = p.gardes.filter((g) => g.rang === rang && g.qui !== 'geant').length;
    const pv = la.reduce((s, e) => s + e.pv + e.casque, 0);
    return { rang, x: Math.min(COLONNES, ...la.map((e) => e.x)), poids: pv / 9 - force * 1.5 };
  });
  if (roule) {
    const but = presse.filter((r) => r.x < COLONNES).sort((a, b) => a.x - b.x)[0];
    if (but) poserColis(p, w.id, but.rang, 0);
    return;
  }
  const cols = colsDe(w.qui as Defenseur);
  for (const { rang } of presse.sort((a, b) => b.poids - a.poids))
    for (const col of cols)
      if (libre(p, rang, col, w.qui as Defenseur)) return void poserColis(p, w.id, rang, col);
}
/** Au cache-cache, il tape le plus ancien qu'il a eu le temps de voir. */
function chercher(p: Partie, joueur: Joueur): void {
  const vu = p.intrus.find((e) => e.qui !== 'taupe' && e.sorti >= joueur.oeil);
  if (vu) taper(p, vu.id);
}
/** Secondes entre deux gestes, selon le niveau. */
export const rythmeDe = (p: Partie, joueur: Joueur): number =>
  p.niveau.genre === 'cache' ? joueur.coup : joueur.rythme;

/** Un geste du robot : ramasser ce qui traîne depuis un moment, puis poser. */
export function geste(p: Partie, joueur: Joueur = VIF): void {
  const { genre } = p.niveau;
  if (genre === 'cache') return chercher(p, joueur);
  const objet = p.objets.findIndex((o) => utile(p, o));
  if (objet >= 0 && toucherObjet(p, objet)) return;
  if (genre === 'train' || genre === 'quilles') return servir(p);
  const vieux = p.grains.find(
    (g) =>
      g.reste < GRAIN.dure - joueur.retard && (joueur.oublie === 0 || g.id % joueur.oublie !== 0),
  );
  if (vieux) ramasser(p, vieux.id);
  const c = genre === 'pasteque' ? conseilPasteque(p, joueur) : conseil(p, joueur);
  if (c && peutPoser(p, c.qui, c.rang, c.col)) poser(p, c.qui, c.rang, c.col);
}

/** Joue un niveau jusqu'au bout. */
export function jouerSeul(niveau: Niveau, joueur: Joueur = VIF, pas = PAS * 4): Partie {
  const p = commencer(niveau);
  const attente = Math.round(rythmeDe(p, joueur) / pas);
  for (let i = 0; !p.fin && p.t < 600; i++) {
    avancer(p, pas);
    if (i % attente === 0) geste(p, joueur);
  }
  return p;
}
