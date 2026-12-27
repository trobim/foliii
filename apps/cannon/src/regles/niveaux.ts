import { Hasard } from './hasard';
import { OBSTACLES, OBUS_DES, PAR_MONDE, SORTES, TOUR_DU_MONDE } from './reglages';
import { SANS_ATOUT } from './partie';
import type { Atouts, Monde, Munitions, Niveau, Obstacle, PlanBase } from './types';
import { AMELIORATIONS_VIDES, niveauxHeros, niveauxObus, type Ameliorations } from './progression';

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
export const mondeDe = (numero: number): Monde =>
  TOUR_DU_MONDE[Math.floor((numero - 1) / PAR_MONDE) % TOUR_DU_MONDE.length]!;

function obstacleDe(numero: number): [Obstacle, number] {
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

/** La base du joueur, avec tout ce qu'il a acheté. */
export function baseDe(a: Ameliorations): PlanBase {
  // Deux ou trois canons demandent de la place.
  const place = 5 + a.canons;
  const large = 5 + (a.taille >= 2 ? 1 : 0) + (a.taille >= 5 ? 1 : 0) + (a.taille >= 7 ? 1 : 0);
  const haut = Math.min(2, Math.ceil(a.taille / 2)) + (a.taille >= 6 ? 1 : 0);
  const colonnes = Math.max(large, place);
  // Un agrandissement qui ne change pas la taille épaissit les murs, autant qu'un niveau de murs.
  const epais = a.taille - haut - (colonnes - place);
  return {
    colonnes,
    hauteur: 3 + haut,
    murs: 0.6 + Math.min(a.murs, 5) * 0.75 + Math.max(0, a.murs - 5) * 0.5 + epais * 0.5,
    cave: a.cave,
    canons: 1 + a.canons,
  };
}
export const atoutsDe = (a: Ameliorations): Atouts => ({
  puissance: a.canon,
  bouclier: a.bouclier,
  reparation: a.reparation,
  ventilateur: a.ventilateur,
  vigie: a.vigie * 5,
  obus: niveauxObus(a),
  heros: niveauxHeros(a),
});

/** Les niveaux où les renards se renforcent à leur tour. */
export const RENARDS = {
  or: 20,
  bouclier: 25,
  canon: 35,
  cave: 45,
  bouclier2: 55,
  cristal: 65,
  bouclier3: 80,
  canon3: 90,
};
const baseDesRenards = (numero: number, d: number): PlanBase => {
  const apres = Math.max(0, numero - RENARDS.or);
  const canons = numero >= RENARDS.canon3 ? 3 : numero >= RENARDS.canon ? 2 : 1;
  return {
    colonnes: numero < 3 ? 4 : numero < 9 ? 5 : numero < 40 ? 6 : numero < RENARDS.canon3 ? 7 : 8,
    hauteur: numero < 2 ? 3 : numero < 12 ? 4 : numero < 60 ? 5 : 6,
    murs: 3.4 * d + apres * 0.045,
    cave: numero >= RENARDS.cave ? 1 : 0,
    canons,
    tresor: numero >= RENARDS.cristal ? 2 : numero >= RENARDS.or ? 1 : 0,
  };
};
const atoutsDesRenards = (numero: number): Atouts => ({
  ...SANS_ATOUT,
  puissance: Math.max(0, Math.floor((numero - 36) / 8)),
  bouclier:
    (numero >= RENARDS.bouclier ? 1 : 0) +
    (numero >= RENARDS.bouclier2 ? 1 : 0) +
    (numero >= RENARDS.bouclier3 ? 1 : 0),
});

/** Toujours le même niveau pour le même numéro ; seule la base du joueur change avec ses achats. */
export function creerNiveau(numero: number, a: Ameliorations = AMELIORATIONS_VIDES): Niveau {
  const [obstacle, taille] = obstacleDe(numero);
  const monde = mondeDe(numero);
  // La difficulté monte vite au début, puis de moins en moins, sans jamais devenir impossible.
  const d = 1 - Math.exp(-(numero - 1) / 14);
  const connus = SORTES.filter((s) => OBUS_DES[s] <= numero && s !== 'boulet');
  const donner = (n: number, sauf?: string): Munitions =>
    Object.fromEntries(connus.filter((s) => s !== sauf).map((s) => [s, s === 'guide' ? 1 : n]));
  return {
    numero,
    graine: numero * 9176 + 41,
    monde,
    obstacle,
    taille,
    ventMax: numero === 1 ? 0 : Math.round(6 + 16 * d),
    bases: [baseDe(a), baseDesRenards(numero, d)],
    atouts: [atoutsDe(a), atoutsDesRenards(numero)],
    munitions: [donner(2 + a.munitions), donner(1 + Math.round(2 * d), 'guide')],
    // À plusieurs canons, les renards visent chacun un peu moins bien.
    erreur:
      (1.75 - 0.75 * d) * (numero >= RENARDS.canon3 ? 1.4 : numero >= RENARDS.canon ? 1.15 : 1),
    chef: numero % 5 === 0,
  };
}
