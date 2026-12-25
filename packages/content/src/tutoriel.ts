/* ============================================================================
 * Le tutoriel : premiers pas, cartes « Nouveau ! » et guide de Piquou.
 * Contrat « Préparer le tutoriel du jeu », validé par Fabio le 19 décembre 2026.
 *
 * Règles pour un enfant :
 * - « Piquou te montre le jeu en 8 petits pas : un doigt montre où toucher. »
 * - « Quand quelque chose de nouveau s'ouvre, une carte te l'explique en 3 lignes. »
 * - « Une question ? Touche Piquou, puis Guide. »
 *
 * Le tuto ne donne ni pièces ni XP : les quêtes « premiers pas » (QUETES) paient comme avant.
 * Les niveaux de déblocage sont LUS dans les tables existantes (ACHATS, CACHE_CACHE, NEIGE),
 * jamais recopiés : si un niveau bouge là-bas, la carte et la tuile suivent toutes seules.
 *
 * Textes : 10-13 ans, un peu d'humour, jamais de punition, messages de 70 caractères au plus,
 * lignes des cartes de 45 au plus, boutons d'UN seul mot. Jamais le mot « vendre » : on
 * « confie » un cochon d'Inde. Les lignes des cartes ne portent pas leur numéro : l'interface
 * les numérote (« 1. », « 2. », « 3. »).
 * ========================================================================== */
import { traduire, traduireListe } from '@foliii/langues';
import { ACHATS, CONSTRUCTIONS, type AchatId } from './marche';
import { CACHE_CACHE } from './cacheCache';
import { NEIGE } from './neige';
import { ESPACE } from './espace';
import { JUNGLE } from './jungle';
import { VOLCAN } from './volcan';

/** Niveau du joueur qui débloque un achat (lu dans ACHATS). */
function niveauAchat(id: AchatId): number {
  const achat = ACHATS.find((a) => a.id === id);
  if (!achat) throw new Error(`Achat inconnu : ${id}`);
  return achat.niveau;
}

/** Niveau de la première construction (cachettes, jouets…), lu dans ACHATS. */
const NIVEAU_CONSTRUIRE = Math.min(...CONSTRUCTIONS.map(niveauAchat));

/* ----------------------------------------------------------------------------
 * Cibles : ce que le doigt et le projecteur montrent.
 * ------------------------------------------------------------------------- */

/**
 * Cibles de la scène 3D (repères écran publiés par apps/web/src/scene).
 * - `popcorn`, `chocolat` : le cochon d'Inde ;
 * - `cabane`, `nid`, `mangeoire`, `course` (l'arche), `boite` (boîte aux lettres) : l'objet ;
 * - `villageois` : le premier villageois qui attend à la barrière ;
 * - `terrain` : la pancarte du terrain à acheter (extensions) ;
 * - `porteGlace` : la porte de glace (monde Neige) ;
 * - `portailVolcan`, `portailJungle`, `portailEspace` : le portail de ce monde ;
 * - `cochonEnvie` : le cochon d'Inde qui a une envie en ce moment.
 */
export type CibleSceneTuto =
  | 'popcorn'
  | 'chocolat'
  | 'cabane'
  | 'nid'
  | 'mangeoire'
  | 'course'
  | 'boite'
  | 'villageois'
  | 'terrain'
  | 'porteGlace'
  | 'portailVolcan'
  | 'portailJungle'
  | 'portailEspace'
  | 'cochonEnvie';

/**
 * Cibles de l'interface (éléments DOM).
 * - `nourriture`, `eau`, `nettoyer`, `preparerNid` : boutons du menu en cercle ouvert ;
 * - `plus` : le gros bouton « + » ; `carnet` : l'entrée Carnet du « + » ;
 * - `confier` : le bouton pour confier un cochon d'Inde au villageois.
 */
export type CibleUiTuto =
  'nourriture' | 'eau' | 'nettoyer' | 'preparerNid' | 'plus' | 'carnet' | 'confier';

