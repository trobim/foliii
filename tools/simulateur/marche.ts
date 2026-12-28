/**
 * Simulateur J3 : le marché du village (naissances avec le nid + villageois + envies + quêtes).
 * Lance : node tools/simulateur/marche.ts [parties] [minutes]
 * Tous les chiffres de jeu viennent de packages/content (MARCHE, ACHATS, NIVEAUX, XP, ENVIES,
 * QUETES, REPRODUCTION) ; seul le « comportement de l'enfant » (JOUEUR ci-dessous) est une
 * hypothèse du simulateur. La vraie règle vit dans packages/game-core.
 *
 * Résultats (5 000 parties de 180 min de jeu continu, 12 décembre 2026, chiffres finaux) :
 * - 1re vente : 4 min (le 1er bébé, à une commande « bébé ») ; mangeoire achetée vers 10 min
 *   (25 % : 6 min, 75 % : 20 min ; après 1 à 3 ventes et 3 quêtes) ; abreuvoir vers 22 min ;
 *   cabane +4 vers 94 min (86 % des parties en 3 h).
 * - Niveaux (médianes) : N2 9,5 min, N3 39 min, N4 79 min, N5 124 min (~2 h ; 97 % en 3 h).
 *   XP médiane : 150 à 30 min, 235 à 1 h, 400 à 2 h, 565 à 3 h.
 * - Pièces gagnées : ~200 la 1re heure (dont 75 de quêtes), puis ~110 à 120 par heure.
 * - Commandes faisables à l'arrivée du villageois : 65 % (bébé 100 %, race 35 %,
 *   très content 33 %, rareté 10 %) ; 93 % des cochons d'Inde confiés remplissent la commande.
 *   ~41 villageois repartent « À demain ! » en 3 h, sans pénalité.
 * - XP : envies 39 %, ventes 29 %, naissances 19 %, quêtes 13 %.
 * - Une récompense (vente, envie, quête, naissance) toutes les 2,3 min en médiane, 90 % des
 *   écarts sous 4,5 min.
 * Cabane en 4 niveaux (12 décembre 2026, 5 000 parties de 600 min, l'enfant garde au plus
 * 4 bébés) : N6 vers 184 min, N7 vers 259 min ; cabane à étage (300 pièces) achetée vers
 * 229 min (~3 h 50, 25 % : 199, 75 % : 259), manoir (500 pièces) vers 424 min (~7 h, 25 % : 379,
 * 75 % : 457 ; 99,9 % en 10 h). Pièces : ~130 à 160 par heure après la 1re heure (plus de
 * places = plus de bébés à confier). Récompense toutes les 2,3 min en médiane.
 * Cache-cache avec Chocolat (15 décembre 2026, 3 000 parties de 180 min ; une partie toutes les
 * 15 min dès le niveau 2, gagnée 85 % du temps, 3 récompensées de 15 pièces) : 45 pièces, toutes
 * dans la 1re heure (239 au lieu de 197) ; mangeoire 9 min au lieu de 11, abreuvoir 19 au lieu
 * de 22,5, cabane +4 vers 79 min au lieu de 95 ; rien ne change après la 1re heure.
 * Maison en modules (19 décembre 2026, 1 000 parties de 600 min ; l'enfant suit PLAN_MAISON et
 * pose la pièce suivante dès que niveau, pièces et place le permettent, entre deux achats) :
 * 1re chambre (100 pièces, niv 2) vers 64 min, au niveau 3 (25 % : 49, 75 % : 79) ; 2e pièce
 * au sol seulement après « Agrandir le terrain » (124 min au lieu de 79 : la 1re chambre passe
 * avant) ; à 8 h, 5 pièces posées dans 99 % des parties (étage 2 dès le niveau 8 en pratique,
 * étage 3 vers le niveau 9). Pièces gagnées par heure inchangées (~160) : les places en plus ne
 * font pas gagner plus, la limite reste le passage des villageois. Ce qui coûte : la maison est
 * une nouvelle dépense, les gros achats arrivent plus tard (jardin des copains 41 % des parties
 * en 10 h au lieu de 100 %, terrain de 12 : 13 % au lieu de 99,6 %). Récompense toutes les
 * 2,3 min en médiane, 90 % sous 4 min (inchangé). Prix d'abord essayés : chambre 120, cuisine
 * 100, salle de jeu 150 : 1re chambre vers 67 min et environ une pièce de moins à 10 h.
 * Plantations payantes et garde-manger (19 décembre 2026, 1 000 parties de 600 min ; l'enfant
 * passe voir ses pots toutes les 10 min, replante le légume dont il a le moins, achète un sac de
 * granulés sous 3, achète les pots 3 à 6 dès l'abreuvoir, donne 6 friandises par heure en plus
 * des envies) : graines ~14 pièces la 1re heure, ~28 la 2e (6 pots à remplir), puis 7 à 21 par
 * heure (~10 % des gains) ; granulés ~2 à 5 pièces par heure. Pots 3 à 6 achetés entre 34 et
 * 52 min. Envies : 87 % naissent avec la sorte en stock, 70 % satisfaites (80 % avant, où tout
 * était gratuit) ; ~128 légumes récoltés en 10 h, stock médian 20 à 30 (grand garde-manger acheté
 * dans 71 % des parties, vers 5 h 40 ; l'énorme jamais en 10 h). Niveaux : N3 49 min au lieu de 39
 * (le début manque de légumes), N5 125 (inchangé), N8 342 au lieu de 357, N10 550 au lieu de 579
 * (l'XP des récoltes, 12 %, compense les envies ratées). Ce qui coûte : pots et graines retardent
 * les gros achats d'environ 1 h (terrain 184 min au lieu de 124, cachette 205 au lieu de 139).
 * Sans jamais jardiner : N5 169 min, N8 499, N9 hors de portée en 10 h (le jardin compte).
 * Récompense toutes les 1,5 min en médiane (récoltes comprises), 90 % sous 4,8 min (4,0 avant).
 * Niveaux 11 à 50 (25 décembre 2026, 24 parties de 170 h ; cadeaux de niveau et renommée comptés) :
 * N12 13 h 30, N16 25 h, N20 41 h, N30 80 h, N40 120 h, N50 160 h, ~200 XP par heure. Tout est
 * acheté vers 22 h : ~50 000 pièces dorment à la fin.
 * (Relancer le simulateur après tout changement de chiffres et mettre à jour ce bloc et
 * docs/game-design.md, section 8.1).
 */
