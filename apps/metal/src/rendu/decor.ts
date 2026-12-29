import { SOL } from '../regles';
import type { NomSprite } from './sprites';

/** Décor qui ne sert qu'à faire joli, plan par plan. `x` est compté dans son propre plan. */
export interface Objet {
  nom: NomSprite;
  x: number;
  y: number;
  retourne?: boolean;
}
export type Lueur = 'feu' | 'spectre';
/** Ce qui éclaire autour de soi : hauteur au-dessus des pieds, rayon, couleur. */
export const LUEURS: Partial<Record<NomSprite, { dx: number; dy: number; r: number; c: Lueur }>> = {
  lampadaire: { dx: 12, dy: 78, r: 110, c: 'feu' },
  citrouilles: { dx: 0, dy: 24, r: 90, c: 'feu' },
  champignons: { dx: 0, dy: 55, r: 120, c: 'spectre' },
  amplis: { dx: 0, dy: 98, r: 90, c: 'feu' },
  projecteur: { dx: -10, dy: 104, r: 80, c: 'feu' },
  cabane: { dx: -20, dy: 40, r: 170, c: 'feu' },
  serre: { dx: 10, dy: 80, r: 170, c: 'feu' },
  portail: { dx: 0, dy: 90, r: 120, c: 'feu' },
  'bac-feu': { dx: 0, dy: 26, r: 100, c: 'feu' },
  'epouvantail-feu': { dx: 0, dy: 70, r: 90, c: 'feu' },
  'lampadaire-lierre': { dx: 14, dy: 80, r: 110, c: 'feu' },
  chaudiere: { dx: 8, dy: 42, r: 150, c: 'feu' },
  'palmier-feu': { dx: 0, dy: 110, r: 130, c: 'feu' },
  'bac-salades': { dx: 0, dy: 28, r: 100, c: 'feu' },
  'verre-casse': { dx: 0, dy: 22, r: 90, c: 'feu' },
  souche: { dx: 0, dy: 22, r: 100, c: 'spectre' },
  nepenthes: { dx: -8, dy: 88, r: 80, c: 'spectre' },
  geants: { dx: 0, dy: 96, r: 190, c: 'spectre' },
  'petits-champis': { dx: 0, dy: 34, r: 120, c: 'spectre' },
  'fougere-lampe': { dx: 0, dy: 60, r: 90, c: 'spectre' },
  cristaux: { dx: 0, dy: 56, r: 190, c: 'feu' },
  'tas-cristaux': { dx: 0, dy: 24, r: 120, c: 'feu' },
  'wagon-cristaux': { dx: 0, dy: 46, r: 110, c: 'feu' },
  portique: { dx: -40, dy: 78, r: 120, c: 'feu' },
  'poteau-lampes': { dx: 0, dy: 84, r: 150, c: 'feu' },
  'armoire-froide': { dx: 6, dy: 66, r: 150, c: 'spectre' },
  'cristaux-glace': { dx: 0, dy: 60, r: 180, c: 'spectre' },
  'neon-poisson': { dx: 0, dy: 100, r: 130, c: 'spectre' },
  'neon-carotte': { dx: 0, dy: 98, r: 130, c: 'feu' },
  'projo-volcan': { dx: 0, dy: 100, r: 150, c: 'feu' },
  orgue: { dx: 0, dy: 110, r: 170, c: 'feu' },
  'batterie-fer': { dx: 0, dy: 34, r: 110, c: 'feu' },
  brasero: { dx: 0, dy: 48, r: 160, c: 'feu' },
  'petit-volcan': { dx: 0, dy: 96, r: 170, c: 'feu' },
  'arbre-braise': { dx: 0, dy: 84, r: 140, c: 'feu' },
  cascade: { dx: 0, dy: 54, r: 210, c: 'feu' },
  statue: { dx: 0, dy: 78, r: 130, c: 'feu' },
  'rocher-lave': { dx: 0, dy: 24, r: 100, c: 'feu' },
  mare: { dx: 0, dy: 16, r: 130, c: 'feu' },
  'cristaux-lave': { dx: 0, dy: 28, r: 130, c: 'feu' },
  cabine: { dx: 20, dy: 42, r: 130, c: 'feu' },
  lanterne: { dx: 0, dy: 34, r: 110, c: 'feu' },
  trappe: { dx: -4, dy: 14, r: 120, c: 'feu' },
  signal: { dx: 14, dy: 104, r: 90, c: 'feu' },
  'cabine-pont': { dx: 0, dy: 46, r: 150, c: 'feu' },
  'lanterne-pont': { dx: -18, dy: 74, r: 130, c: 'feu' },
  coffre: { dx: 0, dy: 34, r: 80, c: 'feu' },
  phare: { dx: 0, dy: 138, r: 200, c: 'feu' },
  hutte: { dx: -14, dy: 44, r: 150, c: 'feu' },
  'lanterne-verte': { dx: -12, dy: 66, r: 150, c: 'spectre' },
  'champi-bleu': { dx: 0, dy: 88, r: 170, c: 'spectre' },
  'champis-violets': { dx: 0, dy: 30, r: 100, c: 'spectre' },
  'racines-champi': { dx: 0, dy: 40, r: 80, c: 'spectre' },
  'amplis-mousse': { dx: 0, dy: 70, r: 130, c: 'spectre' },
  chaudron: { dx: 0, dy: 54, r: 110, c: 'spectre' },
  'citrouilles-pile': { dx: 0, dy: 28, r: 120, c: 'feu' },
  bougie: { dx: 0, dy: 54, r: 80, c: 'feu' },
  globe: { dx: 0, dy: 100, r: 150, c: 'feu' },
  pupitre: { dx: -20, dy: 86, r: 90, c: 'spectre' },
  marmite: { dx: 0, dy: 84, r: 120, c: 'spectre' },
  'cuve-cuivre': { dx: 4, dy: 82, r: 110, c: 'feu' },
  'lampe-pont': { dx: 0, dy: 48, r: 140, c: 'feu' },
  'tour-controle': { dx: 0, dy: 106, r: 130, c: 'feu' },
  'maison-ballon': { dx: 0, dy: 20, r: 70, c: 'feu' },
  gyrophare: { dx: 0, dy: 32, r: 110, c: 'feu' },
  'tube-orange': { dx: 0, dy: 62, r: 140, c: 'feu' },
  'carotte-dome': { dx: 0, dy: 30, r: 90, c: 'feu' },
  borne: { dx: 0, dy: 50, r: 130, c: 'spectre' },
  console: { dx: 0, dy: 44, r: 110, c: 'spectre' },
  'cristaux-lune': { dx: 0, dy: 46, r: 130, c: 'spectre' },
  dome: { dx: 0, dy: 60, r: 120, c: 'spectre' },
  'amplis-coraux': { dx: 0, dy: 78, r: 130, c: 'feu' },
  'maison-bidons': { dx: 0, dy: 54, r: 150, c: 'feu' },
  'lampe-abysse': { dx: 0, dy: 96, r: 170, c: 'feu' },
  'perle-geante': { dx: 0, dy: 34, r: 130, c: 'spectre' },
  'huitre-lueur': { dx: 0, dy: 32, r: 140, c: 'spectre' },
  'cristaux-mer': { dx: 0, dy: 52, r: 170, c: 'spectre' },
  'oeufs-fenouil': { dx: 0, dy: 28, r: 120, c: 'spectre' },
  fumeur: { dx: 0, dy: 90, r: 150, c: 'feu' },
  'coffre-mais': { dx: 0, dy: 34, r: 100, c: 'feu' },
  anemones: { dx: 0, dy: 34, r: 90, c: 'spectre' },
  'phare-englouti': { dx: 0, dy: 132, r: 190, c: 'feu' },
  'cuve-hublot': { dx: 0, dy: 70, r: 110, c: 'feu' },
  'amplis-jungle': { dx: 0, dy: 74, r: 130, c: 'spectre' },
  ambre: { dx: 0, dy: 54, r: 180, c: 'feu' },
  'petit-ambre': { dx: 0, dy: 26, r: 120, c: 'feu' },
  'pic-lave': { dx: 0, dy: 100, r: 190, c: 'feu' },
  'arbre-brule': { dx: 0, dy: 84, r: 140, c: 'feu' },
  'torche-os': { dx: 6, dy: 60, r: 150, c: 'feu' },
  'butte-fumante': { dx: 0, dy: 24, r: 100, c: 'feu' },
  champignon: { dx: 0, dy: 110, r: 170, c: 'feu' },
  'chute-eau': { dx: 0, dy: 40, r: 150, c: 'spectre' },
  'hutte-feuilles': { dx: -6, dy: 30, r: 90, c: 'feu' },
  'enseigne-chou': { dx: 0, dy: 72, r: 150, c: 'spectre' },
  'cabine-jungle': { dx: 0, dy: 70, r: 130, c: 'spectre' },
  distributeur: { dx: 0, dy: 66, r: 120, c: 'spectre' },
  'stand-ramen': { dx: 0, dy: 44, r: 130, c: 'feu' },
  echoppe: { dx: 0, dy: 34, r: 120, c: 'feu' },
  reverbere: { dx: 0, dy: 128, r: 140, c: 'feu' },
  'cuve-navet': { dx: 0, dy: 70, r: 140, c: 'spectre' },
  'console-neon': { dx: 0, dy: 50, r: 110, c: 'spectre' },
  'tour-anneau': { dx: 0, dy: 110, r: 170, c: 'spectre' },
  'bidon-feu': { dx: 0, dy: 54, r: 150, c: 'feu' },
  'torche-colonne': { dx: 0, dy: 118, r: 160, c: 'spectre' },
  vasque: { dx: 0, dy: 108, r: 170, c: 'feu' },
  autel: { dx: 0, dy: 50, r: 130, c: 'spectre' },
  'tas-or': { dx: 0, dy: 26, r: 100, c: 'feu' },
  'coffre-or': { dx: 0, dy: 40, r: 110, c: 'feu' },
  'tour-torche': { dx: 0, dy: 96, r: 150, c: 'feu' },
  'pilier-torche': { dx: 0, dy: 104, r: 170, c: 'feu' },
  cheminee: { dx: 0, dy: 40, r: 180, c: 'feu' },
  'table-festin': { dx: 0, dy: 50, r: 120, c: 'feu' },
  'marmite-verte': { dx: 0, dy: 60, r: 120, c: 'spectre' },
  'tresor-guitare': { dx: 0, dy: 40, r: 110, c: 'feu' },
  'lampadaire-fete': { dx: 0, dy: 128, r: 150, c: 'feu' },
  'chariot-popcorn': { dx: 0, dy: 60, r: 110, c: 'feu' },
  'stand-tir': { dx: 0, dy: 70, r: 130, c: 'feu' },
  'barbe-papa': { dx: 0, dy: 70, r: 100, c: 'feu' },
  'tente-fete': { dx: 0, dy: 40, r: 130, c: 'feu' },
  'horloge-fete': { dx: 0, dy: 96, r: 110, c: 'feu' },
  'orgue-fete': { dx: 0, dy: 60, r: 120, c: 'spectre' },
  miroir: { dx: 0, dy: 70, r: 120, c: 'spectre' },
  roulotte: { dx: 4, dy: 78, r: 130, c: 'spectre' },
  'poutre-lanterne': { dx: 0, dy: 84, r: 150, c: 'feu' },
  'chaudiere-cave': { dx: 0, dy: 40, r: 150, c: 'feu' },
  'champis-cave': { dx: 0, dy: 40, r: 140, c: 'spectre' },
  'racines-lampe': { dx: 0, dy: 60, r: 140, c: 'feu' },
  bocaux: { dx: 0, dy: 50, r: 90, c: 'spectre' },
  'grille-pain': { dx: 0, dy: 50, r: 120, c: 'feu' },
  poele: { dx: 0, dy: 40, r: 110, c: 'feu' },
  sapin: { dx: 0, dy: 80, r: 120, c: 'feu' },
  chalet: { dx: 0, dy: 44, r: 150, c: 'feu' },
  'statue-glace': { dx: 0, dy: 60, r: 120, c: 'spectre' },
  saloon: { dx: 0, dy: 54, r: 160, c: 'feu' },
  chapelle: { dx: 0, dy: 60, r: 110, c: 'feu' },
  'cercle-feu': { dx: 0, dy: 50, r: 130, c: 'feu' },
};

