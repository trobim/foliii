/** Les cochons d'Inde qu'on pose, et le maïs qui rapporte. */
export type Defenseur = 'mais' | 'bebe' | 'geant' | 'mimou' | 'chocolat' | 'popcorn' | Renfort;
/** Les gardes qu'on ne trouve que dans leur monde. */
export type Renfort =
  | 'patissier'
  | 'infirmiere'
  | 'tambour'
  | 'ninja'
  | 'jumeaux'
  | 'poupi'
  | 'mineur'
  | 'piquou'
  | 'astronaute';
/** Ceux qui veulent le foin. */
export type Ennemi =
  'carotte' | 'robot' | 'renard' | 'pot' | 'traineau' | 'geante' | 'carottine' | 'boss' | 'taupe';
/** Ceux qu'on peut envoyer chez un ami, et la case où on les pose (`rang * COLONNES + colonne`). */
export type Attaquant = 'carotte' | 'robot' | 'renard' | 'pot' | 'traineau' | 'geante';
export type Pose = [qui: Attaquant, place: number];
/**
 * Un geste d'une défense : le numéro du pas, puis `0, popcorn ramassé, 0`, `1, place du garde dans
 * l'équipe, case` ou `2, garde rappelé, 0`.
 */
export type Geste = [pas: number, quoi: 0 | 1 | 2, a: number, b: number];
/** Les sortes de niveau : garder la grange, ou une épreuve qui se joue tout autrement. */
export type Genre = 'garde' | 'quilles' | 'train' | 'pasteque' | 'cache';
/** Ce qui roule : une botte rebondit, Grosse Touffe traverse tout, le gros grain éclate. */
export type Boulet = 'botte' | 'touffe' | 'petard';
/** Ce qui attend dans le petit train, ou dans la file du bowling. */
export type Colis = Defenseur | Boulet;
/** Ce qui peut arriver au milieu d'un niveau. */
export type Imprevu = 'vent' | 'cadeau' | 'dore';
/** Ce que Piquou a mis dans son cadeau. */
export type Contenu = 'popcorn' | 'lianes' | 'bottes';
export type Surprise =
  'aucune' | 'brume' | 'rochers' | 'carottes' | 'renards' | 'aspirateurs' | 'pluie';
/** La lumière du jardin ; les autres mondes ont leur propre dessin. */
export type Ambiance = 'jour' | 'soir' | 'nuit';
export type Monde = 'jardin' | 'foret' | 'minuit' | 'neige' | 'volcan' | 'espace';
/** Ce que le terrain d'un monde a de particulier. */
export interface Terrain {
  readonly quoi: 'riviere' | 'nuit' | 'glace' | 'geysers' | 'portails';
  /** Les rangs des rondins, de la glace, ou des deux premiers portails. */
  readonly rangs: readonly number[];
  /** Nénuphars, champignons, boules de neige ou geysers (`rang * COLONNES + colonne`). */
  readonly cases: readonly number[];
}

export interface Arrivee {
  /** En secondes depuis le début du niveau. */
  readonly t: number;
  readonly qui: Ennemi;
  readonly rang: number;
  /** Il vient de la gauche et marche vers la droite (la pastèque géante). */
  readonly gauche?: true;
  /** La colonne de son terrier (cache-cache). */
  readonly col?: number;
}
export interface Niveau {
  readonly numero: number;
  /** Un défi : les gestes se notent, et on joue jusqu'à la dernière botte de foin. */
  readonly defi?: true;
  readonly genre: Genre;
  readonly surprise: Surprise;
  readonly ambiance: Ambiance;
  readonly monde: Monde;
  readonly terrain: Terrain | null;
  /** Cases où l'on ne peut rien poser (`rang * COLONNES + colonne`). */
  readonly rochers: readonly number[];
  readonly equipe: readonly Defenseur[];
  readonly arrivees: readonly Arrivee[];
  /** Les moments où une grosse vague est annoncée. */
  readonly vagues: readonly number[];
  readonly imprevus: readonly { readonly t: number; readonly quoi: Imprevu }[];
}

export interface Garde {
  readonly id: number;
  readonly qui: Defenseur;
  readonly rang: number;
  readonly col: number;
  pv: number;
  /** Secondes avant de pouvoir agir de nouveau. */
  attente: number;
  /** Popcorn est en l'air : secondes avant l'impact, et l'ennemi visé. */
  vol: number;
  cible: number;
}
export interface Intrus {
  readonly id: number;
  readonly qui: Ennemi;
  rang: number;
  /** En rangs : il vient d'en changer et n'y est pas encore tout à fait. */
  y: number;
  /** Position en cases : 0 = bord de la grange, COLONNES = bord de la haie. */
  x: number;
  pv: number;
  /** Le pot de fleurs sur la tête. */
  casque: number;
  /** Secondes encore prisonnier des lianes. */
  tenu: number;
  /** Secondes encore ébloui par un champignon. */
  ebloui: number;
  /** Secondes encore en l'air, lancé par un geyser. */
  vole: number;
  /** Secondes encore dans un glaçon, et encore à glisser avec. */
  gele: number;
  glisse: number;
  /** 1 : une bulle le ramène à la haie. */
  bulle: number;
  /** Le renard saute une seule fois. */
  saut: boolean;
  /** Secondes de bond restantes (il est en l'air). */
  bond: number;
  /** Il pousse un défenseur en ce moment. */
  pousse: boolean;
  /** Le boss crache un petit de temps en temps ; au cache-cache, le temps qu'il reste dehors. */
  attente: number;
  /** Secondes depuis qu'il est là. */
  sorti: number;
  /** 1 : il marche vers la droite ; -1 : vers la gauche, comme presque toujours. */
  sens: 1 | -1;
}
export interface Pepin {
  readonly id: number;
  /** Un pépin tiré dans le dos touche ceux qui sont déjà passés. */
  readonly qui: 'pepin' | 'dos' | 'tarte';
  rang: number;
  readonly sens: 1 | -1;
  x: number;
}
/** Un colis du petit train ou de la file du bowling. */
export interface Wagon {
  readonly id: number;
  readonly qui: Colis;
}
/** Un champignon, une boule de neige ou un geyser : une case du terrain qu'on touche. */
export interface Objet {
  readonly rang: number;
  readonly col: number;
  /** Secondes avant qu'il soit prêt. */
  attente: number;
  /** Secondes encore allumé, ou à fumer. */
  actif: number;
}
export interface Boule {
  readonly id: number;
  readonly qui: Boulet | 'neige';
  x: number;
  /** En rangs, entre 0 et RANGS : une botte part en biais quand elle touche quelqu'un. */
  y: number;
  vy: number;
  /** Ceux qu'elle a déjà bousculés. */
  touches: number[];
}
/** Un popcorn posé dans l'herbe, à toucher. */
export interface Grain {
  readonly id: number;
  /** En cases ; `x` de 0 à COLONNES, `y` de 0 à RANGS. */
  x: number;
  y: number;
  reste: number;
}
export interface Botte {
  /** null : elle attend encore. */
  x: number | null;
  /** Un portail peut la faire changer de rang en route. */
  rang: number;
  partie: boolean;
}