export type CibleTuto =
  | { genre: 'scene'; id: CibleSceneTuto }
  | { genre: 'ui'; id: CibleUiTuto }
  /** Pas de cible : le doigt mime le geste au milieu de l'écran (glisser puis pincer). */
  | { genre: 'geste'; id: 'glisserPincer' };

const scene = (id: CibleSceneTuto): CibleTuto => ({ genre: 'scene', id });
const ui = (id: CibleUiTuto): CibleTuto => ({ genre: 'ui', id });

/* ----------------------------------------------------------------------------
 * 1. Premiers pas
 * ------------------------------------------------------------------------- */

/** Les étapes des premiers pas. `achat` est la 2e moitié de l'étape 8 (compteur « 8/8 »). */
export const ETAPES_TUTO_IDS = [
  'bienvenue',
  'camera',
  'nourrir',
  'boire',
  'nettoyer',
  'nid',
  'carnet',
  'villageois',
  'achat',
] as const;
export type EtapeTutoId = (typeof ETAPES_TUTO_IDS)[number];

/**
 * Ce qui termine une étape (game-core le reconnaît dans son réducteur) :
 * - `bouton` : le joueur touche le bouton de la carte ou du bandeau (action `tutoSuivant`) ;
 * - `camera` : la caméra a tourné ou zoomé (ou bouton « OK » après `boutonApresMs`) ;
 * - `nourrir`, `boire`, `nettoyer` : la première action de ce genre (sur n'importe quel cochon
 *   d'Inde) ; pour `nettoyer`, une cabane déjà propre compte aussi (toucher la cabane + Nettoyer) ;
 * - `nid` : le nid est lancé (préparé après le mini-défi) ;
 * - `carnet` : le carnet a été ouvert après la première naissance ;
 * - `confier` : premier cochon d'Inde confié à un villageois ;
 * - `acheter` : premier achat, quel qu'il soit.
 */
export type FinEtapeTuto =
  'bouton' | 'camera' | 'nourrir' | 'boire' | 'nettoyer' | 'nid' | 'carnet' | 'confier' | 'acheter';

export interface EtapeTuto {
  id: EtapeTutoId;
  /** Numéro affiché dans le compteur « n/8 » du bandeau. */
  numero: number;
  /** Consigne du bandeau (70 caractères au plus). */
  consigne: string;
  /** Ce que le doigt montre d'abord. */
  cible: CibleTuto;
  /**
   * Deuxième temps de l'étape, une fois la première cible touchée (ex. le bouton nourriture du
   * menu de Popcorn), avec sa consigne.
   */
  suite?: { cible: CibleTuto; consigne: string };
  /** Ce qui termine l'étape. */
  fin: FinEtapeTuto;
  /**
   * Texte d'attente gentil quand l'étape n'est pas encore possible (personne à la barrière,
   * bébés pas encore nés, pas assez de pièces…). Le jeu continue normalement pendant ce temps.
   */
  attente?: string;
  /** Bouton d'un mot qui apparaît après `boutonApresMs` (étape `camera`) pour ne jamais bloquer. */
  bouton?: string;
  boutonApresMs?: number;
}

