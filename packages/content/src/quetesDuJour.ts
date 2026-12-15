/**
 * Quêtes du jour (fil « Ajouter les niveaux 6 à 10 et les quêtes du jour », 15 décembre 2026).
 *
 * But : donner un petit objectif chaque jour, pour revenir à la ferme (game-design §10.2).
 * - Elles arrivent quand les 5 quêtes « premiers pas » sont faites : on ne mélange pas deux
 *   listes de quêtes pour un tout nouveau joueur.
 * - Chaque jour (minuit à l'heure de `fuseau`), Piquou tire 3 quêtes différentes parmi celles
 *   qui ont du sens pour la ferme (`condition`) : pas de « nourris » quand la mangeoire nourrit
 *   tout le monde, pas d'envie avant… jamais rien d'impossible.
 * - Une quête finie donne ses pièces et `xp` quand on touche « Ma récompense ! » sur la carte de
 *   Piquou. Les 3 récompenses prises : un petit bonus (`bonus`).
 * - Jamais de punition : une quête pas finie disparaît à minuit, c'est tout ; une quête finie
 *   mais pas prise est payée d'office. Le jour suivant en apporte 3 nouvelles.
 */

/** Ce qui fait avancer une quête du jour (compté par game-core). */
export type ObjectifQueteDuJour =
  | 'nourrir'
  | 'calin'
  | 'nettoyer'
  | 'preparerNid'
  | 'voirNaissance'
  | 'confierVillageois'
  | 'satisfaireEnvie';

/**
 * Quand une quête peut être tirée (lu par game-core dans la ferme).
 * - `sansMangeoire` : la mangeoire n'est pas achetée (on nourrit encore à la main).
 * - `toujours` : aucune condition.
 */
export type ConditionQueteDuJour = 'toujours' | 'sansMangeoire';

export type QueteDuJourId =
  'repas' | 'calins' | 'menage' | 'nid' | 'bebe' | 'villageois' | 'envies';

export interface QueteDuJour {
  id: QueteDuJourId;
  objectif: ObjectifQueteDuJour;
  /** Nombre de fois à faire dans la journée. */
  nombre: number;
  /** Récompense en pièces. */
  pieces: number;
  condition: ConditionQueteDuJour;
  /** Consigne sur la carte de Piquou (60 caractères au plus, une ligne sur téléphone). */
  consigne: string;
}

/**
 * Les quêtes possibles. Visées : 10 à 20 minutes de jeu pour les 3 (estimation, pas encore
 * mesurée par le simulateur).
 */
export const QUETES_DU_JOUR: readonly QueteDuJour[] = [
  {
    id: 'repas',
    objectif: 'nourrir',
    nombre: 5,
    pieces: 15,
    condition: 'sansMangeoire',
    consigne: 'Sers 5 repas à tes cochons d’Inde.',
  },
  {
    id: 'calins',
    objectif: 'calin',
    nombre: 3,
    pieces: 15,
    condition: 'toujours',
    consigne: 'Fais 3 câlins. Ils adorent ça !',
  },
  {
    id: 'menage',
    objectif: 'nettoyer',
    nombre: 1,
    pieces: 15,
    condition: 'toujours',
    consigne: 'Fais le ménage de la cabane.',
  },
  {
    id: 'nid',
    objectif: 'preparerNid',
    nombre: 1,
    pieces: 20,
    condition: 'toujours',
    consigne: 'Prépare un nid douillet.',
  },
  {
    id: 'bebe',
    objectif: 'voirNaissance',
    nombre: 1,
    pieces: 25,
    condition: 'toujours',
    consigne: 'Accueille un bébé à la ferme.',
  },
  {
    id: 'villageois',
    objectif: 'confierVillageois',
    nombre: 2,
    pieces: 30,
    condition: 'toujours',
    consigne: 'Confie 2 cochons d’Inde aux villageois.',
  },
  {
    id: 'envies',
    objectif: 'satisfaireEnvie',
    nombre: 2,
    pieces: 25,
    condition: 'toujours',
    consigne: 'Réalise 2 envies de cochons d’Inde.',
  },
];

export const REGLES_QUETES_DU_JOUR = {
  /** Quêtes tirées chaque jour (toutes différentes). */
  parJour: 3,
  /** XP de chaque quête du jour (une quête « premiers pas » en donne 15). */
  xp: 10,
  /**
   * Bonus quand les 3 récompenses du jour sont prises : des pièces, de l'XP et un champignon
   * exotique (la nourriture rare préférée ; ce cadeau peut dépasser le stock maximal).
   */
  bonus: { pieces: 30, xp: 20, champignons: 1 },
  /**
   * Fuseau du changement de jour (minuit). La famille et ses copains jouent en Suisse : un seul
   * fuseau pour tous, et le serveur comme le jeu tombent d'accord sur « aujourd'hui ».
   */
  fuseau: 'Europe/Zurich',
} as const;
