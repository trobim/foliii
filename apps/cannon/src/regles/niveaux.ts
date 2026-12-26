import { Hasard } from './hasard';
import { OBSTACLES, OBUS_DES, PAR_MONDE, SORTES, TOUR_DU_MONDE } from './reglages';
import type { Monde, Munitions, Niveau, Obstacle } from './types';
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
    bases: [
      {
        colonnes: 5 + (a.taille >= 2 ? 1 : 0),
        hauteur: 3 + Math.ceil(a.taille / 2),
        murs: 0.6 + a.murs * 0.75,
      },
      {
        colonnes: numero < 3 ? 4 : numero < 9 ? 5 : 6,
        hauteur: numero < 2 ? 3 : numero < 12 ? 4 : 5,
        murs: 3.4 * d,
      },
    ],
    munitions: [donner(2 + a.munitions), donner(1 + Math.round(2 * d), 'guide')],
    erreur: 1.75 - 0.75 * d,
    chef: numero % 5 === 0,
  };
}
