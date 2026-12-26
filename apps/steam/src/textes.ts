import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';

/** Ce qu'on explique avant le premier niveau. Une image, un titre, une phrase. */
export const LECONS: readonly {
  readonly image: NomImage;
  readonly titre: string;
  readonly texte: string;
}[] = traduireListe([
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
]);

export const MOTS = traduire({
  ok: 'OK',
  bravo: 'L’usine est sauvée !',
  miam: 'Ils ont tout mangé !',
  miamTexte: 'Construis la tour plus tôt, et reste près de la colonne.',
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
