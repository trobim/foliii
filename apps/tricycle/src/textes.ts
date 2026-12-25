import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';

type Explication = { readonly image: NomImage; readonly titre: string; readonly texte: string };

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<Record<number, readonly Explication[]>> = traduireListe({
  1: [
    {
      image: 'avant',
      titre: 'Un pouce dans le coin',
      texte: 'À gauche, la manette fait tourner. Le tricycle pédale tout seul.',
    },
    {
      image: 'herisson',
      titre: 'Ramasse, livre',
      texte: 'Attrape le popcorn sur la route. Un cornet en prend 2. Passe dans les ronds jaunes !',
    },
  ],
  2: [
    {
      image: 'buche',
      titre: 'Saute !',
      texte: 'Touche à droite pour passer au-dessus. Trois chutes, et c’est à refaire.',
    },
    {
      image: 'etoile',
      titre: 'Turbo',
      texte: '4 clients de suite sans en rater : tu fonces, et rien ne t’arrête !',
    },
  ],
  3: [
    {
      image: 'pigeon',
      titre: 'Pigeon gourmand',
      texte: 'Si tu le touches, il te pique 3 popcorns. Tu peux sauter par-dessus.',
    },
  ],
  4: [
    {
      image: 'chute',
      titre: 'Tout doux',
      texte: 'Gauche, droite, gauche trop vite : la carriole bascule !',
    },
    {
      image: 'sac',
      titre: 'Un sac !',
      texte: 'Roule dessus : 6 popcorns d’un coup.',
    },
  ],
  5: [
    {
      image: 'pigeon-vole',
      titre: 'Ils traversent',
      texte: 'Regarde où va le pigeon, et passe derrière lui.',
    },
  ],
});

/** Un petit mot de victoire, différent d'un niveau à l'autre. */
export const VICTOIRES: readonly string[] = traduire([
  'Bien roulé !',
  'Quelle livraison !',
  'Miam, merci !',
  'En pleine forme !',
  'Champion du guidon !',
]);

export const MOTS = traduire({
  menu: 'Menu',
  aide: 'Aide',
  fermer: 'Fermer',
  ok: 'OK',
  rejouer: 'Rejouer',
  carte: 'Carte',
  reprendre: 'Reprendre',
  retour: 'Retour',
  son: 'Son',
  musique: 'Musique',
  changer: 'Changer de jeu',
  presque: 'Presque !',
  presqueTexte: (n: number): string =>
    t('Encore {n} {n|client|clients} à servir pour gagner.', { n }),
  panne: 'Trois chutes !',
  panneTexte: 'Popcorn a mal au ventre… de rire. On recommence ?',
  etat: (coeurs: number, serie: number, total: number): string =>
    t('Cœurs : {coeurs}. Turbo : {serie} sur {total}', { coeurs, serie, total }),
  niveau: (n: number): string => t('Niveau {n}', { n }),
  sur: (n: number, total: number): string => t('{n} sur {total}', { n, total }),
  servis: (n: number, total: number): string => t('Clients servis : {n} sur {total}', { n, total }),
  reserve: (n: number): string => t('Popcorn dans la carriole : {n}', { n }),
  but: 'Livre le popcorn',
  butTexte: (n: number, total: number): string =>
    t('Sers {n} clients sur {total}. Tous servis : 3 étoiles !', { n, total }),
});