import type {
  LegumeId,
  RareteId,
  SorteEnvie,
  SorteModule,
  SorteStock,
  TypeCommande,
  TypeId,
} from '../../packages/content/src/index.ts';
import { contenu } from './contenu.ts';
import {
  enFamille,
  hasard,
  recette,
  taillePortee,
  typeDe,
  typeDuBebe,
  type Cochon as CochonBase,
} from './tirage.ts';

const {
  ACHATS,
  CABANE_NIVEAUX,
  EMPRISE_SOL_PAR_TAILLE,
  ETAGES_MAISON,
  FERME_GRILLE,
  MODULES_MAISON,
  CACHE_CACHE,
  DUO_DEPART,
  ENVIES,
  HEROS,
  MARCHE,
  NIVEAUX,
  QUETES,
  RARETES,
  REPRODUCTION: R,
  AGRANDISSEMENTS_GARDE_MANGER,
  CULTURES,
  GARDE_MANGER,
  LEGUMES,
  POTS_ACHETABLES,
  POTS_OFFERTS,
} = contenu;
const { XP } = contenu;

/* Hypothèses sur l'enfant qui joue (pas des chiffres de jeu). */
export const JOUEUR_DEFAUT = {
  /** Prépare le nid 1 min après qu'il se vide ; mini-défi réussi 70 % du temps. */
  delaiNidMinutes: 1,
  reussiteMiniDefi: 0.7,
  /** Chance qu'un cochon d'Inde soit « très content » (retirée toutes les 5 min). */
  tresContent: 0.35,
  /** Garde (cœur cadenas) un bébé sur 4, jamais le tout premier (il veut sa 1re vente). */
  garde: 0.25,
  /** Mais pas plus de 4 gardés en tout : au-delà, il confie (sinon la ferme se bouche en 10 h). */
  gardeMax: 4,
  /** Temps pour servir un villageois quand il a le bon cochon d'Inde. */
  delaiServiceMinutes: 0.5,
  /**
   * Sans le bon cochon d'Inde : au bout de 4 min d'attente, il en confie un autre (prix de base)
   * une fois sur deux, si la ferme en a un à confier.
   */
  confieQuandMemeApresMinutes: 4,
  confieQuandMeme: 0.5,
  /** Satisfait 80 % des envies, 30 s après leur apparition. */
  satisfaitEnvie: 0.8,
  delaiEnvieMinutes: 0.5,
  /** Va chercher la récompense de quête 30 s après le badge. */
  delaiQueteMinutes: 0.5,
  /** Nourrit 3 fois dans la première minute. */
  nourritA: 0.5,
  /**
   * Cache-cache avec Chocolat : dès le déblocage, une partie toutes les 15 min (0 = jamais),
   * gagnée 85 % du temps. Toute la partie simulée compte comme un seul jour.
   */
  cacheCacheEcartMinutes: 15,
  cacheCacheReussite: 0.85,
  /** Maison en modules : 1 = il pose les pièces de PLAN_MAISON dès qu'il peut, 0 = jamais. */
  maison: 1,
  /**
   * Pots et garde-manger (19 décembre 2026). Il passe voir ses pots toutes les 10 min : il récolte
   * ce qui est prêt (si la place le permet) et replante le légume dont il a le moins (s'il a les
   * pièces et que la récolte à venir tiendra dans le garde-manger). 0 = il ne jardine jamais.
   */
  jardine: 1,
  visitePotsMinutes: 10,
  /** Achète un sac de granulés quand il en reste moins de 3 (ou pour une envie de granulés). */
  granulesSeuil: 3,
  /** Donne en plus 6 friandises par heure (hors envie) : ce qu'il a le plus en stock. */
  friandisesParHeure: 6,
  /**
   * Achète le pot suivant dès qu'il a le prix, une fois l'abreuvoir acheté ; agrandit le
   * garde-manger dès qu'il a le prix et le niveau, s'il est plein aux 3/4.
   */
  remplissageAgrandir: 0.75,
};

/**
 * Maison en modules (19 décembre 2026) : les pièces que l'enfant veut, dans l'ordre (hypothèse).
 * Il pose la suivante dès que le niveau, les pièces et la place le permettent, entre deux achats
 * (s'il économise pour un achat trop cher, il construit en attendant). Au sol d'abord, puis à
 * l'étage le plus bas ouvert ; un module d'étage n va sur un module (ou la cabane) d'étage n − 1.
 */
export const PLAN_MAISON: readonly SorteModule[] = [
  'dormir',
  'manger',
  'jouer',
  'dormir',
  'dormir',
  'jouer',
  'dormir',
  'dormir',
  'manger',
  'dormir',
  'dormir',
  'jouer',
  'dormir',
  'dormir',
  'dormir',
  'dormir',
  'dormir',
];

