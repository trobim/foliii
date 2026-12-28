/* ============================================================================
 * Mini-jeu « La course » (choix du fils de Fabio : une course de cochons d'Inde dans des tunnels).
 * Règle pour un enfant : « Popcorn court tout seul. Glisse le doigt pour changer de couloir,
 * touche l'écran pour sauter les bottes de foin. Les pissenlits et les tunnels donnent de l'élan ! »
 * Course plus corsée (demande de Fabio, 25 décembre 2026) : il faut être assez HAUT au-dessus de la
 * botte (sauter trop tôt ou trop tard ne suffit plus), la heurter coûte cher (culbute, élan perdu),
 * certaines rangées barrent toute la piste, et tout accélère jusqu'à l'arrivée.
 * Partie de moins d'une minute, un seul doigt. On ne perd jamais vraiment : même 4e, on gagne
 * un petit quelque chose, et on peut rejouer tout de suite.
 * Ton 10-13 ans, boutons en un seul mot (règle de Fabio), pas d'émoji système.
 * ========================================================================== */
import { traduire } from '@foliii/langues';

/** Ce qu'on croise sur la piste. */
export type ObstacleCourseId = 'foin' | 'tunnel' | 'pissenlit' | 'glacon';

/** Les réglages d'une course à couloirs (« La course », et la glissade de Poupi au Mont Givre). */
export interface ReglageCourse {
  couloirs: number;
  longueur: number;
  margeDepart: number;
  margeArrivee: number;
  ecartMin: number;
  ecartMax: number;
  resserrement: number;
  chancePissenlit: number;
  chanceTunnel: number;
  chanceDeuxiemeFoin: number;
  chanceBarrage: number;
  /** Chance qu'une rangée soit de glaçons qui pendent (0 : jamais) : on ne les saute pas. */
  chanceGlacon: number;
  /** Chance qu'une rangée de glaçons ne ferme qu'un seul couloir (sinon deux). */
  chanceGlaconSeul: number;
  /** À cette distance d'un glaçon, un rival change de couloir. */
  regardRival: number;
  ecartPissenlit: number;
  avanceRivalLent: number;
  frequenceVariation: number;
  ecartCoureurs: number;
  acceleration: number;
  vitesseJoueur: number;
  vitessesRivaux: readonly number[];
  variationRivaux: number;
  elanPissenlit: { readonly vitesse: number; readonly duree: number };
  elanTunnel: { readonly vitesse: number; readonly duree: number };
  trebuche: { readonly vitesse: number; readonly duree: number };
  saut: { readonly duree: number; readonly hauteur: number };
  hauteurFoin: number;
  contactFoin: number;
  sautAnnulable: number;
  changementCouloir: number;
  contact: number;
  glisseMin: number;
  demo: number;
}

/**
 * Réglages chiffrés de la course (le mini-jeu et game-core les lisent ici, jamais ailleurs).
 * Distances en cases de la ferme (un cochon d'Inde fait environ 1,6 case de long), temps en secondes.
 */
