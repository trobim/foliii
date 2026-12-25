/**
 * La maison en modules (décisions de Fabio, 19 décembre 2026 ; docs/game-design.md, section 9.1).
 *
 * Règle pour un enfant : « Au début, tu as une petite cabane. Colle-lui des pièces comme des
 * briques : une chambre pour dormir, une cuisine pour manger, une salle de jeu. Plus de place
 * par terre ? Construis un étage, jusqu'à 3 ! »
 *
 * - La cabane de base est un module 2 × 2 (CABANE_PAR_NIVEAU, placement.ts), porte ronde devant,
 *   toit plat. Elle ne change plus de taille : ce sont les achats « Agrandir le terrain » (ACHATS
 *   `cabane`, `cabaneEtage`, `cabaneManoir`) qui agrandissent la ferme, et donc la place au sol.
 * - Les modules 2 × 2 se collent côte à côte (étage 1) ou se posent pile sur un module de l'étage
 *   du dessous (étages 2 et 3). Les tunnels (1 × 1) restent au sol et relient une pièce écartée.
 * - Tout doit être relié à la cabane, par un côté. Rien ne se perd : ranger un module rend son prix.
 *
 * Repère : celui des poses (placement.ts). Un module est repéré par son coin aux plus petits i, j.
 * La règle vit dans packages/game-core (voir les critères d'acceptation de la section 9.1).
 */
import { traduire, traduireListe } from '@foliii/langues';

/** Les sortes de modules. Trois pièces (dormir, manger, jouer) et le tunnel. */
export type SorteModule = 'dormir' | 'manger' | 'jouer' | 'tunnel';

/** Dans l'ordre du tiroir « Construire ». */
export const SORTES_MODULES = [
  'dormir',
  'manger',
  'jouer',
  'tunnel',
] as const satisfies readonly SorteModule[];

/** Un étage de la maison : 1 = rez-de-chaussée (celui de la cabane de base). */
export type EtageMaison = 1 | 2 | 3;

/** Places en plus pour chaque chambre (module « dormir »), à n'importe quel étage. */
export const PLACES_PAR_DORMIR = 2;

export type EffetModule =
  | {
      /** La maison accueille plus de cochons d'Inde (comme l'effet `places` des achats). */
      genre: 'places';
      placesEnPlus: number;
    }
  | {
      /**
       * Comme les constructions J6 (EffetAchat `confort`) : ces points s'ajoutent au confort de
       * la ferme, et le total reste plafonné à CONFORT.max (marche.ts). Chaque module compte.
       */
      genre: 'confort';
      points: number;
    }
  | {
      /** Un lieu de repas : les cochons d'Inde viennent y manger (rien de plus en v1). */
      genre: 'repas';
    }
  | {
      /** Un passage : les cochons d'Inde le traversent pour aller d'une pièce à l'autre. */
      genre: 'passage';
    };

export interface ModeleModule {
  sorte: SorteModule;
  /** Nom court (30 caractères au plus). */
  nom: string;
  /** Emprise au sol, en cases (2 × 2 pour les pièces, 1 × 1 pour le tunnel). */
  taille: { largeur: number; profondeur: number };
  /** Prix en pièces (rendu en entier quand on range le module). */
  prix: number;
  /** Niveau du joueur qui débloque cette sorte. */
  niveau: number;
  effet: EffetModule;
  /** Seulement au sol (étage 1), et ne porte rien au-dessus : le tunnel. */
  solSeulement?: true;
  /** Pitch de la carte du tiroir (70 caractères au plus). */
  pitch: string;
  /** Message de Piquou après la pose (70 caractères au plus). */
  pose: string;
  /** Consigne visuelle (formes en code, look « jouet en feutrine », skill style-foliii). */
  visuel: { couleurs: readonly string[]; description: string };
}

/**
 * Les modules, dans l'ordre du tiroir. Chiffres réglés au simulateur (tools/simulateur/marche.ts,
 * 19 décembre 2026) : la 1re chambre arrive vers 64 min de jeu, au niveau 3 (25 % : 49 min).
 */