/** Tout ce qui change d'un niveau à l'autre à l'écran. */
export interface Theme {
  /** Plans lointains répétés en miroir : plus `vitesse` est petite, plus c'est loin. */
  lointains: { nom: NomSprite; vitesse: number; y: number; decalage: number; file?: number }[];
  /**
   * Le train roule : le paysage file tout seul, en pixels par pas, et ses objets reviennent en
   * boucle tous les `boucle` pixels.
   */
  file?: { milieu: number; avant: number; boucle: number };
  /** Au fond, la mer ou les nuages à la place du sol répété. */
  fond?: 'mer' | 'nuages';
  /** Un plafond de cette hauteur, au-dessus des lointains. */
  toit?: number;
  /** Sous la montagne : le paysage disparaît, des lampes filent dans le noir. */
  tunnels?: { x: number; l: number }[];
  /** Là où il fait nuit noire : on ne voit que ce qui est éclairé. */
  nuits?: { x: number; l: number }[];
  /** `dessus` : hauteur dessinée au-dessus de la ligne où l'on marche. */
  sol: { nom: NomSprite; dessus: number };
  /**
   * `coupe` : là où commencent les poteaux, étirés jusqu'au sol. Suspendue, ce sont ses chaînes,
   * au-dessus de `coupe`, qui montent jusqu'au plafond.
   */
  passerelle: {
    nom: NomSprite;
    dessus: number;
    coupe: number;
    suspendue?: boolean;
    /** Elle flotte toute seule, sur ses petits réacteurs. */
    flotte?: boolean;
    /** Une caisse posée sur des pieds d'acier ; ce qui est au-dessus de `coupe` ne se voit pas. */
    pieds?: boolean;
  };
  /** Le tas qui barre la route et arrête les tirs. */
  barricade: NomSprite;
  /** Flaque qui ralentit et qui pique : fond, matière, reflet. */
  flaque: [string, string, string];
  /** Ce qui porte le héros au-dessus des flaques, et ce qui guette au plafond. */
  wagon: NomSprite;
  pendu: NomSprite;
  /** Il neige au lieu des braises. */
  neige: boolean;
  /** Sous l'eau : des bulles montent, et le soleil descend en rayons de cette force (0 : aucun). */
  eau?: number;
  chauvesSouris: boolean;
  /** Chez les dinosaures : geysers de roche, champignons orange, berges de pierre, étoiles filantes. */
  prehistoire?: boolean;
  /** Dans la ville néon : le courant passe, la vapeur bleue porte ; `pluie` : il pleut. */
  neon?: 'sec' | 'pluie';
  /** Dans le désert : le sable tourbillonne et jaillit, les dalles flottent par magie. */
  desert?: boolean;
  /** Au château : les herses tombent, la soupe clapote ; dedans, tout pend à des chaînes. */
  chateau?: 'dehors' | 'dedans' | 'foret';
  /** À la fête foraine : dehors, des stands ; dans la maison hantée ou au cirque, tout pend à des câbles. */
  fete?: 'dehors' | 'rails' | 'manoir' | 'cirque';
  /** Les niveaux ajoutés aux deux premiers mondes : leurs planches, leurs trous et leurs tirs. */
  detour?: 'grange' | 'cave' | 'cuisine' | 'ski' | 'ouest';
  /** Couleur (rouge, vert, bleu, force) qui baigne le fond, partie par partie du niveau. */
  ambiances: { x: number; c: [number, number, number, number] }[];
  milieu: Objet[];
  proche: Objet[];
  avant: Objet[];
}