export const COURSE = {
  /** Nombre de couloirs (le joueur part au milieu). */
  couloirs: 3,
  /** Longueur de la piste, du départ à l'arrivée. */
  longueur: 180,
  /** Zone sans obstacle au départ et avant l'arrivée. */
  margeDepart: 14,
  margeArrivee: 8,
  /** Écart entre deux rangées d'obstacles (tiré entre min et max avec la graine). */
  ecartMin: 7,
  ecartMax: 10,
  /** Les rangées se resserrent peu à peu : écart en moins (fraction) à l'arrivée. */
  resserrement: 0.2,
  /** Chance qu'une rangée porte aussi un pissenlit dans un autre couloir. */
  chancePissenlit: 0.55,
  /** Chance qu'une rangée soit un tunnel plutôt qu'une botte de foin. */
  chanceTunnel: 0.22,
  /** Chance qu'une rangée de foin ait une 2e botte (il reste un couloir libre). */
  chanceDeuxiemeFoin: 0.6,
  /** Chance qu'une rangée à deux bottes en ait une 3e : toute la piste est barrée, il faut sauter. */
  chanceBarrage: 0.4,
  /** Pas de glaçons sur la piste de la ferme (seulement dans la glissade de Poupi). */
  chanceGlacon: 0,
  chanceGlaconSeul: 0,
  regardRival: 0,
  /** Le pissenlit d'une rangée est un peu plus loin qu'elle. */
  ecartPissenlit: 3,
  /** Avance du rival le plus lent au départ (il part devant Popcorn, dans son couloir). */
  avanceRivalLent: 3,
  /** Vitesse (radians par seconde) de la variation douce des rivaux. */
  frequenceVariation: 0.6,
  /** Distance sous laquelle deux coureurs ne partagent pas un couloir (les rivaux s'écartent). */
  ecartCoureurs: 2.2,
  /** Tout le monde accélère au fil de la piste : vitesse en plus (fraction) à l'arrivée. */
  acceleration: 0.2,
  /** Vitesse de Popcorn sans élan. */
  vitesseJoueur: 4.5,
  /** Vitesse des trois autres coureurs (ils évitent tout seuls les obstacles). */
  vitessesRivaux: [4.3, 4.8, 5.1],
  /**
   * Petite variation de vitesse des rivaux (± fraction), qui change doucement au fil de la piste :
   * la course reste disputée.
   */
  variationRivaux: 0.06,
  /** Élan d'un pissenlit : vitesse en plus, pendant combien de temps. */
  elanPissenlit: { vitesse: 1.8, duree: 1.6 },
  /** Élan d'un tunnel traversé (on glisse dedans). */
  elanTunnel: { vitesse: 1.6, duree: 1.2 },
  /**
   * Botte de foin heurtée : Popcorn fait la culbute. Il perd son élan, n'avance presque plus
   * (fraction de sa vitesse) et ne peut pas sauter le temps de se relever.
   */
  trebuche: { vitesse: 0.15, duree: 1.5 },
  /** Saut : durée en l'air et hauteur (cases). */
  saut: { duree: 0.62, hauteur: 1.1 },
  /** Hauteur à avoir au-dessus d'une botte pour ne pas la heurter (cases). */
  hauteurFoin: 0.5,
  /** Demi-longueur de contact avec une botte de foin (cases) : il faut être haut tout du long. */
  contactFoin: 0.4,
  /** Un glissé commence par un toucher : le petit saut parti est annulé s'il a moins de (s). */
  sautAnnulable: 0.15,
  /** Changement de couloir : durée du glissé (s). */
  changementCouloir: 0.18,
  /** Demi-longueur de contact avec un tunnel ou un pissenlit (cases), le long de la piste. */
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
export const TEXTES_COURSE = traduire({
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
  /** Botte de foin heurtée (pendant la culbute). */
  heurt: 'Aïe, le foin !',
  /** Places. */
  places: ['1er', '2e', '3e', '4e'],
  /** Fin de course, par place. */
  fin: [
    'Popcorn gagne ! Quelle fusée !',
    '2e ! Presque, la prochaine est pour toi.',
    '3e ! Les pissenlits donnent de l’élan.',
    '4e… Popcorn a surtout admiré le paysage.',
  ],
  /** Bottes heurtées pendant la course. */
  sansFaute: 'Aucune botte heurtée !',
  uneBotte: '1 botte heurtée',
  bottes: '{n} bottes heurtées',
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
});

/** « Du nouveau ! » à la ferme (images dans apps/web/public/defis). */
export const NOUVEAUTE_FERME = traduire({
  coureur: 'Choisis ton coureur',
  duo: 'Cours contre un ami',
  arrivee: 'Gagne la course',
  texte: 'Ton ami court à côté de toi, comme il a couru. Passe par l’arche de départ !',
});
