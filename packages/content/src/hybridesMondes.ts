/**
 * Les hybrides des mondes d'après la Neige (demande de Fabio, 25 décembre 2026 : « Do all of them.
 * And then the mixes in between the ones from all the worlds ») : un par race de la ferme et par
 * monde, puis un par duo de mondes. Règles : hybrides.ts.
 */
import { traduireListe } from '@foliii/langues';
import type { MondeId, NourritureId, TypeCochon, TypeId, VisuelType } from './index';
import { HYBRIDES_NEIGE } from './hybridesNeige';

/** Ce qui change d'un monde à l'autre ; le poil, la rareté et le plat préféré sont ceux de la race. */
interface Fiche {
  race: TypeId;
  id: TypeId;
  nom: string;
  particularite: string;
  teintes: readonly string[];
  robes: VisuelType['robes'];
  /** Le poil et ses couleurs, pour la description. */
  poil: string;
}

/** Les hybrides d'un monde : les mêmes que ceux de la Neige, race par race, avec leur fiche. */
const duMonde = (monde: MondeId, dos: string, fiches: readonly Fiche[]): readonly TypeCochon[] =>
  fiches.map(({ race, poil, teintes, robes, ...fiche }) => {
    const modele = HYBRIDES_NEIGE.find((h) => h.heritage === race);
    if (!modele) throw new Error(`Race sans hybride : ${race}`);
    return {
      ...modele,
      ...fiche,
      origine: monde,
      mondes: [monde],
      visuel: {
        ...modele.visuel,
        robes,
        teintes,
        description: `Cochon d’Inde rond en feutrine, ${poil}, ${dos}.`,
      },
    };
  });

export const HYBRIDES_VOLCAN = traduireListe(
  duMonde('volcan', 'couverture de lave aux veines dorées sur le dos', [
    {
      race: 'americain',
      id: 'flambeau',
      nom: 'Flambeau',
      particularite: 'Mi-Braise, mi-Américain : un petit feu qui trottine.',
      teintes: ['#f3d9a4', '#5c4038'],
      robes: ['unicolore', 'bicolore', 'ceinture'],
      poil: 'poil court crème et brun',
    },
    {
      race: 'abyssin',
      id: 'feufollet',
      nom: 'Feu follet',
      particularite: 'Mi-Braise, mi-Abyssin : une flamme danse dans chaque rosette.',
      teintes: ['#4a3b38', '#d9b48a'],
      robes: ['unicolore', 'bicolore', 'agouti'],
      poil: 'rosettes rondes charbon et sable',
    },
    {
      race: 'couronne',
      id: 'bougie',
      nom: 'Bougie',
      particularite: 'Mi-Braise, mi-Couronné : sa couronne ne s’éteint jamais.',
      teintes: ['#f6ead2', '#8a5a3c'],
      robes: ['unicolore', 'bicolore'],
      poil: 'poil court ivoire, rosette claire sur le front',
    },
    {
      race: 'teddy',
      id: 'bouillotte',
      nom: 'Bouillotte',
      particularite: 'Mi-Braise, mi-Teddy : le meilleur coussin de l’hiver.',
      teintes: ['#d9b48a', '#8f6248'],
      robes: ['unicolore', 'agouti'],
      poil: 'bouclettes sable',
    },
    {
      race: 'rex',
      id: 'dragonnet',
      nom: 'Dragonnet',
      particularite: 'Mi-Braise, mi-Rex : il ronfle, et ça fait des étincelles.',
      teintes: ['#4f4448', '#8d7f80'],
      robes: ['unicolore', 'agouti'],
      poil: 'poil très frisé gris de basalte',
    },
    {
      race: 'peruvien',
      id: 'coulee',
      nom: 'Coulée',
      particularite: 'Mi-Braise, mi-Péruvien : ses poils coulent comme de la lave.',
      teintes: ['#57413c', '#e2b77a'],
      robes: ['unicolore', 'bicolore'],
      poil: 'très longs poils sombres qui tombent',
    },
    {
      race: 'sheltie',
      id: 'phenix',
      nom: 'Phénix',
      particularite: 'Mi-Braise, mi-Sheltie : une cape de feu, façon oiseau de légende.',
      teintes: ['#e8c89a', '#6b3a2c'],
      robes: ['unicolore', 'bicolore'],
      poil: 'longue cape de poils blonds vers l’arrière',
    },
    {
      race: 'skinny',
      id: 'radiateur',
      nom: 'Radiateur',
      particularite: 'Mi-Braise, mi-Skinny : tout nu, mais jamais froid.',
      teintes: ['#f2c2b0', '#6b5a58'],
      robes: ['unicolore'],
      poil: 'presque sans poils, peau rose pêche',
    },
    {
      race: 'dore',
      id: 'soleil',
      nom: 'Soleil',
      particularite: 'Mi-Braise, mi-Doré : il se lève tard, lui aussi.',
      teintes: ['#e8b84a', '#fff1b8'],
      robes: ['unicolore'],
      poil: 'feutrine dorée qui brille',
    },
  ]),
);