export type Joueur = { [K in keyof typeof JOUEUR_DEFAUT]: number };
const PAS = 0.25;

interface Cochon extends CochonBase {
  /** Grand à cette heure (min). */
  adulteLe: number;
  garde: boolean;
  tresContent: boolean;
}
interface Villageois {
  arrive: number;
  commande: TypeCommande;
  type?: TypeId;
  faisable: boolean;
  decide?: boolean;
}

const ordreRarete = RARETES.map((r) => r.id);
const rangRarete = (r: RareteId) => ordreRarete.indexOf(r);
const heros = new Set<TypeId>(MARCHE.jamaisConfies);

const uniforme = (h: () => number, i: { min: number; max: number }) =>
  i.min + h() * (i.max - i.min);
const niveauDe = (xp: number) => NIVEAUX.filter((n) => xp >= n.xp).length;
const renommee = (xp: number) => NIVEAUX.reduce((r, n) => (xp >= n.xp ? (n.renommee ?? r) : r), 0);

function prix(c: Cochon, remplit: boolean): number {
  let p: number = MARCHE.prix[typeDe(c.type).rarete];
  if (remplit) p *= 1 + MARCHE.bonusCommandePourcent / 100;
  if (c.tresContent) p *= 1 + MARCHE.bonusTresContentPourcent / 100;
  return Math.round(p);
}

function remplit(c: Cochon, v: Villageois, t: number): boolean {
  switch (v.commande) {
    case 'type':
      return c.type === v.type;
    case 'bebe':
      return t < c.adulteLe;
    case 'tresContent':
      return c.tresContent;
    case 'rarete':
      return rangRarete(typeDe(c.type).rarete) >= rangRarete(MARCHE.rareteMinCommande);
  }
}

export interface Resultat {
  /** Pages du carnet (types obtenus, héros compris) toutes les 30 min. */
  carnetA: number[];
  premiereVente?: number;
  achats: Partial<Record<string, number>>;
  niveaux: (number | undefined)[];
  piecesParHeure: number[];
  ventes: number;
  ventesRemplies: number;
  commandes: Record<TypeCommande, number>;
  faisables: number;
  faisablesPar: Record<TypeCommande, [number, number]>;
  xpA: number[];
  arriveesAvecStock: number;
  aDemain: number;
  xpSources: Record<string, number>;
  ecartsRecompense: number[];
  bebes: number;
  piecesFin: number;
  /** Pièces gagnées au cache-cache. */
  piecesCacheCache: number;
  /** Maison : minute de pose de chaque module (dans l'ordre de PLAN_MAISON). */
  modules: { sorte: SorteModule; etage: number; t: number; niveau: number }[];
  /** Garde-manger : pièces dépensées en graines et en granulés, par heure. */
  grainesParHeure: number[];
  granulesParHeure: number[];
  /** Légumes récoltés ; envies nées, nées avec la sorte en stock, satisfaites. */
  recoltes: number;
  envies: number;
  enviesEnStock: number;
  enviesSatisfaites: number;
  /** Stock total toutes les 30 min. */
  stockA: number[];
}

/**
 * Une partie de `dureeMinutes` de jeu continu. `JOUEUR` par défaut ; tools/simulateur/amis.ts
 * passe un joueur « très bon » pour régler les plafonds du classement.
 */