export const MODULES_MAISON: readonly ModeleModule[] = traduireListe([
  {
    sorte: 'dormir',
    nom: 'Chambre',
    taille: { largeur: 2, profondeur: 2 },
    prix: 100,
    niveau: 2,
    effet: { genre: 'places', placesEnPlus: PLACES_PAR_DORMIR },
    pitch: 'Deux lits de paille : 2 places de plus pour la bande !',
    pose: 'Chambre posée ! Deux lits de paille tout neufs. Bonne sieste !',
    visuel: {
      couleurs: ['#c9b3e6', '#e8c77a', '#d19c60', '#8a5a3c'],
      description:
        'Boîte carrée en bois feutré, sol lilas, deux lits de paille ronds, toit plat épais au bord brun.',
    },
  },
  {
    sorte: 'manger',
    nom: 'Cuisine',
    taille: { largeur: 2, profondeur: 2 },
    prix: 80,
    niveau: 2,
    effet: { genre: 'repas' },
    pitch: 'Râtelier, biberon, gamelle : le resto préféré des cochons d’Inde.',
    pose: 'Cuisine posée ! À table, le foin est servi',
    visuel: {
      couleurs: ['#f6e3a1', '#9dc44d', '#7fb6f5', '#d9734a'],
      description:
        'Boîte carrée en bois feutré, sol jaune beurre, râtelier de foin, biberon bleu, gamelle terracotta.',
    },
  },
  {
    sorte: 'jouer',
    nom: 'Salle de jeu',
    taille: { largeur: 2, profondeur: 2 },
    prix: 120,
    niveau: 4,
    effet: { genre: 'confort', points: 10 },
    pitch: 'Balles, bûche et jouets à ronger : la ferme plus douillette.',
    pose: 'Salle de jeu posée ! Attention, ça va rouler dans tous les sens',
    visuel: {
      couleurs: ['#a8e0c8', '#f08a7a', '#f6c445', '#9a6a3c'],
      description:
        'Boîte carrée en bois feutré, sol menthe, balles colorées, petite bûche, jouets à ronger.',
    },
  },
  {
    sorte: 'tunnel',
    nom: 'Tunnel',
    taille: { largeur: 1, profondeur: 1 },
    prix: 20,
    niveau: 3,
    effet: { genre: 'passage' },
    solSeulement: true,
    pitch: 'Un tube tout doux pour relier un module un peu plus loin.',
    pose: 'Tunnel posé ! Zoum, on traverse sans freiner',
    visuel: {
      couleurs: ['#c3a8e0', '#faf0d8'],
      description:
        'Tube de feutrine lilas sur une case, ouvert aux deux bouts, coutures crème, suit les voisins.',
    },
  },
]);

/** Le modèle d'une sorte de module (erreur si elle n'existe pas). */
export function modeleModule(sorte: SorteModule): ModeleModule {
  const m = MODULES_MAISON.find((x) => x.sorte === sorte);
  if (!m) throw new Error(`Module inconnu : ${sorte}`);
  return m;
}

/**
 * Place au sol de la maison (règle de Fabio : « il faut garder de la place dans l'enclos ») : la
 * cabane de base + les modules de l'étage 1 + les tunnels, en cases, au plus environ 12 % de la
 * ferme de la cabane (sans les extensions). Clé : côté de la ferme (`tailleGrille`, 8 à 14).
 * 8 → cabane + 1 module ; 10 → + 2 ; 12 → + 3 ; 14 → + 5 (ou + 4 et 4 tunnels).
 */
export const EMPRISE_SOL_PAR_TAILLE: Readonly<Record<number, number>> = {
  8: 8,
  10: 12,
  12: 16,
  14: 24,
};

/** Tunnels au plus dans toute la maison (ils comptent aussi dans la place au sol). */
export const TUNNELS_MAX = 4;

/**
 * Les étages : 3 au plus. Un étage s'ouvre au niveau du joueur indiqué (l'étage 1 est là dès le
 * début). Un module d'étage n se pose pile sur un module (ou la cabane) d'étage n − 1.
 */
export const ETAGES_MAISON = {
  max: 3,
  niveau: { 1: 1, 2: 6, 3: 8 },
} as const satisfies { max: EtageMaison; niveau: Record<EtageMaison, number> };

/**
 * Textes de la maison (ton 10-13 ans, 70 caractères au plus, boutons de 30 au plus).
 * Modèles : {n} = un nombre (pièces, niveau), {etage} = numéro d'étage, {nom} = nom du module.
 * Attention : « pièce » veut dire à la fois la salle et la monnaie. Les phrases de prix parlent
 * de pièces (monnaie) ; pour les salles, on dit leur nom (chambre, cuisine...) ou « module ».
 */
