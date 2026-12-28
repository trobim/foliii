import { arriver } from './base';
import { TOUS } from './niveau';
import { avancer, commencer, poser, ramasser, rappeler } from './partie';
import { ATTAQUE, COLONNES, PAS, RANGS } from './reglages';
import type { Ambiance, Attaquant, Geste, Niveau, Partie, Pose } from './types';

/**
 * Le défi entre amis (docs/decisions/0020-defis-entre-amis.md) : on pose ses attaquants sur le jardin
 * avec vingt points, l'ami défend, puis on échange. Le serveur rejoue la défense avec ces règles.
 */

export const ATTAQUANTS = Object.keys(ATTAQUE.prix) as readonly Attaquant[];
const CASES = RANGS * COLONNES;
const LUMIERES: readonly Ambiance[] = ['jour', 'soir', 'nuit'];

/** Ce qu'il reste à dépenser. */
export const pointsRestants = (pose: readonly Pose[]): number =>
  ATTAQUE.points - pose.reduce((s, [qui]) => s + ATTAQUE.prix[qui], 0);

export const peutAttaquer = (pose: readonly Pose[], qui: Attaquant, place: number): boolean =>
  Number.isInteger(place) &&
  place >= 0 &&
  place < CASES &&
  pointsRestants(pose) >= ATTAQUE.prix[qui] &&
  !pose.some(([, c]) => c === place);

/** Cette attaque respecte les règles : au moins quelqu'un, une case chacun, pas plus de points. */
export const attaqueValable = (pose: readonly Pose[]): boolean =>
  pose.length > 0 && pose.every(([qui, place], i) => peutAttaquer(pose.slice(0, i), qui, place));

/** Le jardin où ils attaquent : la colonne de gauche arrive en premier, puis chacune à son tour. */
export function niveauDefi(numero: number, pose: readonly Pose[]): Niveau {
  return {
    numero,
    defi: true,
    genre: 'garde',
    monde: 'jardin',
    terrain: null,
    surprise: 'aucune',
    ambiance: LUMIERES[(numero - 1) % LUMIERES.length]!,
    rochers: [],
    imprevus: [],
    vagues: [],
    equipe: TOUS,
    arrivees: pose
      .map(([qui, place]) => ({ qui, rang: Math.floor(place / COLONNES), col: place % COLONNES }))
      .sort((a, b) => a.col - b.col || a.rang - b.rang)
      .map(({ qui, rang, col }) => ({ t: ATTAQUE.debut + col * ATTAQUE.colonne, qui, rang })),
  };
}

/** Une partie où rien ne bouge : les attaquants, là où on les a posés. */
export function montrerAttaque(numero: number, pose: readonly Pose[]): Partie {
  const p = commencer(niveauDefi(numero, pose));
  for (const [qui, place] of pose)
    arriver(p, { qui, rang: Math.floor(place / COLONNES) }, (place % COLONNES) + 0.5);
  return p;
}

/** Les bottes de foin qui restent : le score. */
export const foinGarde = (p: Partie): number => p.bottes.filter((b) => !b.partie).length;

function refaire(p: Partie, [, quoi, a, b]: Geste): boolean {
  if (quoi === 0) return ramasser(p, a);
  if (quoi === 1) {
    const qui = p.niveau.equipe[a];
    return !!qui && poser(p, qui, Math.floor(b / COLONNES), b % COLONNES);
  }
  return rappeler(p, a) !== null;
}
/** Rejoue une défense, geste par geste. null : elle n'est pas possible, ou pas allée au bout. */
export function rejouerDefense(
  numero: number,
  pose: readonly Pose[],
  gestes: readonly Geste[],
): number | null {
  const p = commencer(niveauDefi(numero, pose));
  let g = 0;
  while (!p.fin && p.pas < ATTAQUE.duree / PAS) {
    for (; gestes[g]?.[0] === p.pas; g++) if (!refaire(p, gestes[g]!)) return null;
    avancer(p, PAS);
  }
  return p.fin && g === gestes.length ? foinGarde(p) : null;
}
