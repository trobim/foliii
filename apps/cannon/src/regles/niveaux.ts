import { Hasard } from './hasard';
import {
  OBSTACLES,
  OBUS_DES,
  PAR_MONDE,
  PORTE_UN_SUR,
  SOMMET_UNE_SUR,
  TOUR_COLONNES,
  TOUR_DES,
  TOUR_TOUS_LES,
  SORTES,
  TOUR_DU_MONDE,
} from './reglages';
import { SANS_ATOUT } from './partie';
import type { Atouts, Monde, Multiple, Munitions, Niveau, Obstacle, PlanBase } from './types';
import { atoutsDe, baseDe } from './atouts';
import { AMELIORATIONS_VIDES, type Ameliorations } from './progression';

/** Les premiers montrent chacun leur obstacle ; ensuite tout se mélange. */
const PREMIERS: readonly [Obstacle, number][] = [
  ['dome', 0.75],
  ['pic', 0.85],
  ['arche', 1],
  ['mur', 0.95],
  ['aiguilles', 0.95],
  ['jumeaux', 1],
  ['ile', 1],
  ['pic', 1.05],
  ['jumeaux', 1.05],
  ['rochers', 1],
  ['dome', 1],
  ['arche', 1],
  ['pic', 1],
  ['aiguilles', 1],
  ['rochers', 1.1],
  ['mur', 1],
];
const ENTRE_ROUTES: readonly Obstacle[] = ['mur', 'arche', 'pic'];
export const mondeDe = (numero: number): Monde =>
  TOUR_DU_MONDE[Math.floor((numero - 1) / PAR_MONDE) % TOUR_DU_MONDE.length]!;

/** Le seul niveau de ce paquet de quatre qui a une porte. La première arrive au niveau 3. */
const niveauAPorte = (paquet: number): number =>
  1 +
  paquet * PORTE_UN_SUR +
  (paquet ? Math.floor(new Hasard(paquet * 607 + 5).tirer() * PORTE_UN_SUR) : 2);
const paquetDe = (numero: number): number => Math.floor((numero - 1) / PORTE_UN_SUR);
export const aUnePorte = (numero: number): boolean => niveauAPorte(paquetDe(numero)) === numero;
/** La courbe parfaite. Sous le plafond d'une grotte, un grand pic boucherait tout. */
const auSommet = (numero: number): boolean =>
  aUnePorte(numero) &&
  paquetDe(numero) % SOMMET_UNE_SUR === SOMMET_UNE_SUR - 1 &&
  mondeDe(numero) !== 'grotte';
function porteDe(numero: number): Multiple | undefined {
  if (!aUnePorte(numero)) return undefined;
  if (auSommet(numero) || specialDe(numero) === 'falaise') return 10;
  return paquetDe(numero) % 2 ? 2 : 5;
}

function obstacleDe(numero: number): [Obstacle, number] {
  if (specialDe(numero) === 'falaise') return ['falaise', 1];
  if (auSommet(numero)) return ['sommet', 1];
  // Entre deux routes, il n'y a de place que pour une montagne étroite.
  // Sous un plafond, un sommet trop haut boucherait tout.
  if (specialDe(numero) === 'roues' && mondeDe(numero) === 'grotte') return ['arche', 0.88];
  if (specialDe(numero) === 'roues')
    return [ENTRE_ROUTES[Math.floor(numero / 10) % ENTRE_ROUTES.length]!, 0.88];
  const fait = PREMIERS[numero - 1];
  if (fait) return fait;
  // Un paquet mélangé de huit obstacles, puis un autre : jamais deux fois de suite le même.
  const paquet = Math.floor((numero - 1) / 8);
  const melange = (n: number): Obstacle[] => {
    const h = new Hasard(n * 7919 + 13);
    const reste = [...OBSTACLES];
    return OBSTACLES.map(() => reste.splice(Math.floor(h.tirer() * reste.length), 1)[0]!);
  };
  const ici = melange(paquet);
  if (ici[0] === melange(paquet - 1)[7]) ici.reverse();
  return [ici[(numero - 1) % 8]!, 0.85 + new Hasard(numero * 31).tirer() * 0.35];
}

