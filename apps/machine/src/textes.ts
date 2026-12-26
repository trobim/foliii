import { traduire } from '@foliii/langues';
import type { Decouverte } from './demo';
import type { Cause } from './regles';

export const MOTS = traduire({
  glisse: 'Glisse le miroir sur le plateau.',
  tourne: 'Touche le miroir pour le tourner.',
  ordre: 'Touche-les pour changer l’ordre.',
  lancer: 'Lancer',
  revenir: 'Recommencer',
  gagne: 'Pop !',
  suivant: 'Suivant',
  carte: 'Carte',
  fini: 'Tu as fini les 20 premiers niveaux ! La suite du chemin arrive bientôt.',
  compris: 'OK',
  menu: 'Menu',
  fermer: 'Fermer',
  vider: 'Tout ranger',
  jeux: 'Changer de jeu',
  son: 'Son',
  musique: 'Musique',
  niveau: 'Niveau',
});

/** Dit ce qui a manqué, sans donner la solution. */
export const CAUSES: Readonly<Record<Cause, string>> = traduire({
  lumiere: 'Un grain attend encore sa lumière.',
  couleur: 'Ce grain veut une autre couleur.',
  glace: 'La glace est toujours là.',
  chute: 'Raté ! Le grain n’est pas dans la marmite.',
});
export const DECOUVERTES: Readonly<Record<Decouverte, string>> = traduire({
  miroir: 'Le miroir',
  verre: 'Le verre de couleur',
  prisme: 'Le prisme',
  loupe: 'La loupe',
  trous: 'Les trous jumeaux',
  ciseaux: 'Les cordes',
  poids: 'La poulie',
});
