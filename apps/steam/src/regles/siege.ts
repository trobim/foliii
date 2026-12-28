import { creerSiege } from './niveaux';
import { GEANT, PETITS_CHOUX, SIEGE, USINE, ZOMBIES } from './reglages';
import { terrainDe } from './terrains';
import type { Partie, Vague } from './types';

/** Le temps tenu, en secondes entières : le score d'un défi. */
export const tenu = (p: Partie): number => Math.floor(p.temps);

/** À chaque seconde, le popcorn qui reste dans l'usine ; puis 0 quand elle tombe. */
export function tracer(trace: number[], p: Partie): void {
  while (trace.length < tenu(p)) trace.push(p.popcorn);
}
export const conclure = (trace: readonly number[], p: Partie): number[] => [
  ...trace.slice(0, tenu(p)),
  p.popcorn,
];

/** Le pas le plus rapide et la plus grosse bouchée : un gros chou finit en petits choux, qui courent. */
function bouche(v: Vague): { vitesse: number; mange: number } {
  if (v.geant) return GEANT;
  if (v.genre !== 'chou') return ZOMBIES[v.genre];
  const { vitesse, mange } = ZOMBIES.bruxelles;
  return { vitesse, mange: mange * PETITS_CHOUX };
}

/**
 * Le temps tenu selon ce relevé, ou null s'il n'est pas possible : le popcorn ne part que mangé par
 * des zombies qui ont eu le temps d'arriver, et l'usine tombe d'un coup, à la fin. La partie n'est
 * pas rejouée : d'un navigateur à l'autre, les calculs diffèrent un peu, et tout change ensuite.
 */
export function lireSiege(niveau: number, trace: readonly number[]): number | null {
  const duree = trace.length - 1;
  const fin = trace.at(-1);
  if (duree < 0 || duree > SIEGE.duree + SIEGE.reste) return null;
  // L'usine tombe, ou le siège est fini et tout le monde est battu.
  if (fin === undefined || (fin > 0 && duree < SIEGE.duree)) return null;
  const { numero, vagues } = creerSiege(niveau);
  const chemin = Math.min(...terrainDe(numero).routes.map((r) => r.longueur));
  const bouches: { quand: number; mange: number }[] = [];
  let quand = 0;
  for (const v of vagues) {
    quand += v.pause ?? 0;
    const { vitesse, mange } = bouche(v);
    for (let i = 0; i < v.rangs; i++) {
      quand += v.ecart;
      bouches.push({ quand: quand + chemin / vitesse, mange: v.large * mange });
    }
  }
  for (const [i, reste] of trace.entries()) {
    // Tombée pile à la seconde, elle est notée deux fois.
    if (reste > USINE.popcorn || (reste === 0 && i < duree - 1)) return null;
    // Ce relevé est pris à la seconde i + 1, avec une seconde de marge.
    const arrives = bouches.reduce((a, b) => a + (b.quand <= i + 2 ? b.mange : 0), 0);
    if (USINE.popcorn - reste > arrives) return null;
  }
  return duree;
}
