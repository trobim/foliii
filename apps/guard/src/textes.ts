import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { Defenseur, Monde, Surprise } from './regles';

export const NOMS: Readonly<Record<Defenseur, string>> = traduire({
  mais: 'Maïs',
  bebe: 'Bébé',
  geant: 'Grosse Touffe',
  mimou: 'Mimou',
  chocolat: 'Chocolat',
  popcorn: 'Popcorn',
});

export interface Nouveaute {
  image: NomImage;
  titre: string;
  texte: string;
}
/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<Record<number, readonly Nouveaute[]>> = traduireListe({
  1: [
    {
      image: 'carotte',
      titre: 'On veut ton foin !',
      texte: 'Des carottes zombies arrivent par la haie. Garde la grange.',
    },
    {
      image: 'mais',
      titre: 'Le maïs, ta tirelire',
      texte: 'Il lance du popcorn. Touche-le vite : c’est avec ça que tu poses tes gardes.',
    },
  ],
  2: [
    {
      image: 'geant',
      titre: 'Grosse Touffe',
      texte: 'Elle ne fait rien. Mais alors, vraiment rien. Et personne ne passe.',
    },
    {
      image: 'robot',
      titre: 'Un aspirateur !',
      texte: 'Il avale le popcorn qui traîne sur son chemin. Ramasse avant lui.',
    },
  ],
  3: [
    {
      image: 'mimou',
      titre: 'Mimou souffle le feu',
      texte: 'Il touche tout ce qui est juste devant lui. Les carottes grillent très bien.',
    },
  ],
  4: [
    {
      image: 'chocolat',
      titre: 'Les lianes de Chocolat',
      texte: 'Elle attrape un ennemi et ne le lâche plus pendant un moment.',
    },
    {
      image: 'renard',
      titre: 'Le renard triche',
      texte: 'Il saute par-dessus ton premier garde. Mets-en un autre derrière.',
    },
  ],
  5: [
    {
      image: 'popcorn',
      titre: 'Voilà Popcorn !',
      texte: 'D’un bond, il retourne un petit aspirateur. Ensuite, il souffle un peu.',
    },
    {
      image: 'boss',
      titre: 'Aïe… le Méga-Aspi',
      texte: 'Il tient trois rangs et crache des petits. Tous ensemble !',
    },
  ],
  6: [
    {
      image: 'pot',
      titre: 'Casque obligatoire',
      texte: 'Il faut d’abord casser son pot. À partir d’ici, les niveaux ne finissent jamais.',
    },
  ],
  7: [
    {
      image: 'traineau',
      titre: 'L’aspirateur-traîneau',
      texte: 'Gros, têtu, et il avale le popcorn de loin.',
    },
  ],
  11: [
    {
      image: 'geante',
      titre: 'La carotte géante',
      texte: 'Elle porte ses petits sur les épaules. Devine qui continue sans elle ?',
    },
  ],
});

/** L'aide commence par ce qui sert à chaque partie, sans attendre un niveau. */
export const GARDES_AIDE: readonly Nouveaute[] = traduireListe([
  {
    image: 'seau',
    titre: 'Poser un garde',
    texte: 'Touche sa carte, puis une case. Le chiffre sur la carte, c’est son prix en popcorn.',
  },
  {
    image: 'bebe',
    titre: 'Les bébés tirent',
    texte: 'Ils lancent des pépins droit devant, tout le long de leur rang.',
  },
]);

export const SURPRISES: Readonly<Record<Surprise, string>> = traduire({
  aucune: '',
  brume: 'Brume au jardin',
  rochers: 'Attention aux rochers',
  carottes: 'Invasion de carottes',
  renards: 'La nuit des renards',
  aspirateurs: 'Grand ménage',
  pluie: 'Pluie de popcorn',
});

/** Les mondes de la carte. */
export const MONDES: Readonly<Record<Monde, string>> = traduire({
  jardin: 'Jardin',
  foret: 'Forêt',
  minuit: 'Minuit',
  neige: 'Neige',
  volcan: 'Volcan',
  espace: 'Espace',
});

export const VICTOIRES = traduire(['Foin sauvé !', 'Bien gardé !', 'Dehors !', 'Quelle équipe !']);

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains dans Popcorn Farm pour les défier ici.',
  absent: 'Gagne un niveau pour entrer dans le classement.',
  doubler: (n: number, pseudo: string): string =>
    t('Encore {n} {n|popcorn doré|popcorns dorés} pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
});

export const MOTS = traduire({
  poseMais: 'Touche le maïs, puis une case.',
  poseBebe: 'Pose un bébé sur le rang de la carotte.',
  ramasse: 'Touche le popcorn !',
  vague: 'Ils arrivent tous !',
  boss: 'Le Méga-Aspi !',
  botte: 'La botte de foin !',
  cher: 'Pas assez de popcorn',
  perdu: 'Le foin est parti !',
  encore: 'On le récupère à la prochaine.',
  cadeau: (n: number): string => t('Tiens, {n} popcorns en plus pour la prochaine.', { n }),
  cadeauDuJour: (n: number): string => t('Cadeau du jour : {n} popcorns de plus !', { n }),
  bottes: (n: number): string =>
    n === 5
      ? t('Toutes tes bottes de foin sont là.')
      : t('{n} {n|botte|bottes} de foin sur 5', { n }),
  menu: 'Menu',
  aide: 'Aide',
  classement: 'Classement',
  fermer: 'Fermer',
  niveau: (n: number): string => t('Niveau {n}', { n }),
  but: 'Garde ton foin',
  butTexte: 'Pose des gardes sur chaque rang : personne ne doit atteindre la grange.',
  ok: 'OK',
  suivant: 'Suivant',
  rejouer: 'Rejouer',
  carte: 'Carte',
  reprendre: 'Reprendre',
  retour: 'Retour',
  son: 'Son',
  musique: 'Musique',
  changer: 'Changer de jeu',
});
