import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';

type Explication = { readonly image: NomImage; readonly titre: string; readonly texte: string };

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const LECONS: Readonly<Record<number, readonly Explication[]>> = traduireListe({
  1: [
    {
      image: 'popcorn-face-1',
      titre: 'Touche un endroit',
      texte: 'Popcorn y court, et tire tout seul sur les légumes zombies !',
    },
    {
      image: 'rouage',
      titre: 'Ramasse et construis',
      texte:
        'Touche un carré : Popcorn y bâtit une machine. Touche-la encore pour la faire grandir !',
    },
  ],
  2: [
    {
      image: 'oignon',
      titre: 'Un géant arrive !',
      texte: 'Il ferme la marche. Fais grandir tes machines avant lui !',
    },
  ],
  3: [
    {
      image: 'patate',
      titre: 'Patate à roulette',
      texte: 'Elle double tout le monde. Garde un œil sur l’usine !',
    },
  ],
});

export const MOTS = traduire({
  ok: 'OK',
  bravo: 'L’usine est sauvée !',
  miam: 'Ils ont tout mangé !',
  miamTexte: 'Construis la tour plus tôt, et reste près de la colonne.',
  carte: 'Carte',
  menu: 'Menu',
  aide: 'Aide',
  fermer: 'Fermer',
  retour: 'Retour',
  niveau: (n: number): string => t('Niveau {n}', { n }),
  gagnes: (n: number): string => t('Rouages dorés : {n}', { n }),
  rejouer: 'Rejouer',
  pause: 'Pause',
  reprendre: 'Reprendre',
  changer: 'Changer de jeu',
  son: 'Son',
  musique: 'Musique',
  but: 'Protège le popcorn',
  butTexte: 'Arrête les légumes zombies avant l’usine.',
  poche: (n: number): string => t('Rouages : {n}', { n }),
  sur: (n: number, total: number): string => t('{n} sur {total}', { n, total }),
});