/** Ce qui vient de se passer, pour les images et les sons. */
export type Evenement =
  | { quoi: 'grain'; id: number; de: number | null }
  | { quoi: 'aspire'; id: number; par: number }
  | { quoi: 'crache'; garde: number }
  | { quoi: 'flamme'; garde: number }
  | { quoi: 'agit'; garde: number }
  | { quoi: 'soin'; garde: number }
  | { quoi: 'tambour'; garde: number }
  | { quoi: 'ninja'; garde: number; rang: number; x: number }
  | { quoi: 'gel'; garde: number }
  | { quoi: 'fond'; intrus: number }
  | { quoi: 'jaillit'; garde: number }
  | { quoi: 'bulle'; garde: number; intrus: number }
  | { quoi: 'plop'; intrus: number }
  | { quoi: 'tarte'; x: number; rang: number }
  | { quoi: 'lianes'; garde: number; intrus: number }
  | { quoi: 'saute'; garde: number; intrus: number }
  | { quoi: 'choc'; garde: number; rang: number; x: number }
  | { quoi: 'touche'; intrus: number }
  | { quoi: 'casse'; intrus: number }
  | { quoi: 'bond'; intrus: number }
  | { quoi: 'battu'; intrus: Intrus }
  | { quoi: 'miam'; garde: number; x: number }
  | { quoi: 'rentre'; garde: Garde }
  | { quoi: 'botte'; rang: number }
  | { quoi: 'lance'; boule: number }
  | { quoi: 'eclate'; x: number; y: number }
  | { quoi: 'croque'; intrus: Intrus; reste: number }
  | { quoi: 'tape'; intrus: Intrus }
  | { quoi: 'file'; intrus: Intrus; vole: number | null }
  | { quoi: 'oups'; intrus: Intrus }
  | { quoi: 'merci'; intrus: Intrus }
  | { quoi: 'allume'; rang: number; col: number }
  | { quoi: 'geyser'; rang: number; col: number }
  | { quoi: 'portail'; x: number; rang: number }
  | { quoi: 'bouge' }
  | { quoi: 'vent' }
  | { quoi: 'cadeau' }
  | { quoi: 'colis' }
  | { quoi: 'ouvert'; contenu: Contenu; x: number; y: number }
  | { quoi: 'dore' }
  | { quoi: 'pris'; x: number; rang: number }
  | { quoi: 'vague'; derniere: boolean }
  | { quoi: 'fin' };

export interface Partie {
  readonly niveau: Niveau;
  t: number;
  /** Combien de fois elle a avancé. */
  pas: number;
  /** Pendant un défi, tout ce que le joueur a fait. */
  gestes: Geste[];
  popcorn: number;
  /** Secondes avant de pouvoir reposer chaque sorte. */
  recharge: Partial<Record<Defenseur, number>>;
  gardes: Garde[];
  intrus: Intrus[];
  pepins: Pepin[];
  grains: Grain[];
  /** Cinq bottes de foin : autant de vies, dans toutes les sortes de niveau. */
  bottes: Botte[];
  boules: Boule[];
  objets: Objet[];
  /** Les deux rangs reliés, et les secondes avant qu'ils changent. */
  portails: [number, number] | null;
  bouge: number;
  /** Le petit train, ou la file du bowling. */
  wagons: Wagon[];
  prochainWagon: number;
  attenteWagon: number;
  /** Un cran par échec de suite, là où le popcorn n'achète rien. */
  aide: number;
  /** Cache-cache : ceux qu'on a laissés filer depuis la dernière botte volée. */
  rates: number;
  prochainImprevu: number;
  /** Secondes de vent restantes. */
  vent: number;
  /** Le cadeau de Piquou, en cases ; il s'envole s'il attend trop. */
  cadeau: { x: number; y: number; reste: number } | null;
  /** Le renard doré, et combien de fois on peut encore le toucher. */
  dore: { x: number; readonly rang: number; coups: number } | null;
  prochaine: number;
  prochaineVague: number;
  prochainGrain: number;
  /** Popcorns ramassés depuis le début. */
  ramasses: number;
  battus: number;
  fin: 'gagne' | 'perdu' | null;
  /** Le rang par où le foin est parti. */
  rangPerdu: number;
  id: number;
  hasard: number;
  evenements: Evenement[];
}
