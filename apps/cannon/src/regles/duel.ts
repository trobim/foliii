import { atoutsDe, baseDe } from './atouts';
import { Hasard } from './hasard';
import { creerPartie, avancer, guider, tirer } from './partie';
import { ANGLE_MAX, ANGLE_MIN, OBSTACLES, PAS, SORTES, TOUR_DU_MONDE } from './reglages';
import type { Fait, Heros, Munitions, Niveau, Partie, Visee } from './types';
import type { Ameliorations } from './progression';

/**
 * Un duel ne garde que sa graine, les deux équipes, leurs achats et la liste des tirs : chaque appareil, et le
 * serveur, les rejouent et arrivent au même point. À augmenter dès qu'une règle change le résultat
 * d'un tir (le test de duel.test.ts le rappelle) : les duels en cours s'arrêtent alors, sans perdant.
 */
export const VERSION_DUEL = 5;

/** Un tir, et le toucher qui guide le piment, compté en soixantièmes de seconde après le tir. */
export interface TirDuel extends Visee {
  touche?: { pas: number; x: number; y: number } | undefined;
}

/** De quoi commencer un duel : le terrain, et ce que chacun amène. */
export interface DepartDuel {
  graine: number;
  equipes: readonly [readonly Heros[], readonly Heros[]];
  /** Tout ce que chacun a acheté, tel que c'était quand le duel a commencé. */
  ameliorations: readonly [Ameliorations, Ameliorations];
}

const munitionsDe = (a: Ameliorations): Munitions =>
  Object.fromEntries(
    SORTES.filter((s) => s !== 'boulet').map((s) => [s, s === 'guide' ? 1 : 2 + a.munitions]),
  );

export function niveauDuel({
  graine,
  ameliorations: [a, b],
}: Pick<DepartDuel, 'graine' | 'ameliorations'>): Niveau {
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
    bases: [baseDe(a), baseDe(b)],
    atouts: [atoutsDe(a), atoutsDe(b)],
    munitions: [munitionsDe(a), munitionsDe(b)],
    erreur: 1,
    chef: false,
    duel: true,
  };
}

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
  d: DepartDuel,
  tirs: readonly TirDuel[],
  faits: Fait[] = [],
): Partie | null {
  const p = creerPartie(niveauDuel(d), [[...d.equipes[0]], [...d.equipes[1]]]);
  let tour = p.tour;
  for (const t of tirs) {
    if (!jouerTir(p, t, faits)) return null;
    if (p.tour !== tour) faits.length = 0;
    ({ tour } = p);
  }
  return p;
}
