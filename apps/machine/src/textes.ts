import { t, traduire, traduireListe } from '@foliii/langues';
import type { Decouverte } from './demo';
import type { NomDessin } from './images';
import type { Cause, Defaut } from './regles';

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
  /** Le casse-tête qu'on invente pour un ami, puis celui qu'un ami a inventé. */
  atelier: 'Mon casse-tête',
  signe: 'Signé {pseudo}',
  solution: 'Solution',
  solutionTexte: 'Tu veux la voir ? Alors {pseudo} gagne le point.',
  continuer: 'Continuer',
  voila: 'Voilà la solution !',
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

/** Ce qui manque au casse-tête avant de l'envoyer. */
export const DEFAUTS: Readonly<Record<Defaut, string>> = traduire({
  torche: 'Pose une torche.',
  grain: 'Ajoute un grain.',
  eteint: 'Éclaire tous les grains.',
  facile: 'Trop facile ! Ajoute un miroir.',
  trop: 'Six objets, pas plus !',
});
export const NEUF = traduireListe({
  images: [
    { image: 'torche', titre: 'Invente un casse-tête' },
    { image: 'popcorn', titre: 'Envoie-le à un ami' },
    { image: 'pense', titre: 'À ton ami de chercher !' },
  ] as { image: NomDessin; titre: string }[],
  texte: 'Ton ami trouve ? Le point est pour lui. Sinon, il est pour toi !',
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
