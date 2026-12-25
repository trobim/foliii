import { traduire } from '@foliii/langues';
import type { Cause } from './regles';

export const MOTS = traduire({
  debut: 'Fais sauter le grain ! Glisse des objets sur le mur, puis lance la machine.',
  tourne: 'Touche un objet posé pour le tourner.',
  lancer: 'Lancer la machine',
  revenir: 'Revenir au montage',
  gagne: 'Pop !',
  reussi: 'Le grain a sauté',
  peu: 'Avec 3 objets, pas plus',
  dore: 'L’étoile dorée attrapée',
  encore: 'Encore',
  menu: 'Menu',
  fermer: 'Fermer',
  vider: 'Tout ranger',
  jeux: 'Changer de jeu',
  son: 'Son',
  musique: 'Musique',
});

/** Dit ce qui a manqué, sans donner la solution. */
export const CAUSES: Readonly<Record<Cause, string>> = traduire({
  glace: 'La glace ne fond pas. Le soleil n’est pas assez fort.',
  eau: 'L’eau tombe par terre. Quel gâchis !',
  crochet: 'Le seau est plein, mais il ne tire sur rien.',
  grain: 'La porte s’ouvre, mais le grain rate la poêle.',
});
