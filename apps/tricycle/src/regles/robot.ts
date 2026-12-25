import { Hasard } from './hasard';
import { avancer, commencer, placeChose, placeClient, vitesse } from './partie';
import { CLIENT, ROUTE, TAILLES, TRAVERSE, TRICYCLE } from './reglages';
import { milieu } from './route';
import type { Niveau, Partie } from './types';

export interface Joueur {
  /** Pas de route qu'il regarde devant lui. */
  readonly vue: number;
  /** Il ne change d'avis que toutes les tant de secondes. */
  readonly reflexe: number;
  /** Part des choses qu'il ne voit pas venir. */
  readonly oubli: number;
}
export const BON: Joueur = { vue: 400, reflexe: 0.05, oubli: 0 };
export const DEBUTANT: Joueur = { vue: 250, reflexe: 0.4, oubli: 0.2 };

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
  if (client && p.popcorn > 0)
    x = placeClient(niveau, client) - client.cote * (CLIENT.rayon + TRICYCLE.demiLarge - 22);
  const j = niveau.choses.findIndex(
    (c, k) => !p.touchees[k] && devant(c.s, 300) && !oublie(1000 + k),
  );
  const chose = niveau.choses[j];
  if (chose && (!client || chose.s < client.s + 40)) {
    const la = placeChose(
      niveau,
      chose,
      Math.min(
        2 * Math.abs(chose.dx),
        p.pas[j]! + (TRAVERSE.vitesse * Math.max(0, chose.s - p.s)) / Math.max(60, vitesse(p)),
      ),
    );
    if (chose.genre === 'sac') return la;
    const large = TAILLES[chose.genre] * 0.85 + TRICYCLE.demiLarge * 0.7 + 10;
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
  for (let t = 0; t < 300 && p.etat !== 'arrive'; t += 1 / 60) {
    attente -= 1 / 60;
    if (attente <= 0) {
      p.cible = viser(p, joueur.vue, oublie);
      attente = joueur.reflexe;
    }
    avancer(p, 1 / 60);
  }
  return p;
}
