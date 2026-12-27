import { NOMS_SPECIAUX, type SpecialCadeau } from '@foliii/content/cadeauJour';
import { enPhrase, t, traduire, traduireListe } from '@foliii/langues';
import type { NomImage } from './images';
import type { Mission } from './regles';

type Explication = { readonly image: NomImage; readonly titre: string; readonly texte: string };

/** Ce qu'il faut faire dans chaque monde, dit en y entrant. */
export const MISSIONS_TEXTES: Readonly<Record<Mission, Explication>> = traduireListe({
  pots: {
    image: 'pot',
    titre: 'Casse les pots',
    texte: 'Aligne juste à côté d’un pot pour le casser.',
  },
  pasteques: {
    image: 'pasteque',
    titre: 'Fais rouler les pastèques',
    texte: 'Vide les cases sous elles : elles sortent par le bas du plateau.',
  },
  feuilles: {
    image: 'tas',
    titre: 'Balaie les feuilles',
    texte: 'Aligne sur une case couverte de feuilles pour la nettoyer.',
  },
  glace: {
    image: 'flocon',
    titre: 'Casse la glace',
    texte: 'Un aliment gelé ne bouge plus. Mets-le dans un alignement pour le libérer.',
  },
  grains: {
    image: 'grain-ferme',
    titre: 'Fais chauffer le maïs',
    texte: 'Aligne trois fois à côté d’un grain : il éclate en popcorn, et tout autour aussi !',
  },
  lianes: {
    image: 'liane',
    titre: 'Coupe les lianes',
    texte: 'Aligne un aliment pris dans une liane. Si tu n’en coupes pas, elles poussent !',
  },
  etoiles: {
    image: 'etoile',
    titre: 'La tête en bas',
    texte: 'À chaque coup, la gravité se retourne. Fais sortir les étoiles par le haut ou le bas.',
  },
});
/** Pour ceux qui n'ont que le son : « Pots à casser : 3 ». */
export const MISSIONS_NOMS: Readonly<Record<Mission, string>> = traduire({
  pots: 'Pots à casser',
  pasteques: 'Pastèques à sortir',
  feuilles: 'Feuilles à balayer',
  glace: 'Aliments gelés',
  grains: 'Grains à faire éclater',
  lianes: 'Lianes à couper',
  etoiles: 'Étoiles à sortir',
});

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<Record<number, readonly Explication[]>> = traduireListe({
  1: [
    {
      image: 'popcorn',
      titre: 'Popcorn a faim',
      texte: 'Aligne 3 aliments de sa bulle. Ventre plein : il saute et tout fait pop !',
    },
  ],
  2: [
    {
      image: 'botte',
      titre: 'Aligne 4',
      texte: 'Tu gagnes une botte de foin. Elle roule et emporte toute la ligne.',
    },
  ],
  3: [
    {
      image: 'mais',
      titre: 'Fais un L',
      texte: 'La boule de maïs éclate tout autour d’elle.',
    },
    {
      image: 'arc',
      titre: 'Aligne 5',
      texte: 'Échange le champignon arc-en-ciel avec un aliment : il disparaît partout.',
    },
  ],
  31: [
    {
      image: 'poupi',
      titre: 'Voilà Poupi',
      texte: 'Ventre plein, Poupi gèle le compteur : trois coups gratuits !',
    },
  ],
});

/** Le cadeau du jour, déjà sur le plateau quand le niveau commence. */
export const unCadeau = (
  cadeau: readonly SpecialCadeau[],
): { image: NomImage; titre: string; texte: string }[] =>
  cadeau[0]
    ? [
        {
          image: cadeau[0],
          titre: t('Ton cadeau du jour'),
          texte: t('Déjà sur le plateau : {liste}.', {
            liste: cadeau.map((c) => enPhrase(NOMS_SPECIAUX[c])).join(', '),
          }),
        },
      ]
    : [];

export const VICTOIRES = traduire(['Miam !', 'Régalé !', 'Quel festin !', 'Ventres pleins !']);

/** Les mots qui éclatent sur le plateau. */
export const CRIS = traduire({
  pop: 'POP !',
  poupi: 'Coups gratuits !',
  miam: 'Miam !',
  festin: 'Festin !',
  reste: (n: number): string => t('Encore {n} !', { n }),
});

/** La fenêtre « Du nouveau ! » : trois images, une phrase (à récrire à chaque mise à jour). */
export const NEUF = traduire({
  un: 'Défie un ami',
  deux: 'Même plateau',
  trois: 'Prends ta revanche',
  texte: 'Mêmes aliments, mêmes coups : regarde son score monter pendant que tu joues !',
});

export const MOTS = traduire({
  coup: 'coup',
  coups: 'coups',
  gratuits: 'gratuits',
  points: 'points',
  record: 'Nouveau record !',
  perdu: 'Encore faim !',
  petitCreux: 'Il restait un petit creux.',
  presque: 'Presque !',
  presqueTexte: 'Tout le monde a mangé, mais la mission n’est pas finie.',
  cadeau: (n: number): string => t('Tiens, {n} coups en plus pour la prochaine.', { n }),
  menu: 'Menu',
  aide: 'Aide',
  fermer: 'Fermer',
  ok: 'OK',
  suivant: 'Suivant',
  rejouer: 'Rejouer',
  carte: 'Carte',
  reprendre: 'Reprendre',
  retour: 'Retour',
  son: 'Son',
  musique: 'Musique',
  changer: 'Changer de jeu',
  reessayer: 'Réessayer',
  puzzle: 'Puzzle du jour',
  puzzleTexte: 'Le même pour tous tes copains. Qui fera le plus gros score ?',
  puzzleScore: (n: string): string => t('Ton meilleur score : {n}', { n }),
  jouer: 'Jouer',
  classement: 'Classement',
  gouter: (n: number): string => t('Goûter ({n})', { n }),
  gouterTexte: (coups: number): string =>
    t('Un goûter ? {n} coups en plus, tout de suite.', { n: coups }),
  gouters: (n: number): string => t('{n} {n|goûter|goûters}', { n }),
  horsLigne: 'Pas de réseau',
  horsLigneTexte: 'Les cadeaux arrivent par Internet. Vérifie ta connexion et réessaie.',
});

export const LOTO = traduire({
  choisis: 'Un grain par jour. Lequel fait pop ?',
  grain: (n: number): string => t('Grain {n}', { n }),
  dore: 'Le grain doré ! Il n’y en a presque jamais.',
  gagne: 'Pop ! C’est pour toi.',
  gouter: 'Un goûter donne 5 coups en plus quand tu n’en as plus.',
  demain: 'Reviens demain : un autre grain t’attend.',
  guirlande: (n: number, total: number): string =>
    t('Guirlande : {n} fleurs sur {total}', { n, total }),
  bouquet: 'Guirlande finie !',
});

export const RANGS = traduire({
  attente: 'Les scores arrivent…',
  panne: 'Les scores n’arrivent pas. Vérifie ta connexion et reviens.',
  seul: 'Ajoute des copains sur la page des jeux pour les défier ici.',
  absent: {
    semaine: 'Gagne un niveau pour entrer dans le classement.',
    toujours: 'Gagne un niveau pour entrer dans le classement.',
    puzzle: 'Gagne le puzzle du jour pour entrer dans le classement.',
  },
  doubler: (n: string, pseudo: string): string =>
    t('Encore {n} points pour doubler {pseudo}.', { n, pseudo }),
  premier: 'Personne devant toi. Garde ta place !',
});
