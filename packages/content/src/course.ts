/* ============================================================================
 * Mini-jeu « La course » (choix du fils de Fabio : une course de cochons d'Inde dans des tunnels).
 * Règle pour un enfant : « Popcorn court tout seul. Glisse le doigt pour changer de couloir,
 * touche l'écran pour sauter les bottes de foin. Les pissenlits et les tunnels donnent de l'élan ! »
 * Partie de moins d'une minute, un seul doigt. On ne perd jamais vraiment : même 4e, on gagne
 * un petit quelque chose, et on peut rejouer tout de suite.
 * Ton 10-13 ans, boutons en un seul mot (règle de Fabio), pas d'émoji système.
 * ========================================================================== */

/** Ce qu'on croise sur la piste. */
export type ObstacleCourseId = 'foin' | 'tunnel' | 'pissenlit';

/**
 * Réglages chiffrés de la course (le mini-jeu et game-core les lisent ici, jamais ailleurs).
 * Distances en cases de la ferme (un cochon d'Inde fait environ 1,6 case de long), temps en secondes.
 */
export const COURSE = {
  /** Nombre de couloirs (le joueur part au milieu). */
  couloirs: 3,
  /** Longueur de la piste, du départ à l'arrivée. */
  longueur: 150,
  /** Zone sans obstacle au départ et avant l'arrivée. */
  margeDepart: 14,
  margeArrivee: 8,
  /** Écart entre deux rangées d'obstacles (tiré entre min et max avec la graine). */
  ecartMin: 7,
  ecartMax: 11,
  /** Chance qu'une rangée porte aussi un pissenlit dans un autre couloir. */
  chancePissenlit: 0.55,
  /** Chance qu'une rangée soit un tunnel plutôt qu'une botte de foin. */
  chanceTunnel: 0.3,
  /** Chance qu'une rangée de foin ait une 2e botte (un couloir reste toujours libre). */
  chanceDeuxiemeFoin: 0.35,
  /** Le pissenlit d'une rangée est un peu plus loin qu'elle. */
  ecartPissenlit: 3,
  /** Avance du rival le plus lent au départ (il part devant Popcorn, dans son couloir). */
  avanceRivalLent: 3,
  /** Vitesse (radians par seconde) de la variation douce des rivaux. */
  frequenceVariation: 0.6,
  /** Distance sous laquelle deux coureurs ne partagent pas un couloir (les rivaux s'écartent). */
  ecartCoureurs: 2.2,
  /** Vitesse de Popcorn sans élan. */
  vitesseJoueur: 4.2,
  /** Vitesse des trois autres coureurs (ils évitent tout seuls les obstacles). */
  vitessesRivaux: [3.95, 4.4, 4.75],
  /**
   * Petite variation de vitesse des rivaux (± fraction), qui change doucement au fil de la piste :
   * la course reste disputée.
   */
  variationRivaux: 0.06,
  /** Élan d'un pissenlit : vitesse en plus, pendant combien de temps. */
  elanPissenlit: { vitesse: 2.2, duree: 1.6 },
  /** Élan d'un tunnel traversé (on glisse dedans). */
  elanTunnel: { vitesse: 1.6, duree: 1.2 },
  /** Botte de foin pas sautée : Popcorn ralentit (fraction de sa vitesse) le temps de repartir. */
  trebuche: { vitesse: 0.35, duree: 0.9 },
  /** Saut : durée en l'air et hauteur (cases). */
  saut: { duree: 0.62, hauteur: 0.9 },
  /** Changement de couloir : durée du glissé (s). */
  changementCouloir: 0.18,
  /** Demi-longueur de contact avec un obstacle (cases), le long de la piste. */
  contact: 0.7,
  /** Glissé minimal (fraction de la largeur de l'écran) pour changer de couloir. */
  glisseMin: 0.06,
  /** Démonstration au lancement (s) : Popcorn court seul, une main montre les gestes. */
  demo: 3,
  /** Récompense par place (1er, 2e, 3e, 4e) : pièces et XP. */
  recompenses: [
    { pieces: 8, xp: 8 },
    { pieces: 5, xp: 5 },
    { pieces: 3, xp: 3 },
    { pieces: 2, xp: 2 },
  ],
  /**
   * Courses récompensées par jour ; après, on court pour le plaisir (et pour battre sa meilleure
   * place). Le jour se compte à l'heure de Zurich, comme les copains (minuit là-bas).
   */
  coursesPayeesParJour: 3,
  fuseau: 'Europe/Zurich',
} as const;

/** Textes de la course (courts, ton 10-13 ans). {n} : un nombre, {place} : « 1er », « 2e »… */
export const TEXTES_COURSE = {
  /** Nom de l'arche de départ (carte au toucher, placement). */
  nom: 'Course',
  /** Bouton de la carte. */
  courir: 'Courir',
  /** Ligne sous le bouton. */
  meilleur: 'Meilleur : {place}',
  jamais: 'Pas encore couru',
  /** Courses encore récompensées aujourd'hui. */
  restantes: 'Prix du jour : {n} sur {max}',
  plusDePrix: 'Pour le plaisir (prix demain)',
  /** Démonstration. */
  demoGlisse: 'Glisse',
  demoSaute: 'Touche',
  partez: 'Partez !',
  /** Places. */
  places: ['1er', '2e', '3e', '4e'],
  /** Fin de course, par place. */
  fin: [
    'Popcorn gagne ! Quelle fusée !',
    '2e ! Presque, la prochaine est pour toi.',
    '3e ! Les pissenlits donnent de l’élan.',
    '4e… Popcorn a surtout admiré le paysage.',
  ],
  gain: '+{a} pièces, +{b} XP',
  sansGain: 'Prix du jour déjà gagnés',
  rejouer: 'Rejouer',
  ferme: 'Ferme',
  /** Bouton discret pendant la course. */
  quitter: 'Quitter',
  /** Lecteur d'écran. */
  aideGestes: 'Glisse à gauche ou à droite pour changer de couloir, touche pour sauter.',
  /** Message de Piquou quand la course a rapporté. */
  piquouGain: 'Bravo pour la course ! +{n} pièces.',
} as const;
