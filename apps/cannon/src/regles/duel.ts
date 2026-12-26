import { Hasard } from './hasard';
import { creerPartie, avancer, guider, tirer } from './partie';
import { ANGLE_MAX, ANGLE_MIN, OBSTACLES, PAS, SORTES, TOUR_DU_MONDE } from './reglages';
import type { Camp, Heros, Munitions, Niveau, Partie, PlanBase, Visee } from './types';

/**
 * Un duel ne garde que sa graine, les deux équipes et la liste des tirs : chaque appareil, et le
 * serveur, les rejouent et arrivent au même point. À augmenter dès qu'une règle change le résultat
 * d'un tir (le test de duel.test.ts le rappelle) : les duels en cours s'arrêtent alors, sans perdant.
 */
export const VERSION_DUEL = 1;
/** Personne ne gagne : le duel s'arrête. */
export const TIRS_DUEL_MAX = 100;

/** Un tir, et le toucher qui guide le piment, compté en soixantièmes de seconde après le tir. */
export interface TirDuel extends Visee {
  touche?: { pas: number; x: number; y: number } | undefined;
}

const BASE: PlanBase = { colonnes: 6, hauteur: 4, murs: 0.8 };
const MUNITIONS: Munitions = Object.fromEntries(
  SORTES.filter((s) => s !== 'boulet').map((s) => [s, s === 'guide' ? 1 : 2]),
);

export function niveauDuel(graine: number): Niveau {
  const h = new Hasard(graine);
  return {
    numero: 0,
    graine,
    monde: h.parmi(TOUR_DU_MONDE),
    obstacle: h.parmi(OBSTACLES),
    taille: 0.85 + h.tirer() * 0.25,
    ventMax: 14,
    bases: [BASE, BASE],
    munitions: [MUNITIONS, MUNITIONS],
    erreur: 1,
    chef: false,
    duel: true,
  };
}

/** Joue ce tir jusqu'au bout, pour celui dont c'est le tour. false : il n'est pas permis. */
export function jouerTir(p: Partie, t: TirDuel): boolean {
  if (!(t.angle >= ANGLE_MIN && t.angle <= ANGLE_MAX && t.force <= 1)) return false;
  if (t.touche && t.sorte !== 'guide') return false;
  if (!tirer(p, p.tour, t)) return false;
  let guide = !t.touche;
  // Un tir et ses éboulements durent quelques secondes ; une minute, c'est un tir impossible.
  for (let pas = 0; p.phase === 'vol' || p.phase === 'chute'; pas++) {
    if (pas * PAS > 60) return false;
    if (t.touche?.pas === pas) guide = guider(p, t.touche.x, t.touche.y);
    avancer(p);
    p.faits.length = 0;
  }
  return guide;
}

/** Le duel après ces tirs ; null si l'un d'eux n'est pas permis. */
export function rejouerDuel(
  graine: number,
  equipes: readonly [readonly Heros[], readonly Heros[]],
  tirs: readonly TirDuel[],
): Partie | null {
  const p = creerPartie(niveauDuel(graine), [[...equipes[0]], [...equipes[1]]]);
  return tirs.every((t) => jouerTir(p, t)) ? p : null;
}

export const blocsDe = (p: Partie, camp: Camp): number =>
  p.blocs.filter((b) => b.camp === camp).length;
