import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';

type Explication = { readonly image: NomImage; readonly titre: string; readonly texte: string };

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<Record<number, readonly Explication[]>> = traduireListe({
  1: [
    {
      image: 'avant',
      titre: 'Un pouce dans le coin',
      texte: 'Sur le côté, tu tournes. En haut, tu fonces. En bas, tu freines !',
    },
    {
      image: 'cornet',
      titre: 'Ramasse, lance !',
      texte:
        'Un cornet prend 2 popcorns. Touche à droite pour le lancer quand le rond devient vert !',
    },
  ],
  2: [
    {
      image: 'buche',
      titre: 'Attention, bûche !',
      texte: 'Passe du côté libre. Quatre chutes, et c’est à refaire.',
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
      texte: 'Contourne-le, sinon il te pique 2 popcorns.',
    },
  ],
  4: [
    {
      image: 'chute',
      titre: 'Tout doux',
      texte: 'Zigzaguer en fonçant renverse la carriole. Freine avant de tourner !',
    },
    {
      image: 'sac',
      titre: 'Un sac !',
      texte: 'Roule dessus : 8 popcorns d’un coup.',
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

/** La fenêtre « Du nouveau ! » : trois images, une phrase (à récrire à chaque mise à jour). */
export const NEUF = traduireListe({
  images: [
    { image: 'avant', titre: 'Défie un ami' },
    { image: 'cornet', titre: 'Sers plus que lui' },
    { image: 'etoile', titre: 'Prends ta revanche' },
  ] as { image: NomImage; titre: string }[],
  texte: 'Ton ami roule à côté de toi, transparent, comme il a joué !',
});

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains sur la page des jeux pour les défier ici.',
  absent: 'Gagne un niveau pour entrer dans le classement.',
  doubler: (n: number, pseudo: string): string =>
    t('Encore {n} {n|étoile|étoiles} pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
});

export const MOTS = traduire({
  classement: 'Classement',
  cadeau: 'Cadeau du jour',
  cadeauTexte: (n: number): string => t('{n} popcorns de plus dans la carriole !', { n }),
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
  panne: 'Quatre chutes !',
  panneTexte: 'Popcorn a mal au ventre… de rire. On recommence ?',
  etat: (coeurs: number, serie: number, total: number): string =>
    t('Cœurs : {coeurs}. Turbo : {serie} sur {total}', { coeurs, serie, total }),
  niveau: (n: number): string => t('Niveau {n}', { n }),
  sur: (n: number, total: number): string => t('{n} sur {total}', { n, total }),
  etoiles: (n: number): string => t('Étoiles : {n}', { n }),
  servis: (n: number, total: number): string => t('Clients servis : {n} sur {total}', { n, total }),
  reserve: (n: number): string => t('Popcorn dans la carriole : {n}', { n }),
  but: 'Livre le popcorn',
  butTexte: (n: number, total: number): string =>
    t('Sers {n} clients sur {total}. Tous servis : 3 étoiles !', { n, total }),
});
