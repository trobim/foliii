import { t, traduire } from '@foliii/langues';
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
  compris: 'OK',
  menu: 'Menu',
  fermer: 'Fermer',
  vider: 'Tout ranger',
  jeux: 'Changer de jeu',
  son: 'Son',
  musique: 'Musique',
  niveau: 'Niveau',
  classement: 'Classement',
  semaine: 'Semaine',
  toujours: 'Toujours',
  suite: 'Suite du classement',
  retour: 'Retour',
  indice: 'Indice',
  bienPose: 'Tout est déjà à sa place.',
  cadeau: 'Cadeau du jour',
  cadeauOffert: 'Un cadeau pour toi !',
  cadeauTexte: (n: number): string => t('{n} {n|indice|indices} de plus !', { n }),
});

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains sur la page des jeux pour les défier ici.',
  absent: 'Gagne un niveau pour entrer dans le classement.',
  doubler: (n: number, pseudo: string): string =>
    t('Encore {n} {n|casse-tête|casse-têtes} pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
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
