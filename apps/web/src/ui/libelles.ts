/**
 * Libellés d'interface qui manquent encore dans @foliii/content.
 * Provisoire : le game-designer les déplacera dans packages/content (TEXTES).
 */
export const LIBELLES = {
  titre: 'Guinea Pig Foliii',
  scene: 'La prairie de Mimou et Poupi',
  /** Nom accessible de la bulle de Piquou. */
  cactus: 'Le cactus',
  /** Nom accessible du message de réaction. */
  reaction: 'Réaction',
  choixCochon: 'Choisis un cochon d’Inde',
  panneau: 'Soins',
  nourritures: 'À manger',
  soins: 'Soigner',
  eau: 'Eau',
  calin: 'Câlin',
  nettoyer: 'Nettoyer',
  /** Texte visible (court) du bouton des champignons exotiques. */
  champis: 'Champignons',
  /** Description du stock, ex. « 3 en stock ». */
  enStock: 'en stock',
  jauges: {
    satiete: 'Satiété',
    eau: 'Eau',
    bonheur: 'Bonheur',
    cabane: 'Cabane',
  },
  /** Titres visibles des jauges (mots d'enfant) quand ils diffèrent du nom accessible. */
  titresJauges: {
    satiete: 'Ventre',
  },
  propreteCabane: 'Propreté de la cabane',
  emojis: {
    cactus: '🌵',
    satiete: '🥕',
    eau: '💧',
    bonheur: '❤️',
    cabane: '🏠',
    calin: '🤗',
    nettoyer: '🧹',
    /** Action conseillée par Piquou. */
    conseil: '✨',
    /** Cochon d'Inde choisi. */
    choisi: '✓',
    /** Jauge basse (signe doux, en plus de la couleur). */
    bas: '!',
    champiPlein: '🍄',
  },
  /** Émojis qui s'envolent au-dessus du cochon d'Inde dans la scène. */
  animations: { eau: '💧', calin: '💕', nettoyer: '✨' },
} as const;

/** Nom accessible d'une jauge, ex. « Satiété de Mimou ». */
export function nomJauge(titre: string, nom: string): string {
  return `${titre} de ${nom}`;
}

/** Description du stock, ex. « 3 en stock ». */
export function texteStock(n: number): string {
  return `${n} ${LIBELLES.enStock}`;
}
