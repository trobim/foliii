import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { GenreBonus, GenreMachine } from './regles';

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
      image: 'catapulte-1',
      titre: 'La catapulte',
      texte: 'Touche un carré et choisis-la : son gros popcorn assomme tout un groupe.',
    },
    {
      image: 'oignon',
      titre: 'Un géant arrive !',
      texte: 'Il ferme la marche. Fais grandir tes machines avant lui !',
    },
  ],
  3: [
    {
      image: 'caramel-1',
      titre: 'Le caramel',
      texte: 'Cette machine en verse sur la route. Les zombies y restent collés !',
    },
    {
      image: 'patate',
      titre: 'Patate à roulette',
      texte: 'Elle double tout le monde. Garde un œil sur l’usine !',
    },
  ],
  4: [
    {
      image: 'ventilo-1',
      titre: 'Le ventilo',
      texte: 'Il souffle, et tout le monde recule. Même les géants, un peu.',
    },
  ],
  5: [
    {
      image: 'radis',
      titre: 'Le radis doré',
      texte: 'Il se sauve avec un sac de rouages. Attrape-le avant qu’il file !',
    },
  ],
  6: [
    {
      image: 'chou',
      titre: 'Le gros chou',
      texte: 'Quand il éclate, trois petits choux en sortent en courant.',
    },
  ],
});

export const MACHINES: Readonly<Record<GenreMachine, string>> = traduire({
  tour: 'Tour',
  theiere: 'Théière',
  eclair: 'Éclair',
  atelier: 'Atelier',
  catapulte: 'Catapulte',
  caramel: 'Caramel',
  ventilo: 'Ventilo',
});
export const BONUS: Readonly<Record<GenreBonus, string>> = traduire({
  trois: '3 popcorns d’un coup',
  gros: 'Popcorn géant',
  botte: 'Bottes rapides',
  aimant: 'Les rouages viennent à toi',
  dome: 'L’usine est réparée',
  gel: 'Tout le monde gèle',
});

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains sur la page des jeux pour les défier ici.',
  absent: 'Gagne un niveau pour entrer dans le classement.',
  doubler: (n: number, pseudo: string): string =>
    t('Encore {n} {n|rouage doré|rouages dorés} pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
});

export const MOTS = traduire({
  classement: 'Classement',
  cadeau: 'Cadeau du jour',
  cadeauTexte: (n: number): string => t('{n} rouages déjà en poche !', { n }),
  ok: 'OK',
  bravo: 'L’usine est sauvée !',
  miam: 'Ils ont tout mangé !',
  miamTexte: 'Construis la tour plus tôt, et reste près de la colonne.',
  carte: 'Carte',
  menu: 'Menu',
  aide: 'Aide',
  fermer: 'Fermer',
  retour: 'Retour',
  choisis: 'Choisis !',
  absent: 'Il manque un décor',
  absentTexte: 'Ce niveau a besoin d’Internet la première fois. Reconnecte-toi, puis réessaie.',
  machine: (nom: string, n: number): string => t('{nom} : {n} {n|rouage|rouages}', { nom, n }),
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
  depasse: '{pseudo} est dépassé !',
  poche: (n: number): string => t('Rouages : {n}', { n }),
  sur: (n: number, total: number): string => t('{n} sur {total}', { n, total }),
});

/** La fenêtre des nouveautés : à récrire à chaque mise à jour (voir docs/decisions/0011). */
export const NEUF = traduire(
  'Même route et mêmes légumes pour vous deux. Tenir le plus longtemps, c’est gagner !',
);
export const IMAGES_NEUF: readonly { image: NomImage; titre: string }[] = traduireListe([
  { image: 'popcorn-face-1', titre: 'Défie un ami' },
  { image: 'aubergine', titre: 'Ils arrivent sans fin' },
  { image: 'usine', titre: 'Qui tient le plus longtemps ?' },
]);
