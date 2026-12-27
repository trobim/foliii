import { colonne, coupsPossibles, groupes, ligne, place } from './grille';
import { graine, Hasard } from './hasard';
import { melanger, piece } from './jouer';
import {
  ALIMENTS,
  CASES,
  COCHONS,
  COLONNES,
  LIGNES,
  MISSIONS,
  MONDES,
  NIVEAUX_PAR_MONDE,
  PUZZLE,
  RECETTE,
} from './reglages';
import { coupsPourGagner } from './robot';
import type { Cochon, Convive, Mission, Monde, Niveau, Objet, Piece } from './types';

/** Le numéro du puzzle de ce jour (AAAA-MM-JJ) : le même pour tout le monde. */
export const numeroPuzzle = (jour: string): number =>
  PUZZLE.numero + Math.round(Date.parse(jour) / 86_400_000);

/** Dix niveaux par décor ; les puzzles en changent chaque jour. */
export const mondeDe = (numero: number): Monde =>
  MONDES[
    (numero >= PUZZLE.numero ? numero : Math.floor((numero - 1) / NIVEAUX_PAR_MONDE)) %
      MONDES.length
  ]!;

/** De 0 à presque 1 : ça monte par vagues, le dernier de chaque cinq est le plus dur. */
export function difficulte(numero: number): number {
  if (numero >= PUZZLE.numero) return PUZZLE.difficulte;
  const fond = numero / (numero + RECETTE.miChemin);
  const vague = [-0.1, -0.04, 0, 0.06, 0.12][(numero - 1) % 5]!;
  return Math.min(1, Math.max(0, fond + (numero > 5 ? vague : 0)));
}

/** Formes du plateau, symétriques : les cases qu'on retire. */
const FORMES: readonly (readonly [number, number][])[] = [
  [],
  [
    [0, 0],
    [0, 6],
    [7, 0],
    [7, 6],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 5],
    [0, 6],
    [1, 0],
    [1, 6],
  ],
  [
    [7, 0],
    [7, 1],
    [7, 5],
    [7, 6],
    [6, 0],
    [6, 6],
  ],
  [
    [0, 3],
    [7, 3],
  ],
  [
    [3, 0],
    [4, 0],
    [3, 6],
    [4, 6],
  ],
  [
    [3, 3],
    [4, 3],
  ],
  [
    [0, 0],
    [0, 6],
    [7, 0],
    [7, 6],
    [3, 3],
    [4, 3],
  ],
];