export const TEXTES_MAISON = traduire({
  /** Menu de la cabane et mode construction. */
  menu: {
    /** Entrée du menu de la cabane : ouvre le tiroir des sortes. */
    construire: 'Construire',
    /** Nom du bouton caché (clavier) qui ouvre la construction depuis le groupe de la cabane. */
    construireMaison: 'Construire la maison',
    /** Titre du tiroir. */
    tiroir: 'Que veux-tu construire ?',
    /** Bouton d'étage (vue découverte). */
    etage: 'Étage {etage}',
    /** Revenir à la vue de toute la maison, toits posés. */
    toutVoir: 'Tout voir',
    /** Carte d'une sorte verrouillée. */
    cadenas: 'Niveau {n}',
    /** Carte d'une sorte quand un module offert attend (anciens joueurs). */
    offert: 'Offert',
    /** Mode construction : poser le fantôme, annuler, ranger un module touché. */
    poser: 'Poser',
    annuler: 'Annuler',
    ranger: 'Ranger',
    /** Nom accessible du fantôme de pose. */
    fantome: '{nom} à poser, étage {etage}',
    /** Nom accessible d'un module posé dans la scène. */
    module: '{nom}, étage {etage}',
    /** Aide courte au début du mode construction (une fois). */
    astuce: 'Glisse le module sur une case verte, puis touche Poser.',
  },
  /** Refus doux : la raison, toujours, et une façon de s'en sortir. */
  refus: {
    /** Place au sol pleine, et l'étage suivant est déjà ouvert. */
    solPlein: 'Plus de place par terre : construis un étage !',
    /** Place au sol pleine, étage pas encore ouvert, mais le terrain peut encore grandir. */
    solPleinTerrain: 'Plus de place par terre : agrandis d’abord le terrain !',
    /** Place au sol pleine, terrain au plus grand, étage pas encore ouvert. {n} = son niveau. */
    solPleinNiveau: 'Plus de place par terre. Au niveau {n}, tu pourras monter !',
    pasAssez: 'Il manque {n} pièces. Un villageois va bien passer !',
    niveauRequis: 'Ça se débloque au niveau {n}. Patience, ça pousse !',
    etageVerrouille: 'L’étage {etage} s’ouvre au niveau {n}. Encore un effort !',
    etageMax: 'Trois étages, c’est le maximum. Plus haut, ça donne le vertige !',
    horsFerme: 'Ça dépasse de la ferme ! Rapproche-le un peu.',
    casePrise: 'Quelque chose est déjà là. Essaie une case verte !',
    porte: 'Pas devant la porte : il faut bien pouvoir rentrer !',
    bloque: 'Les cochons d’Inde ne pourraient plus passer par là !',
    pasColle: 'Ça doit toucher la maison. Colle-le contre un mur !',
    pasDeSupport: 'Il faut un module juste en dessous pour le porter !',
    tunnelEnHaut: 'Les tunnels restent par terre. Pas de tunnel volant !',
    tunnelsMax: 'Quatre tunnels, c’est le maximum. Sinon, c’est un labyrinthe !',
    /** Retirer un module qui en porte un autre. */
    porteUnEtage: 'Il porte un étage ! Range d’abord ce qu’il y a au-dessus.',
    /** Retirer un module qui couperait la liaison d'un autre. */
    couperait: 'Sans lui, un bout de la maison serait coupé du reste !',
    /** On ne range pas la cabane de base. */
    cabaneBase: 'La cabane de base reste toujours là. C’est le cœur de la maison !',
    /** Déplacer ou tourner la maison entière là où elle ne tient pas. */
    deplacer: 'Toute la maison ne tient pas là. Essaie un peu plus loin !',
    dejaRange: 'Ce module est déjà rangé !',
  },
  /** Messages après une action réussie (la pose : `MODULES_MAISON[].pose`). */
  messages: {
    /** Après « Ranger ». {n} = pièces rendues (0 pour un module offert : `rangeOffert`). */
    range: 'Rangé ! {n} pièces rendues, rien ne se perd.',
    rangeOffert: 'Rangé ! Tu pourras le reposer gratuitement.',
    /** À l'arrivée d'un ancien joueur : modules offerts (un par terrain déjà agrandi). */
    offerts: 'Nouveau ! Ta maison se construit en modules. {n} offerts !',
    offertUn: 'Nouveau ! Ta maison se construit en modules. Un offert !',
    /** Piquou, au niveau qui ouvre un étage (en plus de l'annonce du niveau). */
    etageOuvert: 'Ta maison peut monter : l’étage {etage} est ouvert !',
  },
});
