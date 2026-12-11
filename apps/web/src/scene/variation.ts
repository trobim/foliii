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

export interface Variation {
  /** Étirement du corps (x largeur, y hauteur, z longueur), autour de 1. */
  echelle: [number, number, number];
  robe: Robe;
}

/**
 * Robes des héros : on les reconnaît toujours (Popcorn, vrai cochon de la famille : blanc,
 * gris-bleu sur le dessus de la tête et autour des yeux ; Chocolat : écaille de tortue foncée).
 * Les couleurs viennent du contenu (`HEROS[].couleurs`).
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

/**
 * Variation unique d'un cochon d'Inde. `couleurs` : celles du héros (contenu), utilisées si la
 * graine est celle d'un héros ; sinon la robe est tirée au hasard parmi les vraies robes.
 */
export function variationCochon(
  graine: string,
  couleurs?: { pelage: string; taches: string },
): Variation {
  const r = hasard(graine);
  const entre = (a: number, b: number) => a + (b - a) * r();
  const echelle: [number, number, number] = [
    entre(0.93, 1.07),
    entre(0.94, 1.06),
    entre(0.93, 1.08),
  ];
  const decalage: [number, number, number] = [entre(0, 100), entre(0, 100), entre(0, 100)];
  const frequence = entre(1.4, 3.2);
  const seuil = entre(0.42, 0.58);
  const heros = ROBES_HEROS[graine];
  if (heros && couleurs) {
    return {
      echelle,
      robe: {
        frequence,
        seuil,
        decalage,
        ...heros,
        couleurs: [couleurs.pelage, couleurs.taches, COULEURS_PELAGE.blanc],
      },
    };
  }
  const base = robeAuHasard(r);
  // Petite nuance propre à chacun : deux roux ne sont jamais exactement le même roux.
  const nuance = entre(0.92, 1.06);
  return {
    echelle,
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