export const HYBRIDES_JUNGLE = traduireListe(
  duMonde('jungle', 'couverture de feuilles et petites fleurs roses sur le dos', [
    {
      race: 'americain',
      id: 'palmier',
      nom: 'Palmier',
      particularite: 'Mi-Liane, mi-Américain : il fait de l’ombre à ses copains.',
      teintes: ['#c98a52', '#f3e2c0'],
      robes: ['unicolore', 'bicolore', 'ceinture'],
      poil: 'poil court noisette et crème',
    },
    {
      race: 'abyssin',
      id: 'broussaille',
      nom: 'Broussaille',
      particularite: 'Mi-Liane, mi-Abyssin : un peigne ? Quel peigne ?',
      teintes: ['#7a5236', '#d9b27a'],
      robes: ['unicolore', 'bicolore', 'agouti'],
      poil: 'rosettes rondes écorce et sable',
    },
    {
      race: 'couronne',
      id: 'nenuphar',
      nom: 'Nénuphar',
      particularite: 'Mi-Liane, mi-Couronné : une fleur posée sur le front.',
      teintes: ['#f3e2c0', '#b98a63'],
      robes: ['unicolore', 'bicolore'],
      poil: 'poil court crème, rosette claire sur le front',
    },
    {
      race: 'teddy',
      id: 'lichen',
      nom: 'Lichen',
      particularite: 'Mi-Liane, mi-Teddy : doux comme un tapis de mousse.',
      teintes: ['#cbb08a', '#8f6a48'],
      robes: ['unicolore', 'agouti'],
      poil: 'bouclettes beiges',
    },
    {
      race: 'rex',
      id: 'buisson',
      nom: 'Buisson',
      particularite: 'Mi-Liane, mi-Rex : à cache-cache, il triche sans le vouloir.',
      teintes: ['#6b4a3a', '#a57c56'],
      robes: ['unicolore', 'agouti'],
      poil: 'poil très frisé brun',
    },
    {
      race: 'peruvien',
      id: 'cascade',
      nom: 'Cascade',
      particularite: 'Mi-Liane, mi-Péruvien : ses poils tombent en chute libre.',
      teintes: ['#ead3a6', '#8a5a3c'],
      robes: ['unicolore', 'bicolore'],
      poil: 'très longs poils sable qui tombent',
    },
    {
      race: 'sheltie',
      id: 'canopee',
      nom: 'Canopée',
      particularite: 'Mi-Liane, mi-Sheltie : une cape haute comme les arbres.',
      teintes: ['#5a4030', '#d8b184'],
      robes: ['unicolore', 'bicolore'],
      poil: 'longue cape de poils bruns vers l’arrière',
    },
    {
      race: 'skinny',
      id: 'gecko',
      nom: 'Gecko',
      particularite: 'Mi-Liane, mi-Skinny : il ne colle pas aux murs. Dommage !',
      teintes: ['#f0c4ae', '#9a6a4c'],
      robes: ['unicolore'],
      poil: 'presque sans poils, peau pêche',
    },
    {
      race: 'dore',
      id: 'eldorado',
      nom: 'Eldorado',
      particularite: 'Mi-Liane, mi-Doré : le trésor caché de la jungle.',
      teintes: ['#e8b84a', '#fff1b8'],
      robes: ['unicolore'],
      poil: 'feutrine dorée qui brille',
    },
  ]),
);

