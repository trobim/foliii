import { TEINTES_GIVRE, TYPES, type TypeId, type VisuelType } from '@foliii/content';

/**
 * Chaque cochon d'Inde est unique (demande de Fabio) : même modèle et même duvet pour tous, mais
 * une robe (dessin et couleurs du pelage) et des proportions tirées d'une graine (l'identifiant
 * du cochon). Les robes sont celles des vrais cochons d'Inde. Fonctions pures, testées.
 */

/** Petit générateur pseudo-aléatoire reproductible (mulberry32) à partir d'un texte. */
export function hasard(graine: string): () => number {
  let h = 1779033703 ^ graine.length;
  for (let i = 0; i < graine.length; i++) {
    h = Math.imul(h ^ graine.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Robes de vrais cochons d'Inde :
 * - unicolore : une seule couleur ;
 * - bicolore : grandes taches de deux couleurs (écaille de tortue si elles sont petites) ;
 * - tricolore : trois couleurs en taches ;
 * - agouti : poil tiqueté (pointes foncées) et ventre plus clair ;
 * - masque : tête (dessus et tour des yeux) d'une autre couleur que le corps ;
 * - ceinture : une bande claire autour du milieu du corps ;
 * - rouan : couleur parsemée de petits points blancs.
 */
export const TYPES_ROBE = [
  'unicolore',
  'bicolore',
  'tricolore',
  'agouti',
  'masque',
  'ceinture',
  'rouan',
] as const;
export type TypeRobe = (typeof TYPES_ROBE)[number];

/** Couleurs de vrais pelages de cochons d'Inde. */
export const COULEURS_PELAGE = {
  blanc: '#f6f2ea',
  creme: '#efd9ae',
  sable: '#d9b07a',
  roux: '#cf7a36',
  rouge: '#a6512b',
  chocolat: '#5c3a29',
  noir: '#2b2421',
  ardoise: '#7b7880',
  lilas: '#b3a5aa',
  bleu: '#8e9aae',
} as const;
type NomCouleur = keyof typeof COULEURS_PELAGE;

type Trio = readonly [string, string, string];

/** Agoutis : couleur du poil, pointe tiquetée, ventre. */
const AGOUTIS: readonly Trio[] = [
  ['#b9864a', '#3b2a1d', '#e6c590'], // doré
  ['#a9a49b', '#3a3734', '#dcd7cb'], // argenté
  ['#8a5a3c', '#2f2119', '#c79a72'], // chocolat
  ['#c08560', '#6a4434', '#e8c3a2'], // cannelle
];

const TRICOLORES: readonly Trio[] = [
  [COULEURS_PELAGE.blanc, COULEURS_PELAGE.roux, COULEURS_PELAGE.noir],
  [COULEURS_PELAGE.blanc, COULEURS_PELAGE.sable, COULEURS_PELAGE.chocolat],
  [COULEURS_PELAGE.creme, COULEURS_PELAGE.rouge, COULEURS_PELAGE.noir],
  [COULEURS_PELAGE.blanc, COULEURS_PELAGE.lilas, COULEURS_PELAGE.roux],
];

export interface Robe {
  type: TypeRobe;
  /** Couleur principale, deuxième et troisième couleur (hexadécimal). */
  couleurs: [string, string, string];
  /** Liste blanche : bande blanche au milieu du front jusqu'au nez. */
  liste: boolean;
  /** Décalage du bruit qui dessine les taches : deux cochons n'ont jamais les mêmes. */
  decalage: [number, number, number];
  /** Taille des taches : plus c'est haut, plus elles sont petites (1,4 à 3,6). */
  frequence: number;
  /** Part de la deuxième couleur : plus c'est haut, moins il y a de taches (0,42 à 0,58). */
  seuil: number;
}

/**
 * Pelage (forme et duvet) propre à la race, sur le même modèle : on ne change jamais la
 * géométrie du fichier, seulement le dessin du shader et un léger gonflement des poils longs.
 * Jamais d'épi pointu (refusé par Fabio) : rosettes et couronne sont rondes et douces.
 */
export interface Pelage {
  /** Longueur du poil, 0 = presque nu (Skinny), 0,2 = court, 1 = très long (contenu). */
  duvet: number;
  /** Poil frisé (Teddy, Rex) : petites bouclettes douces dans le grain. */
  frise: boolean;
  /** Abyssin : tourbillons ronds sur tout le corps. */
  rosettes: boolean;
  /** Couronné : une rosette ronde et claire sur le front. */
  couronne: boolean;
  /** Doré : or doux qui brille, petites paillettes. */
  brillant: boolean;
  /** Poils longs (0 à 1) : mèches étirées et jupe de poils plus épaisse en bas du corps. */
  long: number;
  /** Mèches coiffées vers l'arrière (Sheltie) plutôt que tombantes (Péruvien). */
  arriere: boolean;
  /** Hybride Neige × Prairie : givre bleu sur le dos (couleurs claire et soutenue), ou rien. */
  givre?: readonly [string, string];
  /** Comète : étoiles brodées sur le dos, de cette couleur, ou rien. */
  etoiles?: string;
}

export interface Variation {
  /** Étirement du corps (x largeur, y hauteur, z longueur), autour de 1. */
  echelle: [number, number, number];
  robe: Robe;
  pelage: Pelage;
}

/**
 * Petits réglages de forme par race, sur le même modèle (x largeur, y hauteur, z longueur) :
 * Teddy et Rex plus ronds, poils longs plus larges et plus longs, Skinny un peu plus menu.
 */
const FORMES: Partial<Record<TypeId, { echelle: Vec3; arriere?: true }>> = {
  skinny: { echelle: [0.97, 0.97, 0.98] },
  teddy: { echelle: [1.05, 1.03, 0.97] },
  rex: { echelle: [1.03, 1.02, 0.98] },
  abyssin: { echelle: [1.03, 1.02, 1] },
  chocolat: { echelle: [1.03, 1.02, 1] },
  peruvien: { echelle: [1.08, 0.98, 1.1] },
  sheltie: { echelle: [1.05, 0.98, 1.12], arriere: true },
};

type Vec3 = [number, number, number];

/** La race qui donne la forme et le poil : un hybride garde ceux de sa race de la ferme. */
function raceDeForme(type?: TypeId): TypeId | undefined {
  const t = type ? TYPES.find((x) => x.id === type) : undefined;
  return t?.source === 'hybride' ? t.heritage : type;
}

/** Pelage d'une race, d'après son visuel (contenu) ; un type inconnu a le poil court. */
export function pelageDuType(type?: TypeId): Pelage {
  const t = type ? TYPES.find((x) => x.id === type) : undefined;
  const v = t?.visuel;
  const forme = raceDeForme(type);
  const duvet = v?.duvet ?? 0.2;
  return {
    duvet,
    frise: v?.frise === true,
    rosettes: v?.rosettes === true,
    couronne: v?.couronne === true,
    brillant: forme === 'dore',
    long: Math.min(1, Math.max(0, (duvet - 0.5) / 0.5)),
    arriere: (forme && FORMES[forme]?.arriere) === true,
    ...(t?.source === 'hybride' ? { givre: TEINTES_GIVRE } : {}),
    ...(v?.etoiles && v.teintes[1] ? { etoiles: v.teintes[1] } : {}),
  };
}

/**
 * Robes des héros : on les reconnaît toujours (Popcorn, vrai cochon de la famille : blanc,
 * gris-bleu sur le dessus de la tête et autour des yeux ; Chocolat : écaille de tortue foncée).
 * Les couleurs viennent du contenu (`TYPES[].visuel.teintes` du héros).
 */
const ROBES_HEROS: Record<string, Pick<Robe, 'type' | 'liste'> & Partial<Robe>> = {
  mimou: { type: 'bicolore', liste: true, frequence: 1.5, seuil: 0.58 },
  poupi: { type: 'bicolore', liste: false, frequence: 1.6, seuil: 0.46 },
  popcorn: { type: 'masque', liste: false },
  chocolat: { type: 'bicolore', liste: false, frequence: 3.6, seuil: 0.5 },
};

export function estHeros(graine: string): boolean {
  return Object.hasOwn(ROBES_HEROS, graine);
}

/** Fonce ou éclaircit une couleur hexadécimale (facteur autour de 1). */
export function nuancer(hex: string, facteur: number): string {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  const c = (d: number) =>
    Math.round(Math.min(255, Math.max(0, ((n >> d) & 255) * facteur)))
      .toString(16)
      .padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
}

function tirer<T>(r: () => number, liste: readonly T[]): T {
  const x = liste[Math.floor(r() * liste.length)];
  if (x === undefined) throw new Error('liste vide');
  return x;
}

/** Robe tirée au hasard pour un cochon d'Inde qui n'est pas un héros. */
function robeAuHasard(r: () => number): Pick<Robe, 'type' | 'couleurs' | 'liste'> {
  const C = COULEURS_PELAGE;
  const coul = (noms: readonly NomCouleur[]): string => C[tirer(r, noms)];
  const foncees: NomCouleur[] = ['roux', 'rouge', 'chocolat', 'noir', 'ardoise', 'bleu', 'sable'];
  const type = tirer(r, TYPES_ROBE);
  const liste = type !== 'agouti' && r() < 0.3;
  switch (type) {
    case 'unicolore':
      return {
        type,
        liste,
        couleurs: [coul([...foncees, 'creme', 'lilas', 'blanc']), C.blanc, C.blanc],
      };
    case 'bicolore': {
      const a = r() < 0.6 ? C.blanc : coul(['creme', 'sable', 'roux']);
      const b = coul(foncees.filter((x) => C[x] !== a));
      return { type, liste, couleurs: r() < 0.5 ? [a, b, C.blanc] : [b, a, C.blanc] };
    }
    case 'tricolore':
      return { type, liste, couleurs: [...tirer(r, TRICOLORES)] };
    case 'agouti':
      return { type, liste, couleurs: [...tirer(r, AGOUTIS)] };
    case 'masque':
    case 'ceinture':
      return { type, liste, couleurs: [coul(['blanc', 'blanc', 'creme']), coul(foncees), C.blanc] };
    case 'rouan':
      return {
        type,
        liste,
        couleurs: [coul(['noir', 'rouge', 'chocolat', 'ardoise', 'roux']), C.blanc, C.blanc],
      };
  }
}

/** Luminosité perçue d'une couleur hexadécimale (0 à 1). */
function clarte(hex: string): number {
  const n = Number.parseInt(hex.replace('#', ''), 16);
  return (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
}

/**
 * Robe tirée parmi celles de la race (`visuel.robes`), avec ses teintes (`visuel.teintes`, la
 * première dominante). Les teintes manquantes sont complétées par de vraies couleurs de pelage.
 */
function robeDuVisuel(
  r: () => number,
  visuel: VisuelType,
): Pick<Robe, 'type' | 'couleurs' | 'liste'> {
  const C = COULEURS_PELAGE;
  const teintes = visuel.teintes.length > 0 ? visuel.teintes : [C.sable];
  const type = tirer(r, visuel.robes);
  // La première teinte est dominante une fois sur deux, sinon une autre teinte de la race.
  // (Une Comète est toujours bleu nuit : l'autre teinte est celle de ses étoiles.)
  const dominante = r() < 0.5 || visuel.etoiles ? (teintes[0] ?? C.sable) : tirer(r, teintes);
  const autres = teintes.filter((t) => t !== dominante);
  const seconde = autres.length > 0 ? tirer(r, autres) : C.blanc;
  const troisieme =
    autres.find((t) => t !== seconde) ?? (clarte(seconde) > 0.6 ? C.chocolat : C.blanc);
  const parClarte = [dominante, seconde].sort((a, b) => clarte(b) - clarte(a));
  const claire = parClarte[0] ?? C.blanc;
  const foncee = parClarte[1] ?? C.chocolat;
  // Pas de liste sous la rosette du Couronné (les deux ensemble font un trou de serrure).
  const liste = type !== 'agouti' && type !== 'unicolore' && !visuel.couronne && r() < 0.25;
  switch (type) {
    case 'unicolore':
      return { type, liste, couleurs: [dominante, seconde, C.blanc] };
    case 'bicolore':
      return { type, liste, couleurs: [dominante, seconde, C.blanc] };
    case 'tricolore':
      return { type, liste, couleurs: [dominante, seconde, troisieme] };
    case 'agouti':
      // Poil de la couleur dominante, pointes plus foncées, ventre plus clair.
      return {
        type,
        liste,
        couleurs: [dominante, nuancer(dominante, 0.42), melangeHex(dominante, C.creme, 0.55)],
      };
    case 'masque':
      return { type, liste, couleurs: [claire, foncee, C.blanc] };
    case 'ceinture':
      return { type, liste, couleurs: [claire, foncee, C.blanc] };
    case 'rouan':
      return {
        type,
        liste,
        couleurs: [clarte(dominante) > 0.7 ? foncee : dominante, C.blanc, C.blanc],
      };
  }
}

/** Mélange de deux couleurs hexadécimales (t = 0 : `a`, t = 1 : `b`). */
export function melangeHex(a: string, b: string, t: number): string {
  const na = Number.parseInt(a.replace('#', ''), 16);
  const nb = Number.parseInt(b.replace('#', ''), 16);
  const c = (d: number) =>
    Math.round(((na >> d) & 255) * (1 - t) + ((nb >> d) & 255) * t)
      .toString(16)
      .padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
}

/**
 * Variation unique d'un cochon d'Inde, tirée de sa graine (son identifiant).
 * - Un héros (graine `popcorn`, `chocolat`…) garde toujours sa robe fixe et ses couleurs.
 * - Sinon, avec `type`, la robe est tirée parmi celles de la race (contenu) ; sans type, parmi
 *   toutes les vraies robes.
 * Le pelage (duvet, rosettes, poils longs…) et la forme suivent la race.
 */
export function variationCochon(graine: string, type?: TypeId): Variation {
  const r = hasard(graine);
  const entre = (a: number, b: number) => a + (b - a) * r();
  const typeReel = type ?? (estHeros(graine) ? (graine as TypeId) : undefined);
  const race = raceDeForme(typeReel);
  const forme = race ? FORMES[race]?.echelle : undefined;
  const echelle: Vec3 = [
    entre(0.93, 1.07) * (forme?.[0] ?? 1),
    entre(0.94, 1.06) * (forme?.[1] ?? 1),
    entre(0.93, 1.08) * (forme?.[2] ?? 1),
  ];
  const decalage: Vec3 = [entre(0, 100), entre(0, 100), entre(0, 100)];
  const frequence = entre(1.4, 3.2);
  const seuil = entre(0.42, 0.58);
  const pelage = pelageDuType(typeReel);
  const heros = ROBES_HEROS[graine];
  const visuelHeros = TYPES.find((t) => t.id === graine)?.visuel;
  if (heros && visuelHeros) {
    const [pelageHeros = COULEURS_PELAGE.blanc, taches = COULEURS_PELAGE.chocolat] =
      visuelHeros.teintes;
    return {
      echelle,
      pelage: pelageDuType(graine as TypeId),
      robe: {
        frequence,
        seuil,
        decalage,
        ...heros,
        couleurs: [pelageHeros, taches, COULEURS_PELAGE.blanc],
      },
    };
  }
  const visuel = typeReel ? TYPES.find((t) => t.id === typeReel)?.visuel : undefined;
  const base = visuel ? robeDuVisuel(r, visuel) : robeAuHasard(r);
  // Petite nuance propre à chacun : deux roux ne sont jamais exactement le même roux.
  // Le Doré reste d'or (nuance plus faible).
  const nuance = pelage.brillant ? entre(0.97, 1.03) : entre(0.92, 1.06);
  return {
    echelle,
    pelage,
    robe: {
      ...base,
      couleurs: [
        nuancer(base.couleurs[0], nuance),
        nuancer(base.couleurs[1], nuance),
        nuancer(base.couleurs[2], nuance),
      ],
      decalage,
      frequence,
      seuil,
    },
  };
}
