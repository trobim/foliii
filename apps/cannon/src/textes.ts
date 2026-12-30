import { t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { Amelioration, Habillage, Heros, Monde, RAYONS, Sorte } from './regles';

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

/** Ce qui flotte dans le ciel : dit la première fois. */
export const PORTES_DITES: Readonly<Record<'portes' | 'sommet', Carton>> = traduireListe({
  portes: {
    image: 'portes/5',
    titre: 'Une porte magique',
    texte: 'C’est rare ! Tire à travers et ton obus se multiplie. Elle ne sert qu’une fois.',
  },
  sommet: {
    image: 'portes/10',
    titre: 'La courbe parfaite',
    texte: 'Une porte x10 au ras du sommet. Elle ne sert qu’une fois : vise bien !',
  },
});

/** Les châteaux qui ne sont pas posés par terre. */
export const SOCLES_DITS: Readonly<Record<'roues' | 'falaise', Carton>> = traduireListe({
  roues: {
    image: 'socles/roues',
    titre: 'Des châteaux sur roues',
    texte: 'Avant de tirer, fais rouler ton château avec les flèches. Les renards bougent aussi !',
  },
  falaise: {
    image: 'socles/falaise',
    titre: 'Accrochés à la falaise',
    texte: 'Tout est de travers ! Tire vers le ciel pour passer par-dessus la montagne.',
  },
});

export const TOUR_DITE: Readonly<Record<'tour', Carton>> = traduireListe({
  tour: {
    image: 'renards/grand-chef',
    titre: 'La tour géante',
    texte: 'Ce que tu casses reste cassé, même si tu perds. Creuse jusqu’à la cloche !',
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

/** Les rayons de la boutique, dans l'ordre des onglets. */
export type Rayon = keyof typeof RAYONS | 'style';
export const RAYONS_DITS: Readonly<Record<Rayon, { image: NomImage; titre: string }>> =
  traduireListe({
    chateau: { image: 'blocs/grand-or', titre: 'Château' },
    canons: { image: 'canons/grand-tube', titre: 'Canons' },
    obus: { image: 'obus/mortier', titre: 'Obus' },
    equipe: { image: 'heros/grand-mimou-calme', titre: 'Équipe' },
    style: { image: 'boutique/drapeau', titre: 'Style' },
  });
/** Tout ce qui se paie, sauf les obus et les amis, déjà décrits plus haut. */
export const ACHATS: Readonly<Record<Exclude<Amelioration, Sorte | Heros>, Carton>> = traduireListe(
  {
    murs: {
      image: 'blocs/grand-pierre',
      titre: 'Murs',
      texte: 'Plus un bloc coûte cher, plus il encaisse de coups. Et ça continue après le cristal.',
    },
    taille: {
      image: 'blocs/grand-toit-bleu',
      titre: 'Taille',
      texte: 'Un château plus haut, plus large et plus épais.',
    },
    bouclier: {
      image: 'boutique/bouclier',
      titre: 'Bouclier',
      texte: 'Il arrête le premier tir des renards. Un de plus à chaque achat.',
    },
    cave: {
      image: 'boutique/cave',
      titre: 'Cave',
      texte: 'Ta cloche se cache sous la terre, derrière des blocs solides.',
    },
    reparation: {
      image: 'boutique/reparation',
      titre: 'Réparations',
      texte: 'Un bloc réparé à chaque tour. Un de plus par niveau.',
    },
    ventilateur: {
      image: 'boutique/ventilateur',
      titre: 'Ventilateur',
      texte: 'Il souffle les tirs des renards loin de ton château.',
    },
    canon: {
      image: 'canons/grand-tube',
      titre: 'Puissance',
      texte: 'Des explosions plus grandes, puis des dégâts plus forts. Et ça continue.',
    },
    canons: {
      image: 'boutique/canons',
      titre: 'Canons',
      texte: 'Chaque canon tire à chaque tour, et c’est toi qui vises.',
    },
    munitions: {
      image: 'boutique/munitions',
      titre: 'Réserve',
      texte: 'Un obus de plus de chaque sorte, sauf le piment.',
    },
    vigie: {
      image: 'boutique/vigie',
      titre: 'Vigie',
      texte: 'Tu vois une plus longue partie de ton tir en visant.',
    },
  },
);
/** Ce qu'un obus gagne au niveau 5. */
export const EFFETS: Readonly<Record<Sorte, string>> = traduire({
  boulet: 'Plus fort à chaque niveau. Niveau 5 : il cogne deux fois plus dur.',
  mortier: 'Plus fort à chaque niveau. Niveau 5 : il coince les canons de plus loin.',
  grappe: 'Plus forte à chaque niveau. Niveau 5 : sept petits pois au lieu de cinq.',
  foreuse: 'Plus forte à chaque niveau. Niveau 5 : elle creuse deux fois plus loin.',
  rebond: 'Plus forte à chaque niveau. Niveau 5 : elle éclate un peu à chaque rebond.',
  fusee: 'Plus forte à chaque niveau. Niveau 5 : le vent ne la pousse plus.',
  guide: 'Plus fort à chaque niveau. Niveau 5 : tu le guides deux fois.',
});
/** Ce que chaque ami gagne en s'entraînant. */
export const ENTRAINEMENT: Readonly<Record<Heros, string>> = traduire({
  popcorn: 'Chaque niveau montre un peu plus de ton tir.',
  chocolat: 'Niveau 4 : deux blocs à la fois. Niveau 7 : à chaque tour.',
  mimou: 'Chaque niveau agrandit encore les explosions.',
  poupi: 'Niveau 4 : un tir sur deux. Niveau 10 : tous les tirs.',
});
export const HABILLAGES_DITS: Readonly<Record<Habillage, string>> = traduire({
  drapeau: 'Drapeau',
  toit: 'Toit',
  murs: 'Murs',
  canon: 'Canon',
});
export const BOUTIQUE = traduire({
  touche: 'Touche une amélioration pour voir ce qu’elle fait.',
  encore: 'Touche encore pour l’acheter.',
  cher: 'Il te manque des pièces.',
  equiper: (nom: string): string => t('Choisis {nom} pour en profiter.', { nom }),
  style: 'Rien que pour le plaisir. Tes copains le voient en duel.',
  entrainer: (nom: string): string => t('Entraîner {nom}', { nom }),
  choix: (nom: string, n: number): string => t('{nom} numéro {n}', { nom, n }),
});
/** Les renards se renforcent aussi : ce qu'on en dit, la première fois. */
export const RENFORTS_DITS: Readonly<Record<'or' | 'bouclier' | 'canon' | 'cave', Carton>> =
  traduireListe({
    or: {
      image: 'blocs/grand-or',
      titre: 'De l’or chez les renards',
      texte:
        'Un bloc en or protège leur cloche. Il encaisse beaucoup de coups : attaque par les côtés !',
    },
    bouclier: {
      image: 'boutique/bouclier',
      titre: 'Un bouclier !',
      texte: 'Il arrête ton premier tir. Garde tes meilleurs obus pour après.',
    },
    canon: {
      image: 'boutique/canons',
      titre: 'Un canon de plus',
      texte: 'Les renards tirent deux fois par tour. Coince leurs canons !',
    },
    cave: {
      image: 'boutique/cave',
      titre: 'Où est la cloche ?',
      texte: 'Cachée sous leur château. Ta foreuse sait creuser jusque-là.',
    },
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
  regle:
    'Le même château pour les deux : le plus grand des vôtres. Un tir, puis deux chacun : la première cloche qui sonne gagne. Joue tout de suite ou demain. Après trois jours sans tir, le duel s’arrête.',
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
  monChateau: 'Ton château pour vous deux !',
  sonChateau: (pseudo: string): string => t('Le château de {pseudo} pour vous deux !', { pseudo }),
  score: (moi: number, lui: number): string => t('{moi} à {lui}', { moi, lui }),
});

/** La fenêtre « Du nouveau ! » : à changer à chaque mise à jour, avec `nouveau` dans jeux.ts. */
export const NEUF = traduire({
  texte:
    'Fais rouler ton château, ou bats-toi accroché à une falaise ! Et en duel, vous jouez tous les deux avec le plus grand de vos châteaux.',
});
export const IMAGES_NEUF: readonly { image: NomImage; titre: string }[] = traduireListe([
  { image: 'socles/roues', titre: 'Sur roues' },
  { image: 'socles/falaise', titre: 'Sur la falaise' },
  { image: 'blocs/grand-cristal', titre: 'Grand château' },
]);

export const VICTOIRES = traduire(['Dans le mille !', 'Ding dong !', 'Bien visé !', 'Boum !']);

export const MOTS = traduire({
  atoi: 'À toi !',
  renards: 'Les renards visent…',
  coince: 'Ton canon est coincé.',
  coinces: 'Canon coincé, tu rejoues.',
  gele: 'Canon gelé, tu rejoues.',
  geleMoi: 'Ton canon est gelé.',
  coinceUn: 'Un canon coincé chez toi.',
  coincesUn: 'Un canon coincé en face.',
  bouclier: 'Ton bouclier a tenu !',
  bouclierEux: 'Bouclier ! Tir arrêté.',
  passera: 'Ton canon passera le prochain tour.',
  passeraLui: 'Son canon passera le prochain tour.',
  touche: 'Touche où il doit aller !',
  pluie: 'Pluie de carottes',
  pluiePrete: 'Pluie de carottes prête : touche les carottes !',
  geste: 'Tire ton doigt en arrière, puis lâche.',
  corrige: 'Trop court ? Tire plus loin. Trop bas ? Descends ton doigt.',
  perdu: 'Ta cloche a sonné…',
  revanche: 'Renforce ta base, et on y retourne.',
  trous: (n: number): string => t('La tour garde ses trous : il en reste {n} %.', { n }),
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
