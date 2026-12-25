import { Hasard } from './hasard';
import { avancer, commencer, placeChose, piloter, placeClient, sauter, vitesse } from './partie';
import { BUCHE, CLIENT, POPCORN, ROUTE, SAUT, TAILLES, TRAVERSE, TRICYCLE } from './reglages';
import { milieu } from './route';
import type { Niveau, Partie } from './types';

export interface Joueur {
  /** Pas de route qu'il regarde devant lui. */
  readonly vue: number;
  /** Il ne change d'avis que toutes les tant de secondes. */
  readonly reflexe: number;
  /** Part des choses qu'il ne voit pas venir. */
  readonly oubli: number;
  /** Il saute trop tôt ou trop tard, au plus de tant de secondes. */
  readonly retard: number;
}
export const BON: Joueur = { vue: 420, reflexe: 0.05, oubli: 0, retard: 0 };
export const DEBUTANT: Joueur = { vue: 300, reflexe: 0.3, oubli: 0.12, retard: 0.16 };

/** Où aller maintenant : le prochain client, en évitant ce qui gêne sur le chemin. */
export function viser(
  p: Partie,
  vue: number,
  oublie: (n: number) => boolean = () => false,
): number {
  const { niveau } = p;
  const devant = (s: number, max: number): boolean => s > p.s - 20 && s < p.s + max;
  const m = milieu(niveau, p.s + 80);
  let x = m;
  const i = niveau.clients.findIndex(
    (c, k) => p.clients[k] === 'attend' && devant(c.s, vue) && !oublie(k),
  );
  const client = niveau.clients[i];
  if (client && p.popcorn >= POPCORN.cornet)
    x = placeClient(niveau, client) - client.cote * (CLIENT.rayon + TRICYCLE.demiLarge - 22);
  const j = niveau.choses.findIndex(
    (c, k) =>
      c.genre !== 'grain' &&
      c.s > p.s - 10 &&
      !p.touchees[k] &&
      devant(c.s, 300) &&
      !oublie(1000 + k),
  );
  const chose = niveau.choses[j];
  // Rien de pressé : du popcorn à ramasser.
  if (!client || client.s > p.s + 170) {
    const grain = niveau.choses.find(
      (c, k) => c.genre === 'grain' && !p.touchees[k] && c.s > p.s + 10 && c.s < p.s + 230,
    );
    if (grain) x = placeChose(niveau, grain, 0);
  }
  if (chose && chose.demi !== BUCHE.entiere && (!client || chose.s < client.s + 40)) {
    const la = placeChose(
      niveau,
      chose,
      Math.min(
        2 * Math.abs(chose.dx),
        p.pas[j]! + (TRAVERSE.vitesse * Math.max(0, chose.s - p.s)) / Math.max(60, vitesse(p)),
      ),
    );
    if (chose.genre === 'sac') return la;
    const large = (chose.demi ?? TAILLES[chose.genre] * 0.85) + TRICYCLE.demiLarge * 0.7 + 10;
    if (Math.abs(x - la) < large) {
      const bord = ROUTE.demi + 14;
      const [gauche, droite] = [la - large, la + large];
      const libre = (v: number): boolean => Math.abs(v - milieu(niveau, chose.s)) < bord;
      const pres = Math.abs(p.x - gauche) < Math.abs(p.x - droite) ? gauche : droite;
      x = libre(pres) ? pres : pres === gauche ? droite : gauche;
    }
  }
  return x;
}

/** Faut-il sauter maintenant ? `retard` : secondes de trop (ou d'avance, s'il est négatif). */
export function doitSauter(
  p: Partie,
  retard = 0,
  oublie: (n: number) => boolean = () => false,
): boolean {
  if (p.air >= 0 || p.turbo > 0.4 || p.etat !== 'roule') return false;
  const v = vitesse(p);
  // Le milieu du saut tombe sur l'obstacle.
  const elan = v * (SAUT.duree / 2 - retard);
  return p.niveau.choses.some((c, k) => {
    if (c.genre === 'grain' || c.genre === 'sac' || p.touchees[k] || oublie(1000 + k)) return false;
    const devant = c.s - p.s;
    if (devant < 0 || devant > elan) return false;
    const large = (c.demi ?? TAILLES[c.genre]) + TRICYCLE.demiLarge;
    return Math.abs(placeChose(p.niveau, c, p.pas[k]!) - p.x - p.vx * 0.15) < large;
  });
}

/** Joue tout le niveau. */
export function jouer(niveau: Niveau, joueur: Joueur, graineRobot = 1): Partie {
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
      manette = (viser(p, joueur.vue, oublie) - p.x) / 60;
      attente = joueur.reflexe;
    }
    piloter(p, manette);
    if (doitSauter(p, retard, oublie)) {
      sauter(p);
      retard = (hasard.tirer() * 2 - 1) * joueur.retard;
    }
    avancer(p, 1 / 60);
  }
  return p;
}
