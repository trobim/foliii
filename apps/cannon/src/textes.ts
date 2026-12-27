import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { Amelioration, Heros, Monde, Sorte } from './regles';

export interface Carton {
  image: NomImage;
  titre: string;
  texte: string;
}

export const OBUS_DITS: Readonly<Record<Sorte, Carton>> = traduireListe({
  boulet: {
    image: 'obus/boulet',
    titre: 'Boulet betterave',
    texte: 'Droit au but. Et tu n’en manques jamais.',
  },
  mortier: {
    image: 'obus/mortier',
    titre: 'Mortier aubergine',
    texte: 'Il monte très haut, puis tombe tout droit. Parfait derrière une montagne.',
  },
  grappe: {
    image: 'obus/grappe',
    titre: 'Cosse à fragments',
    texte: 'Elle s’ouvre en l’air : cinq petits pois d’acier d’un coup.',
  },
  foreuse: {
    image: 'obus/foreuse',
    titre: 'Foreuse carotte',
    texte: 'Elle traverse la roche. Le trou reste pour tes prochains tirs !',
  },
  rebond: {
    image: 'obus/rebond',
    titre: 'Citrouille blindée',
    texte: 'Elle rebondit trois fois avant d’exploser.',
  },
  fusee: {
    image: 'obus/fusee',
    titre: 'Fusée poireau',
    texte: 'Rapide et presque droite. Mais le vent la pousse fort.',
  },
  guide: {
    image: 'obus/guide',
    titre: 'Piment guidé',
    texte: 'Touche l’écran pendant le vol : il fonce là où tu montres. Une seule fois !',
  },
});

export const MONDES: Readonly<Record<Monde, Carton>> = traduireListe({
  prairie: {
    image: 'renards/grand-fier',
    titre: 'Les renards s’installent',
    texte: 'Fais sonner leur cloche dorée avant qu’ils ne touchent la tienne.',
  },
  desert: {
    image: 'decor/cactus',
    titre: 'Du sable partout',
    texte: 'Ici, chaque explosion creuse un trou bien plus grand.',
  },
  jungle: {
    image: 'decor/feuilles',
    titre: 'Champignons sauteurs',
    texte: 'Un tir qui touche un champignon rouge repart vers le ciel.',
  },
  mer: {
    image: 'decor/palmier',
    titre: 'Attention à l’eau',
    texte: 'Un tir trop court fait plouf, et c’est tout.',
  },
  neige: {
    image: 'decor/sapin',
    titre: 'Ça glisse !',
    texte: 'Sur la glace, un tir rebondit une fois avant d’exploser.',
  },
  grotte: {
    image: 'decor/cristaux',
    titre: 'Sous la terre',
    texte: 'Il y a un plafond : tire bas, ou perce la roche.',
  },
  volcan: {
    image: 'decor/braises',
    titre: 'Le volcan souffle',
    texte: 'Au-dessus du cratère, l’air chaud pousse tes tirs vers le haut.',
  },
  lune: {
    image: 'decor/plante-lune',
    titre: 'Deux fois plus léger',
    texte: 'Sur la lune, tout vole plus loin. Tire moins fort !',
  },
});

export const EQUIPE: Readonly<Record<Heros, Carton>> = traduireListe({
  popcorn: {
    image: 'heros/grand-popcorn-calme',
    titre: 'Popcorn',
    texte: 'Tu vois ton tir deux fois plus loin en visant.',
  },
  chocolat: {
    image: 'heros/grand-chocolat-calme',
    titre: 'Chocolat',
    texte: 'Répare un mur de ta base, un tour sur deux.',
  },
  mimou: {
    image: 'heros/grand-mimou-calme',
    titre: 'Mimou',
    texte: 'Ton feu fait de plus grandes explosions.',
  },
  poupi: {
    image: 'heros/grand-poupi-calme',
    titre: 'Poupi',
    texte: 'Un tir sur trois gèle le canon ennemi pour un tour.',
  },
});

export const ACHATS: Readonly<Record<Amelioration, { image: NomImage; titre: string }>> =
  traduireListe({
    murs: { image: 'blocs/grand-pierre', titre: 'Murs' },
    taille: { image: 'blocs/grand-toit-bleu', titre: 'Tour' },
    canon: { image: 'canons/grand-tube', titre: 'Canon' },
    munitions: { image: 'obus/mortier', titre: 'Obus' },
  });

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains dans Popcorn Farm pour les défier ici.',
  absent: 'Gagne un niveau pour entrer dans le classement.',
  doubler: (n: number, pseudo: string): string =>
    t('Encore {n} {n|étoile|étoiles} pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
});

