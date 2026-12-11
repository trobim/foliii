/**
 * Libellés d'interface qui manquent encore dans @foliii/content.
 * Provisoire : le game-designer les déplacera dans packages/content (TEXTES).
 */
export const LIBELLES = {
  titre: 'Guinea Pig Foliii',
  scene: 'La prairie de Mimou et Poupi',
  choixCochon: 'Choisis un cochon d’Inde',
  panneau: 'Soins',
  nourritures: 'À manger',
  eau: 'Eau',
  calin: 'Câlin',
  nettoyer: 'Nettoyer',
  enStock: 'en stock',
  jauges: {
    satiete: 'Satiété',
    eau: 'Eau',
    bonheur: 'Bonheur',
    cabane: 'Cabane',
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
  },
  /** Émojis qui s'envolent au-dessus du cochon d'Inde dans la scène. */
  animations: { eau: '💧', calin: '💕', nettoyer: '✨' },
} as const;

/** Nom accessible d'une jauge, ex. « Satiété de Mimou ». */
export function nomJauge(titre: string, nom: string): string {
  return `${titre} de ${nom}`;
}
