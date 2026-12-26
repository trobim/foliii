/** Statistiques de l'admin : ce que les jeux comptent, et à partir de quand un joueur est bloqué. */
export const STATISTIQUES = {
  /** Les deux périodes au choix, en jours. */
  jours: [7, 30],
  /** Une partie est oubliée après ce nombre de jours. */
  garderJours: 31,
  /** Parties gardées au plus par joueur : bien plus qu'un enfant n'en joue en un mois. */
  partiesMax: 5000,
  /** Bloqué à un niveau : raté au moins ce nombre de fois. */
  echecs: 3,
  /** Dans Popcorn Machine, on tâtonne : chaque essai lâché pour rien compte. */
  echecsMachine: 10,
  /** Niveaux difficiles montrés au plus. */
  niveauxMontres: 5,
} as const;

export const echecsPourBloquer = (jeu: string): number =>
  jeu === 'machine' ? STATISTIQUES.echecsMachine : STATISTIQUES.echecs;
