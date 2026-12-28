import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { Attaquant, Colis, Genre, Monde, Renfort, Surprise, Terrain } from './regles';

export const NOMS: Readonly<Record<Colis, string>> = traduire({
  mais: 'Maïs',
  bebe: 'Bébé',
  geant: 'Grosse Touffe',
  mimou: 'Mimou',
  chocolat: 'Chocolat',
  popcorn: 'Popcorn',
  patissier: 'Pâtissier',
  infirmiere: 'Infirmière',
  tambour: 'Tambour',
  ninja: 'Ninja',
  jumeaux: 'Jumeaux',
  poupi: 'Poupi',
  mineur: 'Mineur',
  piquou: 'Piquou',
  astronaute: 'Astronaute',
  botte: 'Botte de foin',
  touffe: 'Grosse Touffe en pleine course',
  petard: 'Gros grain',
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
  7: [
    {
      image: 'pot',
      titre: 'Casque obligatoire',
      texte: 'Il faut d’abord casser son pot.',
    },
  ],
  9: [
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

/** Les épreuves, expliquées la première fois qu'on en rencontre une. */
export const EPREUVES: Readonly<Record<Exclude<Genre, 'garde'>, Nouveaute>> = traduireListe({
  quilles: {
    image: 'botte',
    titre: 'Bowling de foin',
    texte: 'Touche un rang : la première boule de la file y roule. Renverse tout le monde !',
  },
  train: {
    image: 'loco',
    titre: 'Le petit train',
    texte: 'Pas de popcorn à compter. Prends qui arrive dans un wagon et pose-le au jardin.',
  },
  pasteque: {
    image: 'pasteque',
    titre: 'La pastèque géante',
    texte: 'Ils arrivent des deux côtés pour la croquer. Garde la gauche et la droite.',
  },
  cache: {
    image: 'taupe',
    titre: 'Cache-cache',
    texte: 'Touche ceux qui sortent des terriers. Mais pas la taupe : elle est de ton côté.',
  },
});

/** Le terrain de chaque monde, expliqué la première fois. */
export const TERRAINS: Readonly<Record<Terrain['quoi'], Nouveaute>> = traduireListe({
  riviere: {
    image: 'rondin',
    titre: 'La rivière',
    texte:
      'Ils passent tous par les deux rondins : garde ces deux rangs. Toi, tu as des nénuphars.',
  },
  nuit: {
    image: 'champignon-allume',
    titre: 'Dans le noir',
    texte:
      'Tes gardes n’y voient rien non plus. Touche un champignon : il s’allume et les éblouit.',
  },
  glace: {
    image: 'neige',
    titre: 'Ça glisse !',
    texte: 'Sur la glace, ils arrivent très vite. Touche la boule de neige pour la faire rouler.',
  },
  geysers: {
    image: 'geyser',
    titre: 'Attention, ça chauffe',
    texte: 'Ça fume ? Touche le geyser quand quelqu’un passe dessus : il décolle !',
  },
  portails: {
    image: 'portail-bleu',
    titre: 'Les portails',
    texte:
      'On entre par un rang, on sort par l’autre. Tes pépins aussi. Et ils changent de place !',
  },
});

/** Les gardes d'un seul monde, présentés la première fois qu'on les y croise. */
export const RENFORTS: Readonly<Record<Renfort, Nouveaute>> = traduireListe({
  patissier: {
    image: 'patissier',
    titre: 'Tarte volante',
    texte: 'La tarte du Pâtissier éclabousse tous ceux qui sont serrés les uns contre les autres.',
  },
  infirmiere: {
    image: 'infirmiere',
    titre: 'L’Infirmière du jardin',
    texte: 'Elle soigne les gardes autour d’elle. Et elle arrose le maïs, qui pousse plus vite.',
  },
  tambour: {
    image: 'tambour',
    titre: 'Boum, boum !',
    texte:
      'À côté du Tambour, tout le monde va plus vite. À la rivière, il fait tomber ceux des rondins !',
  },
  ninja: {
    image: 'ninja',
    titre: 'Ninja ? Quel ninja ?',
    texte: 'Personne ne le voit. Il laisse passer l’ennemi, puis le renvoie d’où il vient.',
  },
  jumeaux: {
    image: 'jumeaux',
    titre: 'Les Jumeaux',
    texte: 'Ils tirent devant et derrière, et leurs lampes éclairent tout leur rang.',
  },
  poupi: {
    image: 'poupi',
    titre: 'Poupi souffle le froid',
    texte: 'L’ennemi gèle sur place. Sur la glace, le glaçon glisse et renverse les suivants.',
  },
  mineur: {
    image: 'mineur',
    titre: 'Sous tes pieds',
    texte: 'Le Mineur se cache sous la terre. Quelqu’un passe ? Il jaillit avec du popcorn.',
  },
  piquou: {
    image: 'piquou',
    titre: 'Qui s’y frotte s’y pique',
    texte: 'Piquou bloque le passage. Pose ce cactus sur un geyser : ses piquants volent partout !',
  },
  astronaute: {
    image: 'astronaute',
    titre: 'Bon voyage !',
    texte: 'L’Astronaute met un ennemi dans une bulle, qui le ramène doucement à la haie.',
  },
});

/** La fenêtre des nouveautés : à récrire à chaque mise à jour (voir docs/decisions/0011). */
export const NEUF = traduire({
  texte: 'Pose tes attaquants chez un ami. Il défend, puis il t’envoie les siens !',
});
export const IMAGES_NEUF: readonly { image: NomImage; titre: string }[] = traduireListe([
  { image: 'renard', titre: 'Envoie-les' },
  { image: 'geant', titre: 'Défends-toi' },
  { image: 'botte', titre: 'Garde plus de foin' },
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
  seul: 'Ajoute des copains sur la page des jeux pour les défier ici.',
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
  vent: 'Coup de vent !',
  cadeau: 'Un cadeau de Piquou ! Touche-le.',
  dore: 'Le renard doré ! Touche-le vite.',
  bouge: 'Les portails changent de place !',
  perdu: 'Le foin est parti !',
  encore: 'On le récupère à la prochaine.',
  enPlus: (n: number): string => t('Tiens, {n} popcorns en plus pour la prochaine.', { n }),
  aide: 'La prochaine fois, on te donne un coup de patte.',
  pastequePerdue: 'Il ne reste que les pépins !',
  pasteque: (n: number): string =>
    n === 5
      ? t('Personne n’a croqué ta pastèque.')
      : t('Il reste {n} {n|morceau|morceaux} de pastèque sur 5.', { n }),
  cadeauDuJour: (n: number): string => t('Cadeau du jour : {n} popcorns de plus !', { n }),
  bottes: (n: number): string =>
    n === 5
      ? t('Toutes tes bottes de foin sont là.')
      : t('{n} {n|botte|bottes} de foin sur 5', { n }),
  menu: 'Menu',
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
  son: 'Son',
  musique: 'Musique',
  changer: 'Changer de jeu',
});

/** Ceux qu'on peut envoyer chez un ami. */
export const NOMS_ATTAQUANTS: Readonly<Record<Attaquant, string>> = traduire({
  carotte: 'Carotte zombie',
  robot: 'Aspirateur robot',
  renard: 'Renard',
  pot: 'Carotte casquée',
  traineau: 'Aspirateur-traîneau',
  geante: 'Carotte géante',
});
/** Le défi entre amis. */
export const ATTAQUES = traduire({
  /** Avant de les poser. */
  qui: (pseudo: string): string => t('Qui attaque {pseudo} ?', { pseudo }),
  comment: 'Tu as 20 points. Ceux que tu poses à gauche arrivent en premier.',
  points: (n: number): string => t('{n|point|points}', { n }),
  prix: (nom: string, n: number): string => t('{nom}, {n} {n|point|points}', { nom, n }),
  attaque: (pseudo: string): string => t('{pseudo} attaque', { pseudo }),
  /** Le foin à battre. */
  aBattre: (pseudo: string, n: number): string =>
    t('{pseudo} a gardé {n} {n|botte|bottes} sur 5.', { pseudo, n }),
  garde: (n: number): string => t('Tu as gardé {n} {n|botte|bottes} !', { n }),
  aToi: (pseudo: string): string => t('À toi d’attaquer {pseudo}.', { pseudo }),
  attaquer: 'Attaquer',
});
