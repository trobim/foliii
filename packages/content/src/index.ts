/**
 * Contenu du jeu : toutes les données chiffrées vivent ici, jamais ailleurs.
 * Les noms des héros viennent du fils de Fabio : ne jamais les renommer.
 */

export type MondeId = 'neige' | 'volcan' | 'espace' | 'jungle';

export interface Heros {
  id: string;
  nom: string;
  monde: MondeId;
  pouvoir: string;
  /** Couleurs du pelage pour le modèle low-poly (hexadécimal). */
  couleurs: { pelage: string; taches: string };
}

export const HEROS: readonly Heros[] = [
  {
    id: 'mimou',
    nom: 'Mimou',
    monde: 'volcan',
    pouvoir: 'feu',
    couleurs: { pelage: '#d9893b', taches: '#fff4e0' },
  },
  {
    id: 'poupi',
    nom: 'Poupi',
    monde: 'neige',
    pouvoir: 'glace',
    couleurs: { pelage: '#f4f1ea', taches: '#8a5a3c' },
  },
  {
    id: 'popcorn',
    nom: 'Popcorn',
    monde: 'espace',
    pouvoir: 'vol',
    couleurs: { pelage: '#f2d9a6', taches: '#ffffff' },
  },
  {
    id: 'chocolat',
    nom: 'Chocolat',
    monde: 'jungle',
    pouvoir: 'nature',
    couleurs: { pelage: '#5b3a24', taches: '#c49a6c' },
  },
];

export type NourritureId = 'foin' | 'legumes' | 'granules' | 'champignons-exotiques';

export interface Nourriture {
  id: NourritureId;
  nom: string;
  /** Points de faim rendus (sur 100). */
  rassasie: number;
  /** Bonus de bonheur (sur 100). */
  bonheur: number;
}

export const NOURRITURES: readonly Nourriture[] = [
  { id: 'foin', nom: 'Foin', rassasie: 25, bonheur: 5 },
  { id: 'legumes', nom: 'Légumes', rassasie: 20, bonheur: 10 },
  { id: 'granules', nom: 'Granulés', rassasie: 30, bonheur: 3 },
  { id: 'champignons-exotiques', nom: 'Champignons exotiques', rassasie: 15, bonheur: 40 },
];

/** Réglages du temps qui passe. */
export const TEMPS = {
  /** Points de faim perdus par heure. */
  faimParHeure: 6,
  /** Le temps hors-jeu est plafonné : la ferme ne s'effondre pas pendant les vacances. */
  plafondHeures: 8,
  /** En dessous de ce niveau de faim, le cochon d'Inde n'est plus content. */
  seuilFaim: 30,
} as const;