export function partie(
  graine: number,
  dureeMinutes = 180,
  JOUEUR: Joueur = JOUEUR_DEFAUT,
): Resultat {
  const h = hasard(graine);
  const cochons: Cochon[] = DUO_DEPART.map((id, i) => ({
    id: i,
    parents: [],
    type: id,
    sexe: HEROS.find((x) => x.id === id)!.sexe,
    neLe: -1e9,
    adulteLe: -1e9,
    pauseJusque: 0,
    garde: false,
    tresContent: false,
  }));
  let prochainId = cochons.length;
  const carnet = new Set<TypeId>(DUO_DEPART);
  const res: Resultat = {
    carnetA: [],
    achats: {},
    niveaux: NIVEAUX.map((n) => (n.xp === 0 ? 0 : undefined)),
    piecesParHeure: [],
    ventes: 0,
    ventesRemplies: 0,
    commandes: { type: 0, bebe: 0, tresContent: 0, rarete: 0 },
    faisables: 0,
    faisablesPar: { type: [0, 0], bebe: [0, 0], tresContent: [0, 0], rarete: [0, 0] },
    xpA: [],
    arriveesAvecStock: 0,
    aDemain: 0,
    xpSources: { vente: 0, envie: 0, quete: 0, naissance: 0, plantation: 0, recolte: 0 },
    ecartsRecompense: [],
    bebes: 0,
    piecesFin: 0,
    piecesCacheCache: 0,
    modules: [],
    grainesParHeure: [],
    granulesParHeure: [],
    recoltes: 0,
    envies: 0,
    enviesEnStock: 0,
    enviesSatisfaites: 0,
    stockA: [],
  };
  let pieces = 0;
  let xp = 0;
  let derniereRecompense = 0;
  const recompense = (t: number) => {
    res.ecartsRecompense.push(t - derniereRecompense);
    derniereRecompense = t;
  };
  const gagneXp = (source: keyof typeof XP, t: number, fois = 1) => {
    const avant = niveauDe(xp);
    xp += XP[source] * fois;
    res.xpSources[source]! += XP[source] * fois;
    const apres = niveauDe(xp);
    for (let n = avant + 1; n <= apres; n++) {
      res.niveaux[n - 1] ??= t;
      gagnePieces(NIVEAUX[n - 1]!.cadeau ?? 0, t);
    }
  };
  const gagnePieces = (n: number, t: number) => {
    pieces += n;
    const heure = Math.floor(t / 60);
    while (res.piecesParHeure.length <= heure) res.piecesParHeure.push(0);
    res.piecesParHeure[heure]! += n;
  };
  const depense = (n: number, t: number, ou: number[]) => {
    pieces -= n;
    const heure = Math.floor(t / 60);
    while (ou.length <= heure) ou.push(0);
    ou[heure]! += n;
  };
  const achetes = new Set<string>();
  const capacite = () =>
    R.capaciteCabane +
    ACHATS.filter((a) => achetes.has(a.id)).reduce(
      (s, a) => s + (a.effet.genre === 'places' ? a.effet.placesEnPlus : 0),
      0,
    ) +
    res.modules.reduce((s, m) => {
      const e = MODULES_MAISON.find((x) => x.sorte === m.sorte)!.effet;
      return s + (e.genre === 'places' ? e.placesEnPlus : 0);
    }, 0);
  /** L'étage où poser un module de 2 × 2, ou undefined s'il n'y a pas de place (sol, puis étages). */
  const etageLibre = (niveau: number): number | undefined => {
    const terrain = CABANE_NIVEAUX.filter((id) => achetes.has(id)).length;
    const taille = FERME_GRILLE.tailleDepart + 2 * FERME_GRILLE.rangeesParEvolution * terrain;
    const parEtage = [0, 1, 0, 0]; // la cabane de base, à l'étage 1
    for (const m of res.modules) parEtage[m.etage]!++;
    const sol = 4 * parEtage[1]!;
    if (sol + 4 <= EMPRISE_SOL_PAR_TAILLE[taille]!) return 1;
    for (let e = 2; e <= ETAGES_MAISON.max; e++) {
      const ouvert = niveau >= ETAGES_MAISON.niveau[e as 2 | 3];
      if (ouvert && parEtage[e]! < parEtage[e - 1]!) return e;
    }
    return undefined;
  };

  // Quêtes : une à la fois ; `finieA` = badge sur Piquou.
  let quete = 0;
  let queteFinieA: number | undefined;
  const avanceQuete = (objectif: string, t: number) => {
    const q = QUETES[quete];
    if (q && queteFinieA === undefined && q.objectif === objectif) queteFinieA = t;
  };

  // Nid et naissances (comme tools/simulateur/naissances.ts).
  let nidPrepareA = JOUEUR.delaiNidMinutes;
  let bonusNid: boolean | undefined;
  let enCours: { a: Cochon; b: Cochon; fin: number; bonus: boolean; mult: number } | undefined;
  const auNid = (c: Cochon) => enCours !== undefined && (enCours.a === c || enCours.b === c);
  const confiable = (c: Cochon) => !heros.has(c.type) && !c.garde && !auNid(c);

  // Villageois et envies.
  const attente: Villageois[] = [];
  let prochaineArrivee = uniforme(h, MARCHE.arriveeMinutes);
  let envie:
    { cochon: Cochon; sorte: SorteEnvie; debut: number; fin: number; veut: boolean } | undefined;
  let prochaineEnvie = uniforme(h, ENVIES.intervalleMinutes);

  // Garde-manger et petits pots (19 décembre 2026).
  const stock: Partial<Record<SorteStock, number>> = { ...GARDE_MANGER.depart };
  const pots: ({ legume: LegumeId; pretA: number } | null)[] = POTS_OFFERTS.map(() => null);
  let prochaineVisite = JOUEUR.jardine ? JOUEUR.nourritA : Infinity;
  let prochaineFriandise = 60 / Math.max(JOUEUR.friandisesParHeure, 1e-9);
  const totalStock = () => Object.values(stock).reduce((a, b) => a + (b ?? 0), 0);
  const places = () =>
    ACHATS.filter((a) => achetes.has(a.id)).reduce(
      (m, a) => (a.effet.genre === 'gardeManger' ? Math.max(m, a.effet.places) : m),
      GARDE_MANGER.placesDepart as number,
    );
  /** Le dernier bonus acheté de la mangeoire (minutes) ou de l'abreuvoir (%), sinon `sans`. */
  const amelioration = (genre: 'croissanceRapide' | 'pousseRapide', sans: number) =>
    ACHATS.reduce((m, a) => {
      if (a.effet.genre !== genre || !achetes.has(a.id)) return m;
      return a.effet.genre === 'croissanceRapide' ? a.effet.minutes : a.effet.pourcent;
    }, sans);
  const sac = GARDE_MANGER.sacGranules;
  const acheteSac = (t: number) => {
    if (pieces < sac.prix || totalStock() + sac.quantite > places()) return false;
    depense(sac.prix, t, res.granulesParHeure);
    stock.granules = (stock.granules ?? 0) + sac.quantite;
    return true;
  };

  // Cache-cache : tirages à part, pour ne pas décaler le hasard du reste de la partie.
  const hCache = hasard(graine + 1_000_000);
  let prochainCacheCache: number | undefined;
  let cacheCacheRecompenses = 0;

  for (let t = 0; t <= dureeMinutes; t += PAS) {
    if (
      JOUEUR.cacheCacheEcartMinutes > 0 &&
      cacheCacheRecompenses < CACHE_CACHE.partiesRecompenseesParJour &&
      niveauDe(xp) >= CACHE_CACHE.niveauDeblocage
    ) {
      prochainCacheCache ??= t;
      if (t >= prochainCacheCache) {
        prochainCacheCache = t + JOUEUR.cacheCacheEcartMinutes;
        if (hCache() < JOUEUR.cacheCacheReussite) {
          cacheCacheRecompenses++;
          gagnePieces(CACHE_CACHE.pieces, t);
          res.piecesCacheCache += CACHE_CACHE.pieces;
          recompense(t);
        }
      }
    }
    if (Math.abs(t % 30) < 1e-9) {
      res.stockA.push(totalStock());
      res.xpA.push(xp);
      res.carnetA.push(carnet.size);
    }
    if (Math.abs(t % 5) < 1e-9) for (const c of cochons) c.tresContent = h() < JOUEUR.tresContent;

    // Quête « nourrir 3 fois ».
    if (t >= JOUEUR.nourritA && t - PAS < JOUEUR.nourritA) avanceQuete('nourrir', t);
    // Récompense de quête (toucher Piquou).
    if (queteFinieA !== undefined && t >= queteFinieA + JOUEUR.delaiQueteMinutes) {
      gagnePieces(QUETES[quete]!.pieces, t);
      gagneXp('quete', t);
      recompense(t);
      quete++;
      queteFinieA = undefined;
    }

    // Naissance.
    if (enCours && t >= enCours.fin) {
      const { a, b, bonus, mult } = enCours;
      const n = Math.min(taillePortee(bonus, h), capacite() - cochons.length);
      for (let i = 0; i < n; i++) {
        const type = typeDuBebe(a.type, b.type, mult, h);
        const garde =
          res.bebes > 0 &&
          cochons.filter((c) => c.garde).length < JOUEUR.gardeMax &&
          h() < JOUEUR.garde;
        cochons.push({
          id: prochainId++,
          parents: [a.id, b.id],
          type,
          sexe: h() < 0.5 ? 'male' : 'femelle',
          neLe: t,
          adulteLe: t + amelioration('croissanceRapide', R.adulteMinutes),
          pauseJusque: 0,
          garde,
          tresContent: h() < JOUEUR.tresContent,
        });
        carnet.add(type);
        res.bebes++;
      }
      if (n > 0) {
        gagneXp('naissance', t, n);
        recompense(t);
        avanceQuete('voirNaissance', t);
      }
      a.pauseJusque = b.pauseJusque = t + R.pauseMinutes;
      enCours = undefined;
      nidPrepareA = t + JOUEUR.delaiNidMinutes;
    }
    if (!enCours) {
      if (bonusNid === undefined && t >= nidPrepareA) bonusNid = h() < JOUEUR.reussiteMiniDefi;
      if (bonusNid !== undefined && cochons.length < capacite()) {
        const dispo = cochons.filter((c) => t >= c.adulteLe && t >= c.pauseJusque);
        const duos: [Cochon, Cochon][] = [];
        for (const m of dispo.filter((c) => c.sexe === 'male'))
          for (const f of dispo.filter((c) => c.sexe === 'femelle'))
            if (!enFamille(m, f)) duos.push([m, f]);
        if (duos.length) {
          const malin = duos.filter(([m, f]) => {
            const r = recette(m.type, f.type);
            return r && !carnet.has(r.resultat);
          });
          const liste = malin.length ? malin : duos;
          const [a, b] = liste[Math.floor(h() * liste.length)]!;
          const mult =
            (bonusNid ? R.miniDefiReussi.multiplicateurSurprise : 1) *
            (a.tresContent && b.tresContent ? R.tresContent.multiplicateurSurprise : 1);
          enCours = { a, b, fin: t + R.gestationMinutes, bonus: bonusNid, mult };
          bonusNid = undefined;
        }
      }
    }

    // Villageois : départs, arrivées.
    for (let i = attente.length - 1; i >= 0; i--)
      if (t - attente[i]!.arrive >= MARCHE.attenteMinutes) {
        attente.splice(i, 1);
        res.aDemain++;
      }
    if (t >= prochaineArrivee) {
      prochaineArrivee = t + uniforme(h, MARCHE.arriveeMinutes);
      if (attente.length < MARCHE.maxQuiAttendent) {
        const typesCarnet = [...carnet].filter((id) => typeDe(id).source === 'naissance');
        const poids = Object.entries(MARCHE.poidsCommandes).filter(
          ([c]) => c !== 'type' || typesCarnet.length > 0,
        ) as [TypeCommande, number][];
        let u = h() * poids.reduce((s, [, p]) => s + p, 0);
        let commande = poids[0]![0];
        for (const [c, p] of poids) {
          if (u < p) {
            commande = c;
            break;
          }
          u -= p;
        }
        const v: Villageois = { arrive: t, commande, faisable: false };
        if (commande === 'type') v.type = typesCarnet[Math.floor(h() * typesCarnet.length)]!;
        const stock = cochons.filter(confiable);
        v.faisable = stock.some((c) => remplit(c, v, t));
        res.commandes[commande]++;
        if (stock.length) {
          res.arriveesAvecStock++;
          res.faisablesPar[commande][1]++;
          if (v.faisable) {
            res.faisables++;
            res.faisablesPar[commande][0]++;
          }
        }
        attente.push(v);
      }
    }
    // L'enfant sert les villageois.
    for (let i = 0; i < attente.length; i++) {
      const v = attente[i]!;
      if (t - v.arrive < JOUEUR.delaiServiceMinutes) continue;
      const stock = cochons.filter(confiable);
      let choisi = stock.find((c) => remplit(c, v, t));
      const bon = choisi !== undefined;
      if (!choisi && !v.decide && t - v.arrive >= JOUEUR.confieQuandMemeApresMinutes) {
        v.decide = true;
        if (stock.length && h() < JOUEUR.confieQuandMeme) choisi = stock[0];
      }
      if (!choisi) continue;
      gagnePieces(Math.round(prix(choisi, bon) * (1 + renommee(xp) / 100)), t);
      gagneXp('vente', t);
      recompense(t);
      res.ventes++;
      if (bon) res.ventesRemplies++;
      res.premiereVente ??= t;
      avanceQuete('confierVillageois', t);
      if (envie?.cochon === choisi) envie = undefined;
      cochons.splice(cochons.indexOf(choisi), 1);
      attente.splice(i, 1);
      i--;
    }

    // Pots : récolter, replanter (le légume dont il a le moins), racheter des granulés.
    if (t >= prochaineVisite) {
      prochaineVisite = t + JOUEUR.visitePotsMinutes;
      for (let i = 0; i < pots.length; i++) {
        const p = pots[i];
        if (p && t >= p.pretA && totalStock() + CULTURES.recolteParPot <= places()) {
          stock[p.legume] = (stock[p.legume] ?? 0) + CULTURES.recolteParPot;
          res.recoltes += CULTURES.recolteParPot;
          gagneXp('recolte', t, CULTURES.recolteParPot);
          recompense(t);
          pots[i] = null;
        }
      }
      for (let i = 0; i < pots.length; i++) {
        if (pots[i]) continue;
        const aVenir = pots.filter(Boolean).length * CULTURES.recolteParPot;
        if (totalStock() + aVenir + CULTURES.recolteParPot > places()) break;
        const choix = [...LEGUMES]
          .filter((l) => l.prixGraine <= pieces)
          .sort((a, b) => (stock[a.id] ?? 0) - (stock[b.id] ?? 0))[0];
        if (!choix) break;
        depense(choix.prixGraine, t, res.grainesParHeure);
        gagneXp('plantation', t);
        pots[i] = {
          legume: choix.id,
          pretA: t + choix.pousseMinutes * (1 - amelioration('pousseRapide', 0) / 100),
        };
      }
      if ((stock.granules ?? 0) < JOUEUR.granulesSeuil) acheteSac(t);
    }
    // Friandises hors envie : ce qu'il a le plus en stock.
    if (t >= prochaineFriandise) {
      prochaineFriandise = t + 60 / JOUEUR.friandisesParHeure;
      const plus = (Object.keys(stock) as SorteStock[]).sort(
        (a, b) => (stock[b] ?? 0) - (stock[a] ?? 0),
      )[0];
      if (plus && (stock[plus] ?? 0) > 0) stock[plus]!--;
    }

    // Envies : une sorte au hasard ; 90 s si elle est en stock, 5 min sinon.
    if (envie && t >= envie.fin) envie = undefined;
    if (!envie && t >= prochaineEnvie) {
      prochaineEnvie = t + uniforme(h, ENVIES.intervalleMinutes);
      const libres = cochons.filter((c) => !auNid(c));
      const c = libres[Math.floor(h() * libres.length)];
      if (c) {
        const sortes = [...ENVIES.sortes, ...(achetes.has('verger') ? ENVIES.sortesVerger : [])];
        const sorte = sortes[Math.floor(h() * sortes.length)]!;
        const enStock = sorte === 'foin' || (stock[sorte] ?? 0) > 0;
        const duree = enStock ? ENVIES.dureeSecondesEnStock : ENVIES.dureeSecondesSansStock;
        envie = {
          cochon: c,
          sorte,
          debut: t,
          fin: t + duree / 60,
          veut: h() < JOUEUR.satisfaitEnvie,
        };
        res.envies++;
        if (enStock) res.enviesEnStock++;
      }
    }
    if (envie?.veut && t >= envie.debut + JOUEUR.delaiEnvieMinutes) {
      const s = envie.sorte;
      // Plus de granulés : il file en acheter un sac au garde-manger.
      if (s === 'granules' && (stock.granules ?? 0) === 0) acheteSac(t);
      if (s === 'foin' || (stock[s] ?? 0) > 0) {
        if (s !== 'foin') stock[s]!--;
        gagneXp('envie', t);
        recompense(t);
        avanceQuete('satisfaireEnvie', t);
        res.enviesSatisfaites++;
        envie = undefined;
      }
    }

    // Achats, dans l'ordre, dès que possible (pots et garde-manger à part, plus bas).
    const aCote = (id: string) =>
      (POTS_ACHETABLES as readonly string[]).includes(id) ||
      (AGRANDISSEMENTS_GARDE_MANGER as readonly string[]).includes(id);
    for (const a of ACHATS) {
      if (achetes.has(a.id) || a.effet.genre === 'bientot' || aCote(a.id)) continue;
      if (a.requiert && !achetes.has(a.requiert)) break;
      if (niveauDe(xp) < a.niveau || pieces < a.prix) break;
      pieces -= a.prix;
      achetes.add(a.id);
      res.achats[a.id] = t;
      avanceQuete('acheter', t);
    }
    // Pots (après l'abreuvoir) et garde-manger (plein aux 3/4), dès qu'il a le prix.
    if (JOUEUR.jardine && achetes.has('abreuvoir')) {
      const id = POTS_ACHETABLES.find((x) => !achetes.has(x));
      const a = id && ACHATS.find((x) => x.id === id)!;
      if (a && niveauDe(xp) >= a.niveau && pieces >= a.prix) {
        pieces -= a.prix;
        achetes.add(a.id);
        res.achats[a.id] = t;
        pots.push(null);
      }
    }
    if (JOUEUR.jardine && totalStock() >= JOUEUR.remplissageAgrandir * places()) {
      const id = AGRANDISSEMENTS_GARDE_MANGER.find((x) => !achetes.has(x));
      const a = id && ACHATS.find((x) => x.id === id)!;
      if (a && niveauDe(xp) >= a.niveau && pieces >= a.prix) {
        pieces -= a.prix;
        achetes.add(a.id);
        res.achats[a.id] = t;
      }
    }
    // Maison : la pièce suivante du plan, si possible.
    const sorte = JOUEUR.maison ? PLAN_MAISON[res.modules.length] : undefined;
    if (sorte) {
      const m = MODULES_MAISON.find((x) => x.sorte === sorte)!;
      const niveau = niveauDe(xp);
      const etage = niveau >= m.niveau && pieces >= m.prix ? etageLibre(niveau) : undefined;
      if (etage !== undefined) {
        pieces -= m.prix;
        res.modules.push({ sorte, etage, t, niveau });
      }
    }
  }
  res.piecesFin = pieces;
  return res;
}