export const DUELS = traduire({
  duels: 'Duels',
  attente: 'Tes duels arrivent…',
  panne: 'Les duels ont besoin d’Internet. Vérifie ta connexion et reviens.',
  version: 'Le jeu vient de changer. Ferme-le et rouvre-le pour jouer tes duels.',
  jouer: 'Jouer',
  attends: 'Attends',
  defier: 'Défier',
  voir: 'Voir',
  revanche: 'Revanche',
  toi: 'Toi',
  debut: 'À toi de commencer !',
  defi: 'Te défie. À toi !',
  touche: 'A touché ta base. À toi !',
  rate: 'A raté ta base. À toi !',
  rejoue: 'Tu rejoues !',
  vise: 'C’est à son tour',
  fini: 'La cloche a sonné. Viens voir !',
  absence: 'Pendant ton absence…',
  reessaie: 'Pas d’Internet. Ton tir partira tout seul.',
  arrete: 'Ce duel s’est arrêté. Lance-lui un nouveau défi !',
  sonCanon: 'Son canon est coincé ! Tu rejoues.',
  regle: 'Un tir chacun, tout de suite ou demain. Après trois jours sans tir, le duel s’arrête.',
  menu: 'Dans le jeu',
  niveau: 'Dans un niveau',
  duel: 'En duel',
  absent: 'Pas là pour l’instant',
  direct: 'En direct',
  la: 'Là maintenant',
  pret: 'C’est prêt',
  arrive: 'En route…',
  finit: 'Finit son niveau…',
  tard: 'Plus tard',
  sansLui: 'Commencer sans attendre',
  rejoindre: 'Rejoindre',
  contreMoi: 'VS',
  invite: (pseudo: string): string => t('{pseudo} te défie !', { pseudo }),
  parti: (pseudo: string): string => t('{pseudo} a dû partir', { pseudo }),
  arrivee: (pseudo: string): string => t('{pseudo} est là !', { pseudo }),
  plusTard: (pseudo: string): string => t('{pseudo} jouera plus tard', { pseudo }),
  secondes: (n: number): string => t('{n} {n|seconde|secondes}', { n }),
  contre: (pseudo: string): string => t('Contre {pseudo}', { pseudo }),
  aLui: (pseudo: string): string => t('{pseudo} vise…', { pseudo }),
  gagne: (pseudo: string): string => t('Tu as battu {pseudo} !', { pseudo }),
  perdu: (pseudo: string): string => t('{pseudo} a gagné, cette fois.', { pseudo }),
  score: (moi: number, lui: number): string => t('{moi} à {lui}', { moi, lui }),
});

/** La fenêtre « Du nouveau ! » : à changer à chaque mise à jour, avec `nouveau` dans jeux.ts. */
export const NEUF = traduire({
  texte: 'La lumière montre qui joue. Toi, tu es toujours à gauche, en doré !',
});
export const IMAGES_NEUF: readonly { image: NomImage; titre: string }[] = traduireListe([
  { image: 'heros/grand-popcorn-joie', titre: 'À toi !' },
  { image: 'canons/grand-tube', titre: 'Vise' },
  { image: 'blocs/grand-cloche', titre: 'Ding dong !' },
]);

export const VICTOIRES = traduire(['Dans le mille !', 'Ding dong !', 'Bien visé !', 'Boum !']);

export const MOTS = traduire({
  atoi: 'À toi !',
  renards: 'Les renards visent…',
  coince: 'Ton canon est coincé ! Tu passes un tour.',
  coinces: 'Leur canon est coincé ! Tu rejoues.',
  gele: 'Canon gelé ! Tu rejoues.',
  geleMoi: 'Ton canon est gelé ! Tu passes un tour.',
  repare: 'Chocolat a réparé un mur.',
  touche: 'Touche où il doit aller !',
  geste: 'Tire ton doigt en arrière, puis lâche.',
  corrige: 'Trop court ? Tire plus loin. Trop bas ? Descends ton doigt.',
  perdu: 'Ta cloche a sonné…',
  revanche: 'Renforce ta base, et on y retourne.',
  tient: (n: number): string => t('Ta base tient à {n} %.', { n }),
  cadeau: 'Cadeau du jour',
  cadeauTexte: 'Des pièces pour ta base !',
  classement: 'Classement',
  menu: 'Menu',
  base: 'Ma base',
  fermer: 'Fermer',
  niveau: (n: number): string => t('Niveau {n}', { n }),
  but: 'Fais sonner la cloche',
  butTexte: 'Vise la cloche dorée, au cœur de leur base. Si elle sonne, tu gagnes.',
  ok: 'OK',
  suivant: 'Suivant',
  rejouer: 'Rejouer',
  carte: 'Carte',
  reprendre: 'Reprendre',
  son: 'Son',
  musique: 'Musique',
  changer: 'Changer de jeu',
});