/** Des châteaux sur roues au 4, au 14… ; cloués à une falaise au 8, au 18…, jamais sous le plafond d'une grotte. */
export const specialDe = (numero: number): Niveau['special'] =>
  numero % 10 === 4
    ? 'roues'
    : numero % 10 === 8 && mondeDe(numero) !== 'grotte'
      ? 'falaise'
      : undefined;

/** Une tour géante attend à ce niveau. */
export const aUneTour = (numero: number): boolean =>
  numero >= TOUR_DES && numero % TOUR_TOUS_LES === 0;

/** Les niveaux où les renards se renforcent à leur tour. */
export const RENARDS = {
  or: 20,
  bouclier: 25,
  canon: 35,
  cave: 45,
  bouclier2: 55,
  or2: 40,
  cristal: 65,
  bouclier3: 80,
  canon3: 90,
};
const baseDesRenards = (numero: number, d: number): PlanBase => {
  const apres = Math.max(0, numero - RENARDS.or);
  const canons = numero >= RENARDS.canon3 ? 3 : numero >= RENARDS.canon ? 2 : 1;
  if (aUneTour(numero))
    return {
      colonnes: TOUR_COLONNES.length,
      hauteur: TOUR_COLONNES[1],
      // Il y a déjà beaucoup de blocs : ils sont moins durs qu'ailleurs.
      murs: (2.6 * d + apres * 0.045) * 0.6,
      canons: Math.min(3, canons + 1),
      tresor: numero >= RENARDS.or2 ? 1 : 0,
      geante: true,
    };
  return {
    colonnes: numero < 3 ? 4 : numero < 9 ? 5 : numero < 40 ? 6 : numero < RENARDS.canon3 ? 7 : 8,
    hauteur: numero < 2 ? 3 : numero < 12 ? 4 : numero < 60 ? 5 : 6,
    murs: 2.6 * d + apres * 0.045,
    cave: numero >= RENARDS.cave ? 1 : 0,
    canons,
    tresor: [RENARDS.or, RENARDS.or2, RENARDS.cristal].filter((n) => numero >= n).length,
  };
};
const atoutsDesRenards = (numero: number): Atouts => ({
  ...SANS_ATOUT,
  puissance: Math.max(0, Math.floor((numero - 36) / 8)),
  // Une tour géante se défend par sa taille.
  bouclier: aUneTour(numero)
    ? 0
    : (numero >= RENARDS.bouclier ? 1 : 0) +
      (numero >= RENARDS.bouclier2 ? 1 : 0) +
      (numero >= RENARDS.bouclier3 ? 1 : 0),
});

/** Toujours le même niveau pour le même numéro ; seule la base du joueur change avec ses achats. */
export function creerNiveau(numero: number, a: Ameliorations = AMELIORATIONS_VIDES): Niveau {
  const [obstacle, taille] = obstacleDe(numero);
  const monde = mondeDe(numero);
  // La difficulté monte vite au début, puis de moins en moins, sans jamais devenir impossible.
  const d = 1 - Math.exp(-(numero - 1) / 14);
  const bases: [PlanBase, PlanBase] = [baseDe(a), baseDesRenards(numero, d)];
  // Un chariot n'a pas de cave, et empilée elle cacherait le haut du château : elle épaissit les murs.
  if (specialDe(numero) === 'roues')
    for (const b of bases) [b.murs, b.cave] = [b.murs + (b.cave ?? 0) * 0.5, 0];
  const connus = SORTES.filter((s) => OBUS_DES[s] <= numero && s !== 'boulet');
  const donner = (n: number, sauf?: string): Munitions =>
    Object.fromEntries(connus.filter((s) => s !== sauf).map((s) => [s, s === 'guide' ? 1 : n]));
  return {
    numero,
    graine: numero * 9176 + 41,
    monde,
    obstacle,
    taille,
    porte: porteDe(numero),
    special: specialDe(numero),
    ventMax: numero === 1 ? 0 : Math.round(6 + 16 * d),
    bases,
    atouts: [atoutsDe(a), atoutsDesRenards(numero)],
    munitions: [donner(2 + a.munitions), donner(1 + Math.round(2 * d), 'guide')],
    // À plusieurs canons, les renards visent chacun un peu moins bien.
    erreur: (1.75 - 0.75 * d) * (([1, 1.15, 1.4] as const)[(bases[1].canons ?? 1) - 1] ?? 1),
    chef: numero % 5 === 0,
  };
}