export function semer(
  noms: NomSprite[],
  pas: number,
  y: number,
  longueur: number,
  debut = 0,
): Objet[] {
  const objets: Objet[] = [];
  for (let i = 0; debut + i * pas < longueur; i++) {
    // Un décalage calculé évite l'effet « papier peint ».
    const ecart = ((i * 7919) % 61) - 30;
    objets.push({ nom: noms[i % noms.length]!, x: debut + i * pas + ecart, y });
  }
  return objets;
}

/** Une rangée écrite à la main : nom, x, nom, x… ; un x négatif retourne le dessin. */
export function rangee(y: number, ...liste: [NomSprite, number][]): Objet[] {
  return liste.map(([nom, x]) => ({ nom, x: Math.abs(x), y, retourne: x < 0 }));
}

/**
 * Une partie du niveau remplie d'objets, de `de` à `a`, sans rien poser au-dessus d'un trou. Un
 * nom précédé d'un tiret est retourné.
 */
export function remplir(
  trous: { x: number; l: number }[],
  de: number,
  a: number,
  pas: number,
  ...noms: (NomSprite | `-${NomSprite}`)[]
): Objet[] {
  return Array.from({ length: Math.floor((a - de) / pas) }, (_, i) => {
    const nom = noms[i % noms.length]!;
    const retourne = nom.startsWith('-');
    return {
      nom: (retourne ? nom.slice(1) : nom) as NomSprite,
      x: de + i * pas + (((i * 7919) % 23) - 11),
      y: SOL + 1,
      retourne,
    };
  }).filter((o) => !trous.some((t) => o.x > t.x - 34 && o.x < t.x + t.l + 34));
}

/** Le premier plan glisse plus vite que le jeu et reste sous les pieds des héros. */
export const VITESSE_AVANT = 1.6;