/* Lancé directement (pas importé par amis.ts) : affiche le rapport. */
if (process.argv[1]?.endsWith('marche.ts')) rapport();

function rapport() {
  const [parties = 5000, dureeMinutes = 180] = process.argv.slice(2).map(Number);
  const JOUEUR = JOUEUR_DEFAUT;
  const runs = Array.from({ length: parties }, (_, i) => partie(i + 1, dureeMinutes));
  const sansCache = Array.from({ length: parties }, (_, i) =>
    partie(i + 1, dureeMinutes, { ...JOUEUR, cacheCacheEcartMinutes: 0 }),
  );
  const quantile = (xs: number[], q: number) => {
    if (!xs.length) return NaN;
    const s = [...xs].sort((a, b) => a - b);
    return s[Math.min(s.length - 1, Math.floor(s.length * q))]!;
  };
  const mediane = (xs: number[]) => quantile(xs, 0.5);
  const pct = (x: number) => `${(x * 100).toFixed(1)} %`;
  const min = (x: number) => (Number.isNaN(x) ? '-' : `${x.toFixed(1)} min`);
  const def = <T>(xs: (T | undefined)[]) => xs.filter((x): x is T => x !== undefined);
  const somme = (f: (r: Resultat) => number) => runs.reduce((a, r) => a + f(r), 0);

  console.log(
    `Simulation J3 (marché du village) : ${parties} parties de ${dureeMinutes} min de jeu`,
  );
  console.log(
    `Enfant supposé : garde ${pct(JOUEUR.garde)} des bébés, sert en ${JOUEUR.delaiServiceMinutes} min, satisfait ${pct(JOUEUR.satisfaitEnvie)} des envies, très content ${pct(JOUEUR.tresContent)}`,
  );
  const ventes = def(runs.map((r) => r.premiereVente));
  console.log(
    `\n1re vente : ${min(mediane(ventes))} (25 % : ${min(quantile(ventes, 0.25))}, 75 % : ${min(quantile(ventes, 0.75))})`,
  );
  for (const a of ACHATS.filter((x) => x.effet.genre !== 'bientot')) {
    const ts = def(runs.map((r) => r.achats[a.id]));
    console.log(
      `Achat ${a.nom.padEnd(20)} ${pct(ts.length / parties).padStart(7)} des parties, médiane ${min(mediane(ts))} (25 % : ${min(quantile(ts, 0.25))}, 75 % : ${min(quantile(ts, 0.75))})`,
    );
  }
  if (JOUEUR.maison) {
    console.log('\nMaison en modules (plan de l’enfant : PLAN_MAISON) :');
    PLAN_MAISON.forEach((sorte, i) => {
      const poses = def(runs.map((r) => r.modules[i]));
      if (!poses.length) return;
      const ts = poses.map((p) => p.t);
      const niv = mediane(poses.map((p) => p.niveau));
      const etages = [1, 2, 3].map((e) =>
        pct(poses.filter((p) => p.etage === e).length / poses.length),
      );
      console.log(
        `  ${String(i + 1).padStart(2)}. ${sorte.padEnd(7)} ${pct(poses.length / parties).padStart(7)} des parties, médiane ${min(mediane(ts))} (25 % : ${min(quantile(ts, 0.25))}, 75 % : ${min(quantile(ts, 0.75))}), niveau ${niv}, étages 1/2/3 : ${etages.join(' / ')}`,
      );
    });
  }
  console.log('\nNiveaux (médiane, 25 % / 75 %) :');
  NIVEAUX.forEach((n, i) => {
    const ts = def(runs.map((r) => r.niveaux[i]));
    console.log(
      `  Niveau ${n.niveau} (${String(n.xp).padStart(3)} XP) : ${pct(ts.length / parties).padStart(7)}  ${min(mediane(ts))}  (${min(quantile(ts, 0.25))} / ${min(quantile(ts, 0.75))})`,
    );
  });
  const heures = Math.ceil(dureeMinutes / 60);
  console.log('\nPièces gagnées par heure (moyenne, quêtes comprises) :');
  for (let i = 0; i < heures; i++)
    console.log(
      `  Heure ${i + 1} : ${(somme((r) => r.piecesParHeure[i] ?? 0) / parties).toFixed(0)}`,
    );
  console.log(`Pièces en poche à la fin (médiane) : ${mediane(runs.map((r) => r.piecesFin))}`);
  console.log(
    `\nVentes par partie : ${(somme((r) => r.ventes) / parties).toFixed(1)}, dont commande remplie ${pct(somme((r) => r.ventesRemplies) / somme((r) => r.ventes))}`,
  );
  console.log(
    `Bébés par partie : ${(somme((r) => r.bebes) / parties).toFixed(1)} ; villageois repartis « À demain ! » : ${(somme((r) => r.aDemain) / parties).toFixed(1)}`,
  );
  const totalCommandes = somme((r) => Object.values(r.commandes).reduce((a, b) => a + b, 0));
  console.log(
    `Commandes faisables à l'arrivée (ferme avec au moins un cochon à confier) : ${pct(somme((r) => r.faisables) / somme((r) => r.arriveesAvecStock))}`,
  );
  console.log(
    `Types de commande : ${(Object.keys(MARCHE.poidsCommandes) as TypeCommande[]).map((c) => `${c} ${pct(somme((r) => r.commandes[c]) / totalCommandes)}`).join(', ')}`,
  );
  console.log(
    `Faisables par type : ${(Object.keys(MARCHE.poidsCommandes) as TypeCommande[]).map((c) => `${c} ${pct(somme((r) => r.faisablesPar[c][0]) / somme((r) => r.faisablesPar[c][1]))}`).join(', ')}`,
  );
  console.log(
    `XP médiane toutes les 30 min : ${runs[0]!.xpA.map((_, i) => mediane(runs.map((r) => r.xpA[i] ?? 0))).join(', ')}`,
  );
  const xpTotal = somme((r) => Object.values(r.xpSources).reduce((a, b) => a + b, 0));
  console.log(
    `XP par source : ${Object.keys(XP)
      .map((s) => `${s} ${pct(somme((r) => r.xpSources[s]!) / xpTotal)}`)
      .join(', ')}`,
  );
  const ecarts = runs.flatMap((r) => r.ecartsRecompense);
  console.log(
    `Écart entre deux récompenses : médiane ${min(mediane(ecarts))}, 90 % sous ${min(quantile(ecarts, 0.9))}`,
  );

  console.log(
    `\nGarde-manger (pots visités toutes les ${JOUEUR.visitePotsMinutes} min, ${JOUEUR.friandisesParHeure} friandises par heure en plus des envies) :`,
  );
  const parHeure = (f: (r: Resultat) => number[]) =>
    Array.from({ length: heures }, (_, i) => (somme((r) => f(r)[i] ?? 0) / parties).toFixed(1));
  console.log(`  Graines (pièces par heure) : ${parHeure((r) => r.grainesParHeure).join(', ')}`);
  console.log(`  Granulés (pièces par heure) : ${parHeure((r) => r.granulesParHeure).join(', ')}`);
  console.log(
    `  Légumes récoltés par partie : ${(somme((r) => r.recoltes) / parties).toFixed(0)} ; envies : ${(somme((r) => r.envies) / parties).toFixed(0)}, nées en stock ${pct(somme((r) => r.enviesEnStock) / somme((r) => r.envies))}, satisfaites ${pct(somme((r) => r.enviesSatisfaites) / somme((r) => r.envies))}`,
  );
  console.log(
    `  Stock médian toutes les 30 min : ${runs[0]!.stockA.map((_, i) => mediane(runs.map((r) => r.stockA[i] ?? 0))).join(', ')}`,
  );
  const sansJardin = Array.from({ length: parties }, (_, i) =>
    partie(i + 1, dureeMinutes, { ...JOUEUR, jardine: 0 }),
  );
  console.log('  Sans jamais jardiner (ni pot, ni sac) : niveaux médians');
  NIVEAUX.forEach((n, i) => {
    if (i === 0) return;
    const avec = def(runs.map((r) => r.niveaux[i]));
    const sans = def(sansJardin.map((r) => r.niveaux[i]));
    console.log(
      `    Niveau ${n.niveau} : avec ${min(mediane(avec))} (${pct(avec.length / parties)}), sans ${min(mediane(sans))} (${pct(sans.length / parties)})`,
    );
  });

  console.log(
    `\nCache-cache (une partie toutes les ${JOUEUR.cacheCacheEcartMinutes} min dès le niveau ${CACHE_CACHE.niveauDeblocage}, gagnée ${pct(JOUEUR.cacheCacheReussite)}) :`,
  );
  console.log(
    `  Pièces du cache-cache par partie : ${(somme((r) => r.piecesCacheCache) / parties).toFixed(1)} (plafond ${CACHE_CACHE.pieces * CACHE_CACHE.partiesRecompenseesParJour} par jour)`,
  );
  for (const a of ACHATS.filter((x) => x.effet.genre !== 'bientot')) {
    const avec = def(runs.map((r) => r.achats[a.id]));
    const sans = def(sansCache.map((r) => r.achats[a.id]));
    console.log(
      `  ${a.nom.padEnd(26)} avec ${min(mediane(avec)).padStart(10)}  sans ${min(mediane(sans)).padStart(10)}`,
    );
  }
  for (let i = 0; i < heures; i++) {
    const p = (rs: Resultat[]) => rs.reduce((s, r) => s + (r.piecesParHeure[i] ?? 0), 0) / parties;
    console.log(
      `  Pièces heure ${i + 1} : avec ${p(runs).toFixed(0)}, sans ${p(sansCache).toFixed(0)}`,
    );
  }
  const ecartsSans = sansCache.flatMap((r) => r.ecartsRecompense);
  console.log(
    `  Écart entre récompenses (médiane, 90 %) : avec ${min(mediane(ecarts))} / ${min(quantile(ecarts, 0.9))}, sans ${min(mediane(ecartsSans))} / ${min(quantile(ecartsSans, 0.9))}`,
  );
}