export const HYBRIDES_ESPACE = traduireListe(
  duMonde('espace', 'couverture de ciel de nuit aux étoiles brodées sur le dos', [
    {
      race: 'americain',
      id: 'satellite',
      nom: 'Satellite',
      particularite: 'Mi-Comète, mi-Américain : il tourne toujours autour de la gamelle.',
      teintes: ['#d8d3dc', '#8a8296'],
      robes: ['unicolore', 'bicolore', 'ceinture'],
      poil: 'poil court gris de lune',
    },
    {
      race: 'abyssin',
      id: 'nebuleuse',
      nom: 'Nébuleuse',
      particularite: 'Mi-Comète, mi-Abyssin : ses rosettes tournent comme des galaxies.',
      teintes: ['#a58bb8', '#efe4f2'],
      robes: ['unicolore', 'bicolore', 'agouti'],
      poil: 'rosettes rondes lilas et blanc',
    },
    {
      race: 'couronne',
      id: 'jupiter',
      nom: 'Jupiter',
      particularite: 'Mi-Comète, mi-Couronné : une grande tache ronde sur le front.',
      teintes: ['#e6c49a', '#b8794f'],
      robes: ['unicolore', 'bicolore'],
      poil: 'poil court ocre, rosette claire sur le front',
    },
    {
      race: 'teddy',
      id: 'clairdelune',
      nom: 'Clair de lune',
      particularite: 'Mi-Comète, mi-Teddy : un doudou pour les nuits étoilées.',
      teintes: ['#e4dfe8', '#aaa2b6'],
      robes: ['unicolore', 'agouti'],
      poil: 'bouclettes gris perle',
    },
    {
      race: 'rex',
      id: 'asteroide',
      nom: 'Astéroïde',
      particularite: 'Mi-Comète, mi-Rex : plein de bosses, et tout doux.',
      teintes: ['#8b8190', '#c3b8c4'],
      robes: ['unicolore', 'agouti'],
      poil: 'poil très frisé gris',
    },
    {
      race: 'peruvien',
      id: 'meteore',
      nom: 'Météore',
      particularite: 'Mi-Comète, mi-Péruvien : sa traîne touche le sol.',
      teintes: ['#efe0c4', '#9b87a8'],
      robes: ['unicolore', 'bicolore'],
      poil: 'très longs poils crème qui tombent',
    },
    {
      race: 'sheltie',
      id: 'infini',
      nom: 'Infini',
      particularite: 'Mi-Comète, mi-Sheltie : sa cape n’en finit pas.',
      teintes: ['#6b5f7c', '#d9cfe0'],
      robes: ['unicolore', 'bicolore'],
      poil: 'longue cape de poils violets vers l’arrière',
    },
    {
      race: 'skinny',
      id: 'martien',
      nom: 'Martien',
      particularite: 'Mi-Comète, mi-Skinny : ni poils ni antennes, on a vérifié.',
      teintes: ['#efc3c6', '#a98aa8'],
      robes: ['unicolore'],
      poil: 'presque sans poils, peau rose',
    },
    {
      race: 'dore',
      id: 'supernova',
      nom: 'Supernova',
      particularite: 'Mi-Comète, mi-Doré : il brille même la nuit.',
      teintes: ['#e8b84a', '#fff1b8'],
      robes: ['unicolore'],
      poil: 'feutrine dorée qui brille',
    },
  ]),
);

/** Un mélange de deux mondes : un manteau de chaque côté du dos. */
interface FicheMelange {
  mondes: readonly [MondeId, MondeId];
  id: TypeId;
  nom: string;
  particularite: string;
  teintes: readonly string[];
  nourriturePreferee: NourritureId;
}

const FICHES_MELANGES: readonly FicheMelange[] = traduireListe([
  {
    mondes: ['neige', 'volcan'],
    id: 'vapeur',
    nom: 'Vapeur',
    particularite: 'Mi-glace, mi-feu : il fabrique son propre brouillard.',
    teintes: ['#e9e2dc', '#a9a0a6'],
    nourriturePreferee: 'granules',
  },
  {
    mondes: ['neige', 'jungle'],
    id: 'edelweiss',
    nom: 'Edelweiss',
    particularite: 'Mi-glace, mi-feuilles : la fleur qui pousse sous la neige.',
    teintes: ['#f0ead8', '#b9a58a'],
    nourriturePreferee: 'legumes',
  },
  {
    mondes: ['neige', 'espace'],
    id: 'aurore',
    nom: 'Aurore',
    particularite: 'Mi-glace, mi-étoiles : une nuit au pôle Nord, en peluche.',
    teintes: ['#e6e2ee', '#a79fbd'],
    nourriturePreferee: 'foin',
  },
  {
    mondes: ['volcan', 'jungle'],
    id: 'tropique',
    nom: 'Tropique',
    particularite: 'Mi-feu, mi-feuilles : les vacances d’été, sur quatre pattes.',
    teintes: ['#f1d9a8', '#a8714a'],
    nourriturePreferee: 'granules',
  },
  {
    mondes: ['volcan', 'espace'],
    id: 'bolide',
    nom: 'Bolide',
    particularite: 'Mi-feu, mi-étoiles : attention, il ne freine jamais.',
    teintes: ['#e2cfc4', '#7a6470'],
    nourriturePreferee: 'champignons-exotiques',
  },
  {
    mondes: ['jungle', 'espace'],
    id: 'luciole',
    nom: 'Luciole',
    particularite: 'Mi-feuilles, mi-étoiles : elle garde la lumière allumée.',
    teintes: ['#e9e0c8', '#98876f'],
    nourriturePreferee: 'legumes',
  },
]);

/**
 * Les mélanges de deux mondes. Leur page attend le monde qui s'ouvre en dernier (`origine`). Pas
 * d'`heritage` : au nid, avec une race de la ferme, ils font des bébés de cette race.
 */
export const MELANGES_MONDES: readonly TypeCochon[] = FICHES_MELANGES.map(
  ({ teintes, ...fiche }) => ({
    ...fiche,
    rarete: 'legendaire',
    origine: fiche.mondes[1],
    source: 'hybride',
    obtenable: true,
    visuel: {
      robes: ['unicolore', 'bicolore'],
      teintes,
      duvet: 0.35,
      description: `Cochon d’Inde rond en feutrine, un manteau de deux mondes sur le dos : ${fiche.nom}.`,
    },
  }),
);
