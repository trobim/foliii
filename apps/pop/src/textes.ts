import { NOMS_SPECIAUX, type SpecialCadeau } from '@foliii/content/cadeauJour';
import type { NomImage } from './images';
import type { Monde } from './regles';

export const MONDES_NOMS: Readonly<Record<Monde, string>> = {
  jardin: 'Jardin',
  neige: 'Neige',
  volcan: 'Volcan',
  jungle: 'Jungle',
  espace: 'Espace',
};

/** Ce qu'on explique, au premier niveau où ça sert. Une image, un titre, une phrase. */
export const NOUVEAUTES: Readonly<
  Record<number, readonly { image: NomImage; titre: string; texte: string }[]>
> = {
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
  6: [
    {
      image: 'pot',
      titre: 'Des pots',
      texte: 'Ils prennent de la place. Aligne juste à côté pour les casser.',
    },
  ],
  11: [
    {
      image: 'igloo',
      titre: 'Ça gèle',
      texte: 'Un aliment gelé ne bouge plus. Mets-le dans un alignement pour le libérer.',
    },
    {
      image: 'poupi',
      titre: 'Voilà Poupi',
      texte: 'Ventre plein, Poupi gèle le compteur : trois coups gratuits !',
    },
  ],
};

/** Le cadeau du jour, déjà sur le plateau quand le niveau commence. */
export const unCadeau = (
  cadeau: readonly SpecialCadeau[],
): { image: NomImage; titre: string; texte: string }[] =>
  cadeau[0]
    ? [
        {
          image: cadeau[0],
          titre: 'Ton cadeau du jour',
          texte: `Déjà sur le plateau : ${cadeau.map((c) => NOMS_SPECIAUX[c].toLowerCase()).join(', ')}.`,
        },
      ]
    : [];

export const VICTOIRES = ['Miam !', 'Régalé !', 'Quel festin !', 'Ventres pleins !'] as const;

/** Les mots qui éclatent sur le plateau. */
export const CRIS = {
  pop: 'POP !',
  poupi: 'Coups gratuits !',
  miam: 'Miam !',
  festin: 'Festin !',
} as const;

export const MOTS = {
  coup: 'coup',
  coups: 'coups',
  gratuits: 'gratuits',
  points: 'points',
  record: 'Nouveau record !',
  perdu: 'Encore faim !',
  petitCreux: 'Il restait un petit creux.',
  cadeau: (n: number): string => `Tiens, ${n} coups en plus pour la prochaine.`,
  pause: 'Pause',
  menu: 'Menu',
  ok: 'OK',
  suivant: 'Suivant',
  rejouer: 'Rejouer',
  recommencer: 'Recommencer',
  carte: 'Carte',
  reprendre: 'Reprendre',
  retour: 'Retour',
  son: 'Son',
  musique: 'Musique',
  oui: 'oui',
  non: 'non',
  changer: 'Changer de jeu',
} as const;
