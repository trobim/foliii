import { atoutsDe, baseDe } from './atouts';
import { Hasard } from './hasard';
import { creerPartie, avancer, guider, tirer } from './partie';
import { ANGLE_MAX, ANGLE_MIN, OBSTACLES, PAS, SORTES, TOUR_DU_MONDE } from './reglages';
import type { Fait, Heros, Munitions, Niveau, Partie, Visee } from './types';
import { depenseDe, type Ameliorations } from './progression';

/**
 * Un duel ne garde que sa graine, le château des deux joueurs et la liste des tirs : chaque appareil, et le
 * serveur, les rejouent et arrivent au même point. À augmenter dès qu'une règle change le résultat
 * d'un tir (le test de duel.test.ts le rappelle) : les duels en cours s'arrêtent alors, sans perdant.
 */
export const VERSION_DUEL = 7;

/** Un tir, et le toucher qui guide le piment, compté en soixantièmes de seconde après le tir. */
export interface TirDuel extends Visee {
  touche?: { pas: number; x: number; y: number } | undefined;
}

/**
 * De quoi commencer un duel. Les deux joueurs ont exactement le même château : celui du plus fort des
 * deux, avec tout ce qu'il a acheté et ses deux amis (décision de Fabio, 30 décembre 2026).
 */
export interface DepartDuel {
  graine: number;
  /** Tout ce que le plus fort avait acheté quand le duel a commencé. */
  chateau: Ameliorations;
  equipe: readonly Heros[];
}
/** Lequel de ces deux joueurs a le plus grand château : celui dont les achats valent le plus. */
export const plusFort = <T extends { chateau: Ameliorations }>(a: T, b: T): T => {
  const vaut = ({ chateau }: T): number => depenseDe({ ameliorations: chateau, styles: [] });
  return vaut(b) > vaut(a) ? b : a;
};
const munitionsDe = (a: Ameliorations): Munitions =>
  Object.fromEntries(
    SORTES.filter((s) => s !== 'boulet').map((s) => [s, s === 'guide' ? 1 : 2 + a.munitions]),
  );

export function niveauDuel({ graine, chateau }: DepartDuel): Niveau {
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
    bases: [baseDe(chateau), baseDe(chateau)],
    atouts: [atoutsDe(chateau), atoutsDe(chateau)],
    munitions: [munitionsDe(chateau), munitionsDe(chateau)],
    erreur: 1,
    chef: false,
    duel: true,
  };
}

export const creerDuel = (d: DepartDuel): Partie =>
  creerPartie(niveauDuel(d), [[...d.equipe], [...d.equipe]]);

/** Ce tir respecte-t-il les bornes, sans rien savoir du duel ? */
export const tirPossible = (t: TirDuel): boolean =>
  t.angle >= ANGLE_MIN &&
  t.angle <= ANGLE_MAX &&
  t.force <= 1 &&
  (!t.touche || t.sorte === 'guide');

/**
 * Joue ce tir jusqu'au bout, pour celui dont c'est le tour. false : il n'est pas permis.
 * `faits` reçoit tout ce qui s'est passé.
 */
export function jouerTir(p: Partie, t: TirDuel, faits?: Fait[]): boolean {
  if (!tirPossible(t)) return false;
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
  const p = creerDuel(d);
  let tour = p.tour;
  for (const t of tirs) {
    if (!jouerTir(p, t, faits)) return null;
    if (p.tour !== tour) faits.length = 0;
    ({ tour } = p);
  }
  return p;
}
