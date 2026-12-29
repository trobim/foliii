import { atoutsDe, baseDe } from './atouts';
import { Hasard } from './hasard';
import { creerPartie, avancer, guider, tirer } from './partie';
import { ANGLE_MAX, ANGLE_MIN, HEROS, OBSTACLES, PAS, SORTES, TOUR_DU_MONDE } from './reglages';
import type { Fait, Heros, Munitions, Niveau, Partie, Visee } from './types';
import { AMELIORATIONS_VIDES, type Ameliorations } from './progression';

/**
 * Un duel ne garde que sa graine et la liste des tirs : chaque appareil, et le
 * serveur, les rejouent et arrivent au même point. À augmenter dès qu'une règle change le résultat
 * d'un tir (le test de duel.test.ts le rappelle) : les duels en cours s'arrêtent alors, sans perdant.
 */
export const VERSION_DUEL = 6;

/** Un tir, et le toucher qui guide le piment, compté en soixantièmes de seconde après le tir. */
export interface TirDuel extends Visee {
  touche?: { pas: number; x: number; y: number } | undefined;
}

/**
 * Le château des duels, le même pour les deux et tout simple, comme au premier niveau (décisions de
 * Fabio, 29 décembre 2026) : seule l'adresse compte.
 */
export const CHATEAU_DUEL: Ameliorations = { ...AMELIORATIONS_VIDES };
/** Les deux amis de ce duel : tirés au sort, les mêmes dans les deux châteaux. */
export function equipeDuel(graine: number): [Heros, Heros] {
  const h = new Hasard(graine + 5);
  const premier = h.parmi(HEROS);
  return [premier, h.parmi(HEROS.filter((q) => q !== premier))];
}
const MUNITIONS: Munitions = Object.fromEntries(
  SORTES.filter((s) => s !== 'boulet').map((s) => [
    s,
    s === 'guide' ? 1 : 2 + CHATEAU_DUEL.munitions,
  ]),
);

export function niveauDuel(graine: number): Niveau {
  const h = new Hasard(graine);
  const obstacle = h.parmi([...OBSTACLES, 'sommet'] as const);
  // Aussi rare que contre les renards ; un grand pic seul a toujours la sienne.
  const porte = obstacle === 'sommet' ? 10 : h.tirer() < 0.16 ? 5 : undefined;
  return {
    numero: 0,
    graine,
    monde: h.parmi(TOUR_DU_MONDE),
    obstacle,
    porte,
    taille: 0.85 + h.tirer() * 0.25,
    ventMax: 14,
    bases: [baseDe(CHATEAU_DUEL), baseDe(CHATEAU_DUEL)],
    atouts: [atoutsDe(CHATEAU_DUEL), atoutsDe(CHATEAU_DUEL)],
    munitions: [MUNITIONS, MUNITIONS],
    erreur: 1,
    chef: false,
    duel: true,
  };
}

export const creerDuel = (graine: number): Partie =>
  creerPartie(niveauDuel(graine), [equipeDuel(graine), equipeDuel(graine)]);

/**
 * Joue ce tir jusqu'au bout, pour celui dont c'est le tour. false : il n'est pas permis.
 * `faits` reçoit tout ce qui s'est passé.
 */
export function jouerTir(p: Partie, t: TirDuel, faits?: Fait[]): boolean {
  if (!(t.angle >= ANGLE_MIN && t.angle <= ANGLE_MAX && t.force <= 1)) return false;
  if (t.touche && t.sorte !== 'guide') return false;
  if (!tirer(p, p.tour, t)) return false;
  let guide = !t.touche;
  // Un tir et ses éboulements durent quelques secondes ; une minute, c'est un tir impossible.
  for (let pas = 0; p.phase === 'vol' || p.phase === 'chute'; pas++) {
    if (pas * PAS > 60) return false;
    if (t.touche?.pas === pas) guide = guider(p, t.touche.x, t.touche.y);
    avancer(p);
    const vus = p.faits.splice(0);
    faits?.push(...vus);
  }
  return guide;
}

/**
 * Le duel après ces tirs ; null si l'un d'eux n'est pas permis. `faits` reçoit ce que le tour
 * en cours a déjà fait : à plusieurs canons, il compte plusieurs tirs.
 */
export function rejouerDuel(
  graine: number,
  tirs: readonly TirDuel[],
  faits: Fait[] = [],
): Partie | null {
  const p = creerDuel(graine);
  let tour = p.tour;
  for (const t of tirs) {
    if (!jouerTir(p, t, faits)) return null;
    if (p.tour !== tour) faits.length = 0;
    ({ tour } = p);
  }
  return p;
}