export const ETAPES_TUTO: readonly EtapeTuto[] = traduireListe([
  {
    id: 'bienvenue',
    numero: 1,
    consigne: 'Salut, moi c’est Piquou ! Popcorn et Chocolat comptent sur toi.',
    cible: scene('popcorn'),
    fin: 'bouton',
  },
  {
    id: 'camera',
    numero: 2,
    consigne: 'Glisse pour tourner la ferme, pince pour zoomer.',
    cible: { genre: 'geste', id: 'glisserPincer' },
    fin: 'camera',
    bouton: 'OK',
    boutonApresMs: 8000,
  },
  {
    id: 'nourrir',
    numero: 3,
    consigne: 'Popcorn a faim. Touche-le !',
    cible: scene('popcorn'),
    suite: {
      cible: ui('nourriture'),
      consigne: 'Choisis un repas. Le foin, c’est son préféré !',
    },
    fin: 'nourrir',
    attente: 'Popcorn grignote encore. Il aura faim dans un instant !',
  },
  {
    id: 'boire',
    numero: 4,
    consigne: 'Chocolat a soif. Touche-la !',
    cible: scene('chocolat'),
    suite: { cible: ui('eau'), consigne: 'Touche l’eau. Glou glou !' },
    fin: 'boire',
    attente: 'Chocolat vient de boire. Elle aura soif dans un instant !',
  },
  {
    id: 'nettoyer',
    numero: 5,
    consigne: 'La cabane a besoin d’un coup de balai. Touche-la !',
    cible: scene('cabane'),
    suite: { cible: ui('nettoyer'), consigne: 'Touche le balai. Adieu, l’odeur de vieux foin !' },
    fin: 'nettoyer',
  },
  {
    id: 'nid',
    numero: 6,
    consigne: 'Prépare le nid pour avoir des bébés.',
    cible: scene('nid'),
    suite: {
      cible: ui('preparerNid'),
      consigne: 'Touche Préparer, puis réussis le petit défi !',
    },
    fin: 'nid',
    attente: 'Le nid attend des cochons d’Inde contents. Un câlin, un repas ?',
  },
  {
    id: 'carnet',
    numero: 7,
    consigne: 'Un bébé ! Il entre dans ton carnet.',
    cible: ui('plus'),
    suite: { cible: ui('carnet'), consigne: 'Touche Carnet pour voir sa page.' },
    fin: 'carnet',
    /** Pendant les minutes de sieste au nid, avant la naissance. */
    attente: 'Bébés en route ! Les barres au-dessus d’eux montrent leurs besoins.',
  },
  {
    id: 'villageois',
    numero: 8,
    consigne: 'Quelqu’un veut adopter un cochon d’Inde. Touche-le !',
    cible: scene('villageois'),
    suite: { cible: ui('confier'), consigne: 'Choisis un cochon d’Inde à lui confier.' },
    fin: 'confier',
    attente: 'Un visiteur arrive bientôt…',
  },
  {
    id: 'achat',
    numero: 8,
    consigne: 'Des pièces ! Elles servent à améliorer ta ferme.',
    cible: ui('plus'),
    suite: {
      cible: scene('mangeoire'),
      consigne: 'La mangeoire : le foin à volonté, sans effort !',
    },
    fin: 'acheter',
    attente: 'Encore quelques pièces : un autre bébé à confier, et c’est bon !',
  },
]);

/** Nombre d'étapes affiché dans le compteur (« n/8 ») : `achat` fait partie de l'étape 8. */
export const NOMBRE_ETAPES_TUTO = Math.max(...ETAPES_TUTO.map((e) => e.numero));

/* ----------------------------------------------------------------------------
 * 2. Cartes « Nouveau ! »
 * ------------------------------------------------------------------------- */

export const NOUVEAUTES_IDS = [
  'envie',
  'cacheCache',
  'course',
  'cabane',
  'construire',
  'jardin',
  'potager',
  'verger',
  'copains',
  'perou',
  'neige',
  'volcan',
  'jungle',
  'espace',
] as const;
export type IdNouveau = (typeof NOUVEAUTES_IDS)[number];

/**
 * Quand une carte « Nouveau ! » est due (règle à écrire par gameplay dans `nouveautesAMontrer`).
 * Jamais pendant les premiers pas ; une seule fois par id (`ferme.tuto.vus`).
 * - `niveau` : niveau du joueur ≥ `niveau` ;
 * - `objet` : l'objet est posé dans la ferme (et le niveau atteint, s'il est donné) ;
 * - `envie` : un cochon d'Inde a une envie en ce moment ;
 * - `ami` : le joueur a son premier ami, OU il atteint `niveau` (la boîte aux lettres l'attend) ;
 * - `fatigue` : le bouton « Pérou » apparaît pour la première fois (cabane pleine). Il n'y a pas
 *   de maladie dans le jeu : partir au Pérou reste toujours un choix du joueur.
 */
