import { Hasard } from './hasard';
import { avancer, commencer, ecart, lancer, piloter, placeChose, vise, vitesse } from './partie';
import { LANCER, POPCORN, ROUTE, TAILLES, TRAVERSE, TRICYCLE } from './reglages';
import { milieu } from './route';
import type { Niveau, Partie } from './types';

export interface Joueur {
  /** Pas de route qu'il regarde devant lui. */
  readonly vue: number;
  /** Il ne change d'avis que toutes les tant de secondes. */
  readonly reflexe: number;
  /** Part des choses qu'il ne voit pas venir. */
  readonly oubli: number;
  /** Il lance trop tôt ou trop tard, au plus de tant de secondes. */
  readonly retard: number;
}
export const BON: Joueur = { vue: 420, reflexe: 0.05, oubli: 0, retard: 0 };
export const DEBUTANT: Joueur = { vue: 280, reflexe: 0.3, oubli: 0.2, retard: 0.36 };

/** Où rouler maintenant : vers le popcorn, en évitant ce qui gêne sur le chemin. */
export function viser(
  p: Partie,
  vue: number,
  oublie: (n: number) => boolean = () => false,
): number {
  const { niveau } = p;
  const devant = (s: number, max: number): boolean => s > p.s - 20 && s < p.s + max;
  // Il suit la route tout seul : tout se vise comme si elle était droite.
  const m = milieu(niveau, p.s);
  const ici = (s: number, x: number): number => m + x - milieu(niveau, s);
  let x = m;
  const j = niveau.choses.findIndex(
    (c, k) =>
      c.genre !== 'grain' &&
      c.s > p.s - 10 &&
      !p.touchees[k] &&
      devant(c.s, 300) &&
      !oublie(1000 + k),
  );
  const chose = niveau.choses[j];
  const grain = niveau.choses.find(
    (c, k) => c.genre === 'grain' && !p.touchees[k] && c.s > p.s + 10 && c.s < p.s + vue,
  );
  if (grain && p.popcorn < POPCORN.plein) x = ici(grain.s, placeChose(niveau, grain, 0));
  if (chose && (!grain || chose.s < grain.s + 40)) {
    const pas =
      p.pas[j]! + (TRAVERSE.vitesse * Math.max(0, chose.s - p.s)) / Math.max(60, vitesse(p));
    const la = ici(chose.s, placeChose(niveau, chose, Math.min(2 * Math.abs(chose.dx), pas)));
    if (chose.genre === 'sac') return la;
    const large = (chose.demi ?? TAILLES[chose.genre] * 0.85) + TRICYCLE.demiLarge * 0.7 + 10;
    if (Math.abs(x - la) < large) {
      const bord = ROUTE.demi + 14;
      const [gauche, droite] = [la - large, la + large];
      const libre = (v: number): boolean => Math.abs(v - m) < bord;
      const pres = Math.abs(p.x - gauche) < Math.abs(p.x - droite) ? gauche : droite;
      x = libre(pres) ? pres : pres === gauche ? droite : gauche;
    }
  }
  return x;
}

/** Faut-il lancer maintenant ? `retard` : secondes de trop (ou d'avance, s'il est négatif). */
export function doitLancer(p: Partie, retard = 0): boolean {
  if (p.popcorn < POPCORN.cornet || p.recharge > 0 || p.etat !== 'roule') return false;
  const i = vise(p);
  // Un cornet est déjà en route vers lui.
  if (i < 0 || p.cornets.length) return false;
  const e = ecart(p, p.niveau.clients[i]!) - retard * vitesse(p);
  return e >= -6 && e < LANCER.vue;
}

/** Joue tout le niveau. `chaque` : appelé à chaque image, avec le temps de jeu en secondes. */
export function jouer(
  niveau: Niveau,
  joueur: Joueur,
  graineRobot = 1,
  chaque?: (p: Partie, temps: number) => void,
): Partie {
  const p = commencer(niveau);
  const hasard = new Hasard(graineRobot);
  const oublis = new Map<number, boolean>();
  const oublie = (n: number): boolean => {
    if (!oublis.has(n)) oublis.set(n, hasard.tirer() < joueur.oubli);
    return oublis.get(n)!;
  };
  let attente = 0;
  let manette = 0;
  let retard = 0;
  for (let t = 0; t < 300 && p.etat !== 'arrive' && p.etat !== 'panne'; t += 1 / 60) {
    attente -= 1 / 60;
    if (attente <= 0) {
      manette = (viser(p, joueur.vue, oublie) - p.x) / 90;
      attente = joueur.reflexe;
    }
    piloter(p, manette);
    if (doitLancer(p, retard)) {
      lancer(p);
      retard = (hasard.tirer() * 2 - 1) * joueur.retard;
    }
    avancer(p, 1 / 60);
    chaque?.(p, t + 1 / 60);
  }
  return p;
}
