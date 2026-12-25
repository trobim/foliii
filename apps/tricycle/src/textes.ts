import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';

type Explication = { readonly image: NomImage; readonly titre: string; readonly texte: string };

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<Record<number, readonly Explication[]>> = traduireListe({
  1: [
    {
      image: 'avant',
      titre: 'Glisse le pouce',
      texte: 'À gauche, à droite : le tricycle te suit. Il pédale tout seul !',
    },
    {
      image: 'herisson',
      titre: 'Livre le popcorn',
      texte: 'Roule dans le rond jaune d’un client pour remplir son cornet.',
    },
  ],
  2: [
    {
      image: 'flaque-1',
      titre: 'Gare aux flaques',
      texte: 'Ça glisse, et un popcorn tombe à l’eau.',
    },
  ],
  3: [
    {
      image: 'pigeon',
      titre: 'Pigeon gourmand',
      texte: 'Si tu le touches, il te pique un popcorn.',
    },
    {
      image: 'sac',
      titre: 'Un sac !',
      texte: 'Roule dessus : 4 popcorns de plus dans la carriole.',
    },
  ],
  4: [
    {
      image: 'chute',
      titre: 'Tout doux',
      texte: 'Gauche, droite, gauche trop vite : la carriole bascule !',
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
  niveau: (n: number): string => t('Niveau {n}', { n }),
  sur: (n: number, total: number): string => t('{n} sur {total}', { n, total }),
  servis: (n: number, total: number): string => t('Clients servis : {n} sur {total}', { n, total }),
  reserve: (n: number): string => t('Popcorn dans la carriole : {n}', { n }),
  but: 'Livre le popcorn',
  butTexte: (n: number, total: number): string =>
    t('Sers {n} clients sur {total}. Tous servis : 3 étoiles !', { n, total }),
});