export type DeclencheurNouveau =
  | { genre: 'niveau'; niveau: number }
  | { genre: 'envie' }
  | { genre: 'ami'; niveau: number }
  | { genre: 'fatigue' };

export interface CarteNouveau {
  id: IdNouveau;
  /** Titre de la carte (40 caractères au plus). */
  titre: string;
  /** Trois lignes très courtes (45 caractères au plus), numérotées par l'interface. */
  lignes: readonly [string, string, string];
  /** Bouton d'un seul mot (« Jouer », « Voir », « OK »). */
  bouton: string;
  declencheur: DeclencheurNouveau;
  /** Ce que le doigt montre après la carte (sans voile), ou null. */
  cible: CibleTuto | null;
  /**
   * Si la carte n'a pas encore été vue, elle s'affiche aussi quand le joueur lance ce jeu
   * (carte de règles avant la première partie). Seulement pour le cache-cache.
   */
  avantJeu?: true;
}

/** Dans l'ordre de priorité : si plusieurs sont dues, la première passe d'abord. */
export const NOUVEAUTES: readonly CarteNouveau[] = traduireListe([
  {
    id: 'envie',
    titre: 'Nouveau : les envies !',
    lignes: [
      'Une bulle au-dessus d’un cochon d’Inde ?',
      'C’est son envie : donne-lui ce plat.',
      'Bonheur et XP en bonus. Miam !',
    ],
    bouton: 'OK',
    declencheur: { genre: 'envie' },
    cible: scene('cochonEnvie'),
  },
  {
    id: 'cacheCache',
    titre: 'Nouveau : cache-cache !',
    lignes: ['Chocolat se cache.', 'Touche les cachettes.', 'Bloqué ? Une carotte !'],
    bouton: 'Jouer',
    declencheur: { genre: 'niveau', niveau: CACHE_CACHE.niveauDeblocage },
    cible: scene('chocolat'),
    avantJeu: true,
  },
  {
    id: 'course',
    titre: 'Nouveau : la course !',
    lignes: [
      'Touche l’arche de départ.',
      'Glisse pour changer de couloir.',
      'Touche pour sauter le foin.',
    ],
    bouton: 'Jouer',
    // L'arche est au coin des aventures dès le début (hors de l'enclos, PR #116) : la carte
    // vient juste après le tuto.
    declencheur: { genre: 'niveau', niveau: 1 },
    cible: scene('course'),
  },
  {
    id: 'cabane',
    // 19 décembre 2026 : la cabane ne grandit plus, c'est le terrain (maison en modules).
    titre: 'Nouveau : terrain plus grand !',
    lignes: [
      'Touche la cabane, puis Agrandir.',
      '4 places de plus, et de quoi construire !',
      'Plus de place, plus de bébés !',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: niveauAchat('cabane') },
    cible: scene('cabane'),
  },
  {
    id: 'construire',
    titre: 'Nouveau : construire !',
    lignes: [
      'Touche +, puis Construire.',
      'Cachettes et jouets : du confort !',
      'Appui long : bouge, range ou gagne des pièces',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: NIVEAU_CONSTRUIRE },
    cible: ui('plus'),
  },
  {
    id: 'jardin',
    titre: 'Nouveau : un jardin en plus !',
    lignes: [
      'Touche la pancarte du terrain.',
      'Choisis le côté de ta ferme.',
      '4 places et un 2e nid en prime !',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: niveauAchat('enclos') },
    cible: scene('terrain'),
  },
  {
    id: 'potager',
    titre: 'Nouveau : le potager !',
    lignes: [
      'Achète le terrain à la pancarte.',
      'Touche une parcelle pour planter.',
      'Reviens récolter quand c’est prêt.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: niveauAchat('potager') },
    cible: scene('terrain'),
  },
  {
    id: 'verger',
    titre: 'Nouveau : le verger !',
    lignes: [
      'Achète le terrain à la pancarte.',
      'Plante un arbre à fruits.',
      'Il pousse, puis donne des fruits.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: niveauAchat('verger') },
    cible: scene('terrain'),
  },
  {
    id: 'copains',
    titre: 'Nouveau : les copains !',
    lignes: [
      'Touche la boîte aux lettres.',
      'Ajoute un copain avec son pseudo.',
      'Envoie-lui un dessin ou un cadeau.',
    ],
    bouton: 'Voir',
    // Même niveau que le jardin des copains : la ferme s'ouvre aux copains.
    declencheur: { genre: 'ami', niveau: niveauAchat('enclos') },
    cible: scene('boite'),
  },
  {
    id: 'perou',
    titre: 'Nouveau : vacances au Pérou !',
    lignes: [
      'Cabane pleine ? Pas de panique.',
      'Un cochon d’Inde peut partir en vacances.',
      'C’est toi qui choisis. Carte postale !',
    ],
    bouton: 'OK',
    declencheur: { genre: 'fatigue' },
    cible: null,
  },
  {
    id: 'neige',
    titre: 'Nouveau : le Mont Givre !',
    lignes: [
      'La porte de glace est ouverte.',
      'Les Givre sont timides : suis leurs traces.',
      'Gagne leur confiance pour les adopter.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: NEIGE.niveauDeblocage },
    cible: scene('porteGlace'),
  },
  {
    id: 'volcan',
    titre: 'Nouveau : le Mont Braise !',
    lignes: [
      'Le portail du Volcan est ouvert.',
      'Suis les Braise de pierre en pierre.',
      'Mimou t’attend dans son petit cratère.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: VOLCAN.niveauDeblocage },
    cible: scene('portailVolcan'),
  },
  {
    id: 'jungle',
    titre: 'Nouveau : le Val Liane !',
    lignes: [
      'Le portail de la Jungle est ouvert.',
      'Trouve les Liane cachées dans les feuilles.',
      'Chocolat y cherche son pouvoir.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: JUNGLE.niveauDeblocage },
    cible: scene('portailJungle'),
  },
  {
    id: 'espace',
    titre: 'Nouveau : la Baie des Comètes !',
    lignes: [
      'Le portail de l’Espace est ouvert.',
      'Suis les Comète de planète en planète.',
      'Popcorn rêve d’y apprendre à voler.',
    ],
    bouton: 'Voir',
    declencheur: { genre: 'niveau', niveau: ESPACE.niveauDeblocage },
    cible: scene('portailEspace'),
  },
]);

/* ----------------------------------------------------------------------------
 * 3. Guide de Piquou
 * ------------------------------------------------------------------------- */

export const GUIDE_TUILES_IDS = [
  'soigner',
  'bebes',
  'villageois',
  'construire',
  'cacheCache',
  'course',
  'copains',
  'mondes',
] as const;
export type IdTuileGuide = (typeof GUIDE_TUILES_IDS)[number];

/** Une carte du guide : un titre court et 1 à 3 lignes (45 caractères au plus). */
export interface CarteGuide {
  titre: string;
  lignes: readonly string[];
}

export interface TuileGuide {
  id: IdTuileGuide;
  /** Nom de la tuile, un seul mot (« Cache-cache » compte pour un). */
  nom: string;
  /** Niveau qui débloque la tuile (sinon grisée, cadenas et « Niv. N »). */
  niveau: number;
  /** 2 ou 3 cartes courtes. */
  cartes: readonly CarteGuide[];
  /** Le bouton « Montre » ferme le guide et rejoue le doigt sur cette cible. */
  montre: CibleTuto;
}

/** La carte « Nouveau ! » d'un id, en carte du guide (mêmes textes). */
function depuisNouveau(id: IdNouveau, titre: string): CarteGuide {
  const carte = NOUVEAUTES.find((c) => c.id === id);
  if (!carte) throw new Error(`Carte « Nouveau ! » inconnue : ${id}`);
  return { titre, lignes: carte.lignes };
}

const niveauNouveau = (id: IdNouveau): number => {
  const d = NOUVEAUTES.find((c) => c.id === id)!.declencheur;
  return 'niveau' in d && d.niveau !== undefined ? d.niveau : 1;
};

/** Dans l'ordre de la grille (2 colonnes, rendu TUTO-5). */
export const GUIDE: readonly TuileGuide[] = traduireListe([
  {
    id: 'soigner',
    nom: 'Soigner',
    niveau: 1,
    cartes: [
      {
        titre: 'Manger et boire',
        lignes: [
          'Touche un cochon d’Inde.',
          'Choisis un repas ou l’eau.',
          'Les barres montrent ce qui manque.',
        ],
      },
      {
        titre: 'La cabane',
        lignes: ['Barre Cabane basse ? Touche la cabane.', 'Un coup de balai, et ça sent bon !'],
      },
      depuisNouveau('envie', 'Les envies'),
    ],
    montre: scene('popcorn'),
  },
  {
    id: 'bebes',
    nom: 'Bébés',
    niveau: 1,
    cartes: [
      {
        titre: 'Le nid',
        lignes: [
          'Touche le nid et réussis le défi.',
          'Deux copains contents y font la sieste.',
          'Quelques minutes plus tard : bébés !',
        ],
      },
      {
        titre: 'Le carnet',
        lignes: [
          'Chaque bébé remplit une page.',
          'Certains duos font des raretés.',
          'Le carnet est dans le menu +.',
        ],
      },
      depuisNouveau('perou', 'Le Pérou'),
    ],
    montre: scene('nid'),
  },
  {
    id: 'villageois',
    nom: 'Villageois',
    niveau: 1,
    cartes: [
      {
        titre: 'Confier',
        lignes: [
          'Un villageois attend à la barrière.',
          'Touche-le : il dit ce qu’il cherche.',
          'Confie-lui un cochon d’Inde. Des pièces !',
        ],
      },
      {
        titre: 'Les pièces',
        lignes: ['Les pièces améliorent la ferme.', 'Popcorn et Chocolat restent toujours.'],
      },
      {
        titre: 'Les niveaux',
        lignes: ['Chaque bonne action donne de l’XP.', 'Un niveau, une surprise à découvrir !'],
      },
    ],
    montre: scene('villageois'),
  },
  {
    id: 'construire',
    nom: 'Construire',
    niveau: niveauNouveau('construire'),
    cartes: [
      depuisNouveau('construire', 'Construire'),
      depuisNouveau('cabane', 'La cabane'),
      {
        titre: 'Les terrains',
        lignes: [
          'Une pancarte = un terrain à acheter.',
          'Chaque terrain donne un nid de plus.',
          'Potager et verger : plante et récolte !',
        ],
      },
    ],
    montre: ui('plus'),
  },
  {
    id: 'cacheCache',
    nom: 'Cache-cache',
    niveau: niveauNouveau('cacheCache'),
    cartes: [
      depuisNouveau('cacheCache', 'Les règles'),
      {
        titre: 'Les repères',
        lignes: [
          'Un ? : cachette pas encore fouillée.',
          'Une croix : vide, cherche ailleurs.',
          'Pas trouvée ? Rien de perdu, rejoue !',
        ],
      },
    ],
    montre: scene('chocolat'),
  },
  {
    id: 'course',
    nom: 'Course',
    niveau: niveauNouveau('course'),
    cartes: [
      depuisNouveau('course', 'Les règles'),
      {
        titre: 'Les bonus',
        lignes: [
          'Les pissenlits donnent de l’élan.',
          'Les tunnels aussi : fonce dedans !',
          'Même dernier, un petit prix t’attend.',
        ],
      },
    ],
    montre: scene('course'),
  },
  {
    id: 'copains',
    nom: 'Copains',
    niveau: niveauNouveau('copains'),
    cartes: [
      depuisNouveau('copains', 'Les copains'),
      {
        titre: 'Le Top',
        lignes: ['Le Top compare tes copains seulement.', 'Par niveau ou par pages du carnet.'],
      },
    ],
    montre: scene('boite'),
  },
  {
    id: 'mondes',
    nom: 'Mondes',
    niveau: niveauNouveau('neige'),
    cartes: [
      depuisNouveau('neige', 'Le Mont Givre'),
      {
        titre: 'Les mondes',
        lignes: [
          `Niveau ${VOLCAN.niveauDeblocage} : le Volcan. Mimou t’y attend.`,
          `Niveau ${JUNGLE.niveauDeblocage} : la Jungle. Chocolat t’y emmène.`,
          `Niveau ${ESPACE.niveauDeblocage} : l’Espace. Popcorn veut voler !`,
        ],
      },
    ],
    montre: scene('porteGlace'),
  },
]);

/* ----------------------------------------------------------------------------
 * Réglages et textes autour du tuto
 * ------------------------------------------------------------------------- */

export const TUTO = {
  /** Étape `camera` : le bouton « OK » apparaît après ce temps si la caméra n'a pas bougé. */
  cameraOkApresMs: 8000,
  /** Après une carte « Nouveau ! », le doigt montre l'objet pendant ce temps (sans voile). */
  doigtNouveauMs: 4000,
  /** Écart minimal entre deux cartes « Nouveau ! » (si plusieurs sont dues d'un coup). */
  ecartNouveautesMs: 45_000,
  /** Le doigt du bouton « Montre » du guide reste ce temps sur la cible. */
  doigtGuideMs: 4000,
} as const;

export const TEXTES_TUTO = traduire({
  /** Carte de bienvenue (nouvelle ferme, rendu TUTO-1). */
  bienvenue: {
    titre: 'Bienvenue à la ferme !',
    texte: 'Salut, moi c’est Piquou ! Popcorn et Chocolat comptent sur toi.',
    go: 'Go',
    passer: 'Passer',
  },
  /** Proposition unique aux fermes existantes (sans champ `tuto`). */
  proposition: {
    texte: 'Un petit tour du jeu ? Piquou a des astuces toutes neuves !',
    go: 'Go',
    non: 'Non',
    /** Après « Non » : où retrouver le tuto. */
    plusTard: 'D’accord ! Le guide t’attend : touche-moi, puis Guide.',
  },
  bandeau: {
    /** Compteur ({n} = numéro de l'étape, {total} = NOMBRE_ETAPES_TUTO). */
    compteur: '{n}/{total}',
    passer: 'Passer',
    /** Nom accessible du bandeau (30 caractères au plus). */
    nom: 'Premiers pas avec Piquou',
  },
  /** Fin des premiers pas (`fini`). */
  fin: 'Tu sais tout pour commencer. Touche-moi si tu as une question !',
  /** Après « Passer » pendant les premiers pas. */
  passe: 'Pas de souci ! Le guide est là si besoin : touche-moi.',
  /** Le doigt (nom accessible, 30 caractères au plus). */
  doigt: 'Touche ici',
  nouveau: {
    /** Croix de la carte (nom accessible). */
    fermer: 'Fermer',
  },
  guide: {
    /** Bouton de la carte plein écran de Piquou. */
    bouton: 'Guide',
    titre: 'Le guide de Piquou',
    montre: 'Montre',
    /** Lien en bas du guide (pas un bouton d'action : il remet les premiers pas à l'étape 1). */
    revoir: 'Revoir le tuto',
    /** Tuile verrouillée ({n} = niveau). */
    cadenas: 'Niv. {n}',
    /** Nom accessible d'une tuile verrouillée ({nom} = tuile, {n} = niveau). */
    verrouillee: '{nom} : niveau {n}',
    /** Toucher une tuile verrouillée. */
    pasEncore: 'Patience ! Ça s’ouvre au niveau {n}.',
    fermer: 'Fermer',
    retour: 'Retour',
  },
  /** Entrée des Réglages qui rouvre le tuto. */
  reglages: 'Tuto',
});
