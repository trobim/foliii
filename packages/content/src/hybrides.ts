/* ============================================================================
 * Les hybrides : Neige × Prairie (demande de Fabio, 25 décembre 2026).
 *
 * Règle pour un enfant : « Fais dormir au nid un copain de la Neige (un Givre, ou Poupi) avec un
 * cochon d'Inde de la ferme : le bébé peut naître mi-ferme, mi-glace. Il y en a un par race ! »
 *
 * - Chaque race de la ferme a SON hybride : le même poil (rosettes, bouclettes, longue cape…),
 *   ses couleurs à elle, et du givre bleu qui descend du dos.
 * - Popcorn compte comme un Américain, Chocolat comme un Abyssin, Poupi comme un Givre
 *   (`TYPES[].heritage`).
 * - Un hybride adulte compte au nid comme sa race de la ferme (`heritage`) : la glace vient
 *   toujours d'un Givre ou de Poupi, jamais de deux hybrides.
 * - Dans le code, ce sont des recettes comme les autres (RECETTES) : au carnet, des « Secrets ».
 *
 * Comme neige.ts, ce fichier n'importe que des types de ./index (sinon boucle d'import).
 * ========================================================================== */
import type { Recette, TypeCochon } from './index';

/** Le givre du dos, commun à tous les hybrides : clair au milieu, plus bleu sur le bord. */
export const TEINTES_GIVRE = ['#a9dcf8', '#6fb6ea'] as const;

/** Les pages du carnet des hybrides, dans l'ordre des races de la ferme. */
export const TYPES_HYBRIDES: readonly TypeCochon[] = [
  {
    id: 'granite',
    nom: 'Granité',
    rarete: 'rare',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Américain : orange dessous, glacé dessus.',
    nourriturePreferee: 'foin',
    heritage: 'americain',
    visuel: {
      robes: ['unicolore', 'bicolore', 'ceinture'],
      teintes: ['#e27a24', '#f2b366'],
      duvet: 0.2,
      description:
        'Cochon d’Inde rond en feutrine, poil court orange et abricot, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'bourrasque',
    nom: 'Bourrasque',
    rarete: 'rare',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Abyssin : une tempête de neige dans chaque rosette.',
    nourriturePreferee: 'legumes',
    heritage: 'abyssin',
    visuel: {
      robes: ['unicolore', 'bicolore', 'agouti'],
      teintes: ['#8a5a3c', '#c9925f'],
      duvet: 0.4,
      rosettes: true,
      description:
        'Cochon d’Inde rond en feutrine, rosettes rondes brunes et caramel, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'diademe',
    nom: 'Diadème',
    rarete: 'rare',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Couronné : sa couronne est en neige, évidemment.',
    nourriturePreferee: 'granules',
    heritage: 'couronne',
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes: ['#f3d9a4', '#c8662a'],
      duvet: 0.2,
      couronne: true,
      description:
        'Cochon d’Inde rond en feutrine crème, rosette de neige sur le front, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'polaire',
    nom: 'Polaire',
    rarete: 'rare',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Teddy : aussi doux que la couverture du même nom.',
    nourriturePreferee: 'foin',
    heritage: 'teddy',
    visuel: {
      robes: ['unicolore', 'agouti'],
      teintes: ['#b07a4f', '#d9b48a'],
      duvet: 0.3,
      frise: true,
      description:
        'Cochon d’Inde très rond en feutrine bouclette caramel, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'mammouth',
    nom: 'Mammouth',
    rarete: 'epique',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Rex : un mammouth, mais en format de poche.',
    nourriturePreferee: 'granules',
    heritage: 'rex',
    visuel: {
      robes: ['unicolore', 'agouti'],
      teintes: ['#6b4a3a', '#c9a27e'],
      duvet: 0.3,
      frise: true,
      description:
        'Cochon d’Inde rond en feutrine très frisée brun chocolat, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'avalanche',
    nom: 'Avalanche',
    rarete: 'epique',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Péruvien : ses poils dévalent jusqu’au sol.',
    nourriturePreferee: 'legumes',
    heritage: 'peruvien',
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes: ['#e2b77a', '#8a5a3c'],
      duvet: 1,
      description:
        'Cochon d’Inde en feutrine aux très longs poils sable qui tombent, givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'boreal',
    nom: 'Boréal',
    rarete: 'epique',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Sheltie : une cape de glace, façon roi du Nord.',
    nourriturePreferee: 'foin',
    heritage: 'sheltie',
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes: ['#4a3b2c', '#e8c89a'],
      duvet: 0.8,
      description:
        'Cochon d’Inde en feutrine, longue cape de poils bruns vers l’arrière, givre bleu glacé dessus.',
    },
  },
  {
    id: 'glagla',
    nom: 'Glagla',
    rarete: 'epique',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Skinny : tout nu dans la neige, quelle idée !',
    nourriturePreferee: 'legumes',
    heritage: 'skinny',
    visuel: {
      robes: ['unicolore'],
      teintes: ['#f2c2b0', '#8a5a3c'],
      duvet: 0.02,
      description:
        'Cochon d’Inde rond presque sans poils, peau rose pêche, léger givre bleu glacé sur le dos.',
    },
  },
  {
    id: 'pepite',
    nom: 'Pépite',
    rarete: 'legendaire',
    origine: 'neige',
    source: 'hybride',
    obtenable: true,
    particularite: 'Mi-Givre, mi-Doré : de l’or pris dans la glace. Un trésor !',
    nourriturePreferee: 'champignons-exotiques',
    heritage: 'dore',
    visuel: {
      robes: ['unicolore'],
      teintes: ['#e8b84a', '#fff1b8'],
      duvet: 0.3,
      description:
        'Cochon d’Inde rond en feutrine dorée qui brille, givre bleu glacé scintillant sur le dos.',
    },
  },
];

/**
 * Chance (en %) que chaque bébé d'un duo Neige × Prairie soit l'hybride, selon la rareté de
 * l'hybride. Portée de 2 en moyenne : avec une race courante, la première portée en donne un
 * environ deux fois sur trois.
 */
export const CHANCES_HYBRIDE = { rare: 40, epique: 30, legendaire: 15 } as const;

const chance = (t: TypeCochon) =>
  t.rarete === 'legendaire' || t.rarete === 'epique' || t.rarete === 'rare'
    ? CHANCES_HYBRIDE[t.rarete]
    : CHANCES_HYBRIDE.rare;

/** Un secret du carnet par hybride : Givre + sa race de la ferme. */
export const RECETTES_HYBRIDES: readonly Recette[] = TYPES_HYBRIDES.map((t) => ({
  parents: ['givre', t.heritage!],
  resultat: t.id,
  chance: chance(t),
}));

/** Textes du carnet (70 caractères au plus). */
export const TEXTES_HYBRIDES = {
  /** Page cachée, porte de glace ouverte : comment l'obtenir. */
  indice: 'Un copain de la Neige + un cochon d’Inde de la ferme, au nid…',
} as const;