/** Une proposition de niveau, sans son nombre de coups. `essai` : plus il monte, plus c'est doux. */
function proposer(numero: number, essai: number): Niveau {
  const h = new Hasard(graine(numero, essai));
  const { apparait, faim, toursMax, missions, potsEnPlus } = RECETTE;
  const d = Math.max(0, difficulte(numero) - essai * 0.04);
  const monde = mondeDe(numero);
  const mission = numero < apparait.pots ? null : MISSIONS[monde];
  const entre = (min: number, max: number) => Math.round(min + (max - min) * d);

  const aliments = h
    .melanger(ALIMENTS)
    .slice(0, numero >= apparait.sixAliments ? 5 + (h.tirer() < 0.35 + d ? 1 : 0) : 5);
  const trous = Array<boolean>(CASES).fill(false);
  if (numero >= apparait.formes) for (const [l, c] of h.choisir(FORMES)) trous[place(l, c)] = true;

  const nombre = numero >= apparait.troisieme ? 3 : numero >= apparait.deuxieme ? 2 : 1;
  const presents: readonly Cochon[] = COCHONS.filter(
    (c) => c !== 'poupi' || numero >= apparait.poupi,
  );
  const envies = h.melanger(aliments);
  // Popcorn ouvre le jeu ; ensuite, chacun son tour.
  const invites = numero < apparait.poupi ? presents : h.melanger(presents);
  const convives: Convive[] = invites.slice(0, nombre).map((qui, k) => ({
    qui,
    envie: envies[k]!,
    faim: numero === 1 ? 8 : entre(faim.min, faim.max) + h.entier(2),
    recu: 0,
    tours:
      numero === 1
        ? 2
        : Math.min(
            // La mission occupe déjà : les ventres se remplissent plus vite.
            mission ? toursMax - 1 : toursMax,
            1 + Math.floor(d * (mission ? 1.2 : 2) + h.tirer() * 0.7),
          ),
  }));

  // Ce qu'il y a à faire dans ce monde ; au deuxième tour, des pots s'y ajoutent parfois.
  const libres = h.melanger(Array.from({ length: CASES }, (_, i) => i).filter((i) => !trous[i]));
  const nombreDe = (m: Mission) => entre(missions[m].min, missions[m].max);
  const depart: (Piece | null)[] = trous.map((trou, i) =>
    trou ? null : piece(i, h.choisir(aliments)),
  );
  const poser = (cases: readonly number[], objet: Objet) => {
    for (const i of cases) depart[i] = piece(i, null, { objet });
  };
  if (mission === 'pots') poser(libres.splice(0, nombreDe('pots')), 'pot');
  if (mission === 'grains') {
    // Au bord du plateau, un grain a trop peu de voisins pour chauffer.
    const centre = libres.filter((i) => ligne(i) > 0 && colonne(i) % (COLONNES - 1) !== 0);
    poser(centre.slice(0, nombreDe('grains')), 'grain');
  }
  if (mission === 'pasteques' || mission === 'etoiles') {
    // Une par colonne : en haut pour les pastèques, au milieu pour les étoiles.
    const rangs = mission === 'pasteques' ? [0, 1] : [3, 4];
    const vues = new Set<number>();
    const places = libres.filter((i) => {
      if (!rangs.includes(ligne(i)) || vues.has(colonne(i))) return false;
      vues.add(colonne(i));
      return true;
    });
    poser(places.slice(0, nombreDe(mission)), mission === 'pasteques' ? 'pasteque' : 'etoile');
  }
  if (mission !== 'pots' && numero >= apparait.melange && h.tirer() < 0.5) {
    const simples = libres.filter((i) => !depart[i]!.objet);
    poser(simples.slice(0, h.entier(potsEnPlus) + 1), 'pot');
  }
  const simples = libres.filter((i) => !depart[i]!.objet);
  const prise: Piece['prise'] =
    mission === 'glace' ? 'glace' : mission === 'lianes' ? 'liane' : null;
  const prises = new Set(prise ? simples.slice(0, nombreDe(mission!)) : []);
  const feuilles = Array<boolean>(CASES).fill(false);
  if (mission === 'feuilles') {
    // Un tas autour d'une case, un peu irrégulier.
    const [l, c] = [1 + h.entier(LIGNES - 2), 1 + h.entier(COLONNES - 2)];
    // `Math.sqrt` donne le même nombre sur tous les appareils et sur le serveur, `Math.hypot` non :
    // un défi doit avoir le même plateau partout.
    const distance = (i: number) => Math.sqrt((ligne(i) - l) ** 2 + (colonne(i) - c) ** 2);
    const loin = new Map(libres.map((i) => [i, distance(i) + h.tirer() * 1.2]));
    const tas = [...libres].sort((x, y) => loin.get(x)! - loin.get(y)!);
    for (const i of tas.slice(0, nombreDe('feuilles'))) feuilles[i] = true;
  }
  const melange = melanger(depart, h, aliments);
  const grille = melange.map((p, i) => (p && prises.has(i) ? { ...p, prise } : p));
  return {
    ...{ numero, monde, mission, aliments, trous, grille, feuilles, convives },
    ...{ coups: 0, graine: h.etat },
  };
}

/**
 * Le niveau `numero`, toujours le même pour tout le monde. Il n'est gardé que si le robot l'a
 * gagné : ses coups de réserve viennent des parties du robot, donc le niveau est gagnable.
 */
export function creerNiveau(numero: number): Niveau {
  const { coups, essaisRobot, marge, margeMission, reussite } = RECETTE;
  const d = difficulte(numero);
  const part = reussite.facile + (reussite.dur - reussite.facile) * d;
  for (let essai = 0; ; essai++) {
    const niveau = proposer(numero, essai);
    if (groupes(niveau.grille).length > 0 || coupsPossibles(niveau.grille).length === 0) continue;
    const essais = partiesDuRobot(niveau, essai).sort((a, b) => a - b);
    const juste = essais[Math.min(essaisRobot - 1, Math.floor(part * essaisRobot))]!;
    const plus = (niveau.mission && margeMission[niveau.mission]) || 1;
    const donnes = Math.round(juste * plus * (marge.facile + (marge.dur - marge.facile) * d));
    if (donnes <= coups.max) return { ...niveau, coups: Math.max(coups.min, donnes) };
  }
}

/** En combien de coups le robot gagne, à chacun de ses essais. */
export function partiesDuRobot(niveau: Niveau, essai = 0): number[] {
  const { coups, essaisRobot } = RECETTE;
  return Array.from({ length: essaisRobot }, (_, k) =>
    coupsPourGagner(niveau, new Hasard(graine(niveau.numero * 1000 + essai, k)), coups.max),
  );
}
