import {
  ACHATS,
  CARTES_POSTALES,
  BORNES_POSES_MAX,
  COMPTE,
  COURSE,
  ENVIES,
  EXTENSIONS_ACHETABLES,
  HEROS,
  NIDS,
  GESTES_OBJETS,
  OBJETS_DEPLACABLES,
  ORIGINES,
  QUETES,
  QUETES_DU_JOUR,
  RARETES,
  REPRODUCTION,
  SOINS,
  TYPES,
  VILLAGEOIS,
  estPot,
  type AchatId,
  type CartePostaleId,
  type CoteFerme,
  type MondeId,
  type ObjetId,
  type QueteDuJourId,
  type SexeId,
  type SorteEnvie,
  type TypeId,
} from '@foliii/content';
import { MINUTE } from './etat';
import { champsJ3 } from './marche';
import { tailleGrille } from './achats';
import { estCoteFerme, estExtension, reparerExtensions } from './extensions';
import { lireMondes } from './mondes';
import { lireNeige, neigeDepart } from './neige';
import { estJour } from './jours';
import { reparerNids } from './nids';
import { reparerCultures } from './cultures';
import { lireStock, stockMigre } from './gardeManger';
import { lireTuto, tutoMigre } from './tuto';
import { caseApparition, dispositionDepart, estRotation } from './placement';
import { lireMaison, reparerMaison } from './maison';
import { colonnesValides, type ColonnesAventures } from './aventures';
import type {
  Carnet,
  Cochon,
  Commande,
  CompteurCacheCache,
  Disposition,
  Envie,
  ExtensionsFerme,
  Ferme,
  Nid,
  NidEnPlusId,
  NidOccupe,
  EtatCourse,
  NidsEnPlus,
  VillageoisAttente,
  Voyage,
} from './types';

/** Champs ajoutés par J3 (marché du village). */
type ChampsJ3 = 'pieces' | 'xp' | 'achats' | 'villageois' | 'envie' | 'quete' | 'marche';

/** Champs ajoutés pendant la v6 (placement libre, extensions et leurs nids, cultures, Mont Givre). */
type ChampsV6 =
  'disposition' | 'extensions' | 'nidsEnPlus' | 'potager' | 'verger' | 'stock' | 'pots' | 'neige';

/** Une ferme d'avant J3 (v4, avec les voyages au Pérou de J2+) : tout sauf les champs J3 et v6. */
export type FermeAvantJ3 = Omit<Ferme, ChampsJ3 | ChampsV6 | 'version'> & {
  version: 4;
};

/** Une ferme v5 (J3) : tout sauf la disposition des objets et les extensions (v6). */
export type FermeV5 = Omit<Ferme, ChampsV6 | 'version'> & { version: 5 };

/**
 * Relit une sauvegarde de n'importe quelle version et rend une ferme v6, ou `null` si elle est
 * abîmée. v1 → v3 : Mimou devient Popcorn, Poupi devient Chocolat (besoins, propreté,
 * champignons et visites gardés), carnet de départ, nid plat. v2 → v3 : nid `null` → nid plat
 * (`vide`), naissance en cours → nid `occupe` (gardée telle quelle). v3 → v4 : aucun voyage au
 * Pérou (les départs d'avant n'envoient pas de carte). v4 → v5 : `versV5`. v5 → v6 : `versV6`.
 * Une v6 valide passe telle quelle (un objet mal posé est reposé : `reparerDisposition`).
 * Ne fait pas avancer le temps.
 */
export function migrerFerme(ancienne: unknown): Ferme | null {
  if (!estObjet(ancienne)) return null;
  const avantJ3 = (f: FermeAvantJ3 | null) => (f ? versV6(versV5(f)) : null);
  if (ancienne.version === 1) return avantJ3(depuisV1(ancienne));
  if (ancienne.version === 2) return avantJ3(verifier(ancienne, nidV2, sansVoyages));
  if (ancienne.version === 3) return avantJ3(verifier(ancienne, nidV3, sansVoyages));
  if (ancienne.version === 4) return avantJ3(verifier(ancienne, nidV3, voyagesV4));
  if (ancienne.version === 5) {
    const v5 = lireV5(ancienne);
    return v5 ? versV6(v5) : null;
  }
  if (ancienne.version === 6) return lireV6(ancienne);
  return null;
}

/**
 * Étape J3, isolée : une ferme v4 devient une v5 sans rien toucher d'autre. 0 pièce, 0 XP,
 * rien d'acheté, personne à la barrière, aucune envie, 1re quête, graine du marché tirée de
 * `creeLe` ; premier villageois et première envie comptés depuis `majLe`.
 */
export function versV5(f: FermeAvantJ3): FermeV5 {
  return { ...f, version: 5, ...champsJ3(f.creeLe, f.majLe) };
}

/**
 * Étape v6 (placement libre), isolée : chaque objet sur sa case de départ (OBJETS_DEPLACABLES),
 * rien d'autre ne bouge. Une extension déjà achetée prend son côté de départ, ses objets (2e nid)
 * sont posés dans sa bande et ses nids sont plats.
 */
export function versV6(f: FermeV5): Ferme {
  // Une v5 peut avoir agrandi sa cabane : la cabane part au coin de sa taille, et les poses de
  // départ sont reprises si elles gênent.
  const g = reparerExtensions({
    ...f,
    version: 6,
    disposition: dispositionDepart(),
    extensions: {},
    nidsEnPlus: {},
    potager: [],
    verger: [],
    stock: {},
    // Les pots offerts sont ajoutés (vides) par `reparerCultures` (finirV6).
    pots: {},
    neige: neigeDepart(f.creeLe, f.majLe, f.cochons),
  });
  // Garde-manger : un joueur qui avait déjà une ferme reçoit GARDE_MANGER.cadeauMigration.
  g.stock = stockMigre(g, {});
  const tous = new Set(OBJETS_DEPLACABLES.map((o) => o.id));
  const v6 = finirV6({ ...g, disposition: dispositionDepart(tailleGrille(g)) }, tous);
  // Tutoriel : une ferme d'avant le tuto se voit proposer un petit tour (`tutoMigre`).
  return { ...v6, tuto: tutoMigre(v6) };
}

/**
 * Fin commune des lectures v6 : les objets des extensions achetées qui n'avaient pas de pose
 * (`absents`) sont posés dans leur bande (`caseApparition`), ainsi que le garde-manger et les
 * petits pots présents qui n'en avaient pas (sauvegarde d'avant le 19 décembre 2026 : sur une
 * case libre, au plus près de leur case de départ), la maison et la disposition sont
 * réparées (`reparerMaison`, rien ne se perd), puis
 * les nids (un par extension qui en donne un ; jamais un cochon d'Inde dans deux nids) et les
 * cultures (`reparerCultures`).
 */
function finirV6(f: Ferme, absents: ReadonlySet<ObjetId>): Ferme {
  let g = f;
  const aPoser = OBJETS_DEPLACABLES.filter(
    (o) =>
      absents.has(o.id) &&
      (o.id === 'gardeManger' || estPot(o.id)
        ? o.achat === undefined || g.achats.includes(o.achat)
        : o.achat !== undefined && estExtension(o.achat) && g.achats.includes(o.achat)),
  );
  // Les objets pas encore posés ne gênent pas ceux qu'on pose avant eux.
  const restent = new Set(aPoser.map((o) => o.id));
  for (const o of aPoser) {
    restent.delete(o.id);
    g = { ...g, disposition: { ...g.disposition, [o.id]: caseApparition(g, o.id, restent) } };
  }
  return reparerCultures(reparerNids(reparerMaison(g)));
}

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const estInstant = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;
const estSur100 = (x: unknown): x is number => estInstant(x) && x <= 100;
const estEntier = (x: unknown, min: number): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min;
const estId = (x: unknown): x is string => typeof x === 'string' && x.length > 0;
const estTypeId = (x: unknown): x is TypeId => TYPES.some((t) => t.id === x);
const estMonde = (x: unknown): x is MondeId =>
  typeof x === 'string' && x !== 'prairie' && Object.hasOwn(ORIGINES, x);
const estSexe = (x: unknown): x is SexeId => x === 'male' || x === 'femelle';
const estPaire = (x: unknown): x is [string, string] =>
  Array.isArray(x) && x.length === 2 && x.every(estId);

/** Champs communs aux deux versions. */
function socle(f: Objet) {
  if (
    !estInstant(f.creeLe) ||
    !estInstant(f.majLe) ||
    !estSur100(f.proprete) ||
    !estEntier(f.champignons, 0) ||
    !estInstant(f.champignonsMajLe) ||
    !estEntier(f.visites, 1) ||
    !Array.isArray(f.cochons)
  ) {
    return null;
  }
  return {
    creeLe: f.creeLe,
    majLe: f.majLe,
    proprete: f.proprete,
    champignons: f.champignons,
    champignonsMajLe: f.champignonsMajLe,
    visites: f.visites,
    cochons: f.cochons as unknown[],
  };
}

function besoins(c: unknown) {
  if (!estObjet(c) || !estId(c.id) || !estId(c.nom)) return null;
  if (!estSur100(c.satiete) || !estSur100(c.hydratation) || !estSur100(c.bonheur)) return null;
  if (!estInstant(c.dernierCalinLe)) return null;
  return {
    id: c.id,
    nom: c.nom,
    satiete: c.satiete,
    hydratation: c.hydratation,
    bonheur: c.bonheur,
    dernierCalinLe: c.dernierCalinLe,
  };
}

const idsUniques = (cs: { id: string }[]) => new Set(cs.map((c) => c.id)).size === cs.length;

/** v1 → v2 : Mimou → Popcorn, Poupi → Chocolat. */
const V1_VERS_V2: Record<string, 'popcorn' | 'chocolat'> = { mimou: 'popcorn', poupi: 'chocolat' };

function heros(id: 'popcorn' | 'chocolat', neLe: number): Cochon {
  const h = HEROS.find((x) => x.id === id);
  if (!h) throw new Error(`Héros introuvable : ${id}`);
  return {
    id: h.id,
    nom: h.nom,
    satiete: SOINS.depart,
    hydratation: SOINS.depart,
    bonheur: SOINS.depart,
    dernierCalinLe: 0,
    type: id,
    sexe: h.sexe,
    neLe,
  };
}

function depuisV1(f: Objet): FermeAvantJ3 | null {
  const s = socle(f);
  if (!s) return null;
  const lus = s.cochons.map(besoins);
  if (lus.some((c) => c === null)) return null;
  const anciens = lus as NonNullable<(typeof lus)[number]>[];
  if (!idsUniques(anciens)) return null;
  const cochons = (['popcorn', 'chocolat'] as const).map((id) => {
    const base = heros(id, s.creeLe);
    const ancien = anciens.find((c) => V1_VERS_V2[c.id] === id);
    if (!ancien) return base;
    const { satiete, hydratation, bonheur, dernierCalinLe } = ancien;
    return { ...base, satiete, hydratation, bonheur, dernierCalinLe };
  });
  return {
    version: 4,
    creeLe: s.creeLe,
    majLe: s.majLe,
    proprete: s.proprete,
    champignons: s.champignons,
    champignonsMajLe: s.champignonsMajLe,
    visites: s.visites,
    cochons,
    carnet: { types: { popcorn: 1, chocolat: 1 }, recettes: [] },
    nid: { etat: 'vide' },
    prochainId: 1,
    voyages: [],
  };
}

function cochonV2(c: unknown): Cochon | null {
  const b = besoins(c);
  if (!b || !estObjet(c)) return null;
  if (typeof c.type !== 'string' || !estSexe(c.sexe) || !estInstant(c.neLe)) return null;
  // Un type renommé ou retiré du contenu ne doit jamais faire perdre la partie :
  // le cochon d'Inde garde sa place avec le type de repli.
  const type = estTypeId(c.type) ? c.type : REPRODUCTION.typeRepli;
  const cochon: Cochon = { ...b, type, sexe: c.sexe, neLe: c.neLe };
  if (c.parents !== undefined) {
    if (!estPaire(c.parents)) return null;
    cochon.parents = [c.parents[0], c.parents[1]];
  }
  // Bébé grand plus tôt (mangeoire améliorée) ; illisible ou plus tard que d'habitude : l'âge habituel.
  if (
    estInstant(c.adulteLe) &&
    c.adulteLe >= c.neLe &&
    c.adulteLe <= c.neLe + REPRODUCTION.adulteMinutes * MINUTE
  ) {
    cochon.adulteLe = c.adulteLe;
  }
  if (c.pauseJusquA !== undefined) {
    if (!estInstant(c.pauseJusquA)) return null;
    cochon.pauseJusquA = c.pauseJusquA;
  }
  if (c.nomDonne !== undefined) {
    if (typeof c.nomDonne !== 'boolean') return null;
    cochon.nomDonne = c.nomDonne;
  }
  if (c.garde !== undefined) {
    if (typeof c.garde !== 'boolean') return null;
    if (c.garde) cochon.garde = true;
  }
  // J7 : adopté dans un monde (un monde inconnu est oublié, il redevient un cochon d'Inde reçu).
  if (estMonde(c.adopteAu)) cochon.adopteAu = c.adopteAu;
  // `enclos` (« 2 copains au pré », abandonné le 13 décembre 2026) : ignoré.
  // J5 : un pseudo abîmé ne fait pas perdre le cochon d'Inde, seulement la mention du cadeau.
  if (
    typeof c.offertPar === 'string' &&
    c.offertPar.length > 0 &&
    c.offertPar.length <= COMPTE.pseudo.max
  ) {
    cochon.offertPar = c.offertPar;
  }
  return cochon;
}

function carnetV2(x: unknown): Carnet | null {
  if (!estObjet(x) || !estObjet(x.types) || !Array.isArray(x.recettes)) return null;
  const types: Carnet['types'] = {};
  for (const [id, n] of Object.entries(x.types)) {
    if (!estEntier(n, 0)) return null;
    // Page d'un type retiré du contenu : ignorée, le reste du carnet est gardé.
    if (estTypeId(id)) types[id] = n;
  }
  if (!x.recettes.every(estId)) return null;
  return { types, recettes: [...x.recettes] };
}

const estGraine = (x: unknown): x is number => typeof x === 'number' && Number.isInteger(x);

/** Nid occupé (la « naissance en cours » de la v2, avec ou sans `etat`). */
function nidOccupe(x: Objet): NidOccupe | null {
  if (!estPaire(x.parents)) return null;
  if (!estInstant(x.debut) || !estInstant(x.finPrevue)) return null;
  if (typeof x.bonusMiniDefi !== 'boolean' || typeof x.tresContents !== 'boolean') return null;
  if (!estGraine(x.graine)) return null;
  return {
    etat: 'occupe',
    parents: [x.parents[0], x.parents[1]],
    debut: x.debut,
    finPrevue: x.finPrevue,
    bonusMiniDefi: x.bonusMiniDefi,
    tresContents: x.tresContents,
    graine: x.graine,
  };
}

/** Nid v2 : `null` = nid plat ; sinon la naissance en cours, gardée. `undefined` = abîmé. */
function nidV2(x: unknown): Nid | undefined {
  if (x === null) return { etat: 'vide' };
  if (!estObjet(x)) return undefined;
  return nidOccupe(x) ?? undefined;
}

/** Nid v3, en 3 états. `undefined` = abîmé. */
function nidV3(x: unknown): Nid | undefined {
  if (!estObjet(x)) return undefined;
  if (x.etat === 'vide') return { etat: 'vide' };
  if (x.etat === 'prepare') {
    if (typeof x.bonusMiniDefi !== 'boolean' || !estGraine(x.graine)) return undefined;
    return { etat: 'prepare', bonusMiniDefi: x.bonusMiniDefi, graine: x.graine };
  }
  if (x.etat === 'occupe') return nidOccupe(x) ?? undefined;
  return undefined;
}

/** Avant la v4, aucun voyage n'est connu. */
const sansVoyages = (): Voyage[] => [];

const estCarte = (x: unknown): x is CartePostaleId => CARTES_POSTALES.some((c) => c.id === x);

/** Voyages v4. `null` = abîmés. Une carte retirée du contenu devient la première carte. */
function voyagesV4(x: unknown): Voyage[] | null {
  if (!Array.isArray(x)) return null;
  const voyages: Voyage[] = [];
  for (const v of x) {
    if (!estObjet(v) || !estId(v.cochonId) || !estId(v.nom) || !estInstant(v.parti)) return null;
    if (typeof v.type !== 'string' || typeof v.carte !== 'string') return null;
    const voyage: Voyage = {
      cochonId: v.cochonId,
      nom: v.nom,
      type: estTypeId(v.type) ? v.type : REPRODUCTION.typeRepli,
      parti: v.parti,
      carte: estCarte(v.carte) ? v.carte : CARTES_POSTALES[0]!.id,
    };
    if (v.recueLe !== undefined) {
      if (!estInstant(v.recueLe)) return null;
      voyage.recueLe = v.recueLe;
    }
    voyages.push(voyage);
  }
  return voyages;
}

function verifier(
  f: Objet,
  lireNid: (x: unknown) => Nid | undefined,
  lireVoyages: (x: unknown) => Voyage[] | null,
): FermeAvantJ3 | null {
  const s = socle(f);
  if (!s) return null;
  const lus = s.cochons.map(cochonV2);
  if (lus.some((c) => c === null)) return null;
  const cochons = lus as Cochon[];
  if (!idsUniques(cochons)) return null;
  // Popcorn et Chocolat sont toujours là.
  if (!['popcorn', 'chocolat'].every((id) => cochons.some((c) => c.id === id))) return null;
  const carnet = carnetV2(f.carnet);
  if (!carnet || !estEntier(f.prochainId, 1)) return null;
  const nid = lireNid(f.nid);
  if (!nid) return null;
  if (nid.etat === 'occupe' && !nid.parents.every((id) => cochons.some((c) => c.id === id))) {
    return null;
  }
  const voyages = lireVoyages(f.voyages);
  if (!voyages) return null;
  return {
    version: 4,
    creeLe: s.creeLe,
    majLe: s.majLe,
    proprete: s.proprete,
    champignons: s.champignons,
    champignonsMajLe: s.champignonsMajLe,
    visites: s.visites,
    cochons,
    carnet,
    nid,
    prochainId: f.prochainId,
    voyages,
  };
}

/* ===================================================================== * v5 (J3) : les champs du marché
 * ========================================================================== */

const estVillageoisId = (x: unknown) => VILLAGEOIS.some((v) => v.id === x);

/** Commande relue ; `undefined` si la race ou la rareté n'existe plus (le villageois est oublié). */
function commande(x: unknown): Commande | null | undefined {
  if (!estObjet(x)) return null;
  if (x.type === 'bebe' || x.type === 'tresContent') return { type: x.type };
  if (x.type === 'type') {
    if (typeof x.race !== 'string') return null;
    return estTypeId(x.race) ? { type: 'type', race: x.race } : undefined;
  }
  if (x.type === 'rarete') {
    if (typeof x.rarete !== 'string') return null;
    const r = RARETES.find((y) => y.id === x.rarete);
    return r ? { type: 'rarete', rarete: r.id } : undefined;
  }
  return null;
}

/** Toutes les sortes qui peuvent faire une envie (avec ou sans verger). */
const SORTES_ENVIE: readonly SorteEnvie[] = [...ENVIES.sortes, ...ENVIES.sortesVerger];

/** Relit une v5 : la base comme une v4 (voyages compris), puis les champs J3 (abîmés → `null`). */
function lireV5(x: Objet): FermeV5 | null {
  const base = verifier(x, nidV3, voyagesV4);
  if (!base) return null;
  if (!estEntier(x.pieces, 0) || !estEntier(x.xp, 0) || !Array.isArray(x.achats)) return null;
  if (!x.achats.every((a) => typeof a === 'string')) return null;
  // Un achat retiré du contenu est oublié ; jamais deux fois le même.
  const achats = [...new Set(x.achats as string[])].filter((a): a is AchatId =>
    ACHATS.some((y) => y.id === a),
  );

  if (!Array.isArray(x.villageois)) return null;
  const villageois: VillageoisAttente[] = [];
  for (const v of x.villageois) {
    if (!estObjet(v) || typeof v.id !== 'string' || !estInstant(v.arriveLe)) return null;
    const c = commande(v.commande);
    if (c === null) return null;
    if (c === undefined || !estVillageoisId(v.id)) continue;
    if (villageois.some((w) => w.id === v.id)) return null;
    villageois.push({ id: v.id as VillageoisAttente['id'], arriveLe: v.arriveLe, commande: c });
  }

  let envie: Envie | null = null;
  if (x.envie !== null) {
    const e = x.envie;
    if (!estObjet(e) || typeof e.cochonId !== 'string' || typeof e.nourriture !== 'string') {
      return null;
    }
    if (!estInstant(e.debut) || !estInstant(e.fin)) return null;
    // L'envie d'un cochon d'Inde parti (ou d'une nourriture qui ne fait plus d'envie, comme les
    // « légumes » d'avant le garde-manger) est simplement oubliée.
    const sorte = SORTES_ENVIE.find((y) => y === e.nourriture);
    if (sorte && base.cochons.some((c) => c.id === e.cochonId)) {
      envie = { cochonId: e.cochonId, nourriture: sorte, debut: e.debut, fin: e.fin };
    }
  }

  const q = x.quete;
  if (!estObjet(q) || !estEntier(q.index, 0) || !estEntier(q.progres, 0)) return null;
  const index = Math.min(q.index, QUETES.length);

  const m = x.marche;
  if (!estObjet(m) || !estGraine(m.graine) || !estEntier(m.arrivees, 0)) return null;
  if (!estEntier(m.envies, 0) || !estInstant(m.prochaineArriveeLe)) return null;
  if (!estInstant(m.prochaineEnvieLe)) return null;

  return {
    ...base,
    version: 5,
    pieces: x.pieces,
    xp: x.xp,
    achats,
    villageois,
    envie,
    quete: { index, progres: q.progres },
    marche: {
      graine: m.graine,
      arrivees: m.arrivees,
      envies: m.envies,
      prochaineArriveeLe: m.prochaineArriveeLe,
      prochaineEnvieLe: m.prochaineEnvieLe,
    },
  };
}

/* ===================================================================== * v6 : la disposition des objets déplaçables
 * ========================================================================== */

/**
 * Une case (coin d'un objet) lisible : entiers, dans la plus grande ferme possible avec toutes
 * ses bandes (BORNES_POSES_MAX : −7 à 14). La validation par forme de la ferme
 * (`reparerDisposition`) fait le reste : une case hors de la ferme de cette sauvegarde est
 * relogée au plus près.
 */
const estCase = (x: unknown): x is { i: number; j: number } =>
  estObjet(x) &&
  estEntier(x.i, BORNES_POSES_MAX.min) &&
  estEntier(x.j, BORNES_POSES_MAX.min) &&
  x.i <= BORNES_POSES_MAX.max &&
  x.j <= BORNES_POSES_MAX.max;

/**
 * Relit une v6 : la base comme une v5, puis la disposition. Pas un objet → abîmée (`null`).
 * Une case absente, abîmée ou hors de la plus grande ferme reprend sa pose de départ (c'est le
 * cas du nid, de Piquou et de la boîte dans une v6 d'avant « tout se déplace » ; s'ils gênent, ce
 * sont eux, derniers de OBJETS_DEPLACABLES, qui s'écartent ; et de la cabane dans une v6 d'avant
 * l'étape B : la pose de départ de la taille de cette ferme, là où était la cabane fixe) ; une rotation absente (v6 d'avant la
 * rotation) ou abîmée reprend `rotationDepart` ; un objet retiré du contenu est oublié. Une
 * disposition invalide pour la taille de cette ferme (hors grille, case interdite, chevauchement,
 * accès coupé) est réparée par `reparerDisposition` (objets gênés relogés au plus près). Une
 * vieille sauvegarde 8 × 8 reste telle quelle : le repère des poses ne bouge pas quand la ferme
 * grandit.
 */
function lireV6(x: Objet): Ferme | null {
  const v5 = lireV5(x);
  if (!v5 || !estObjet(x.disposition)) return null;
  const lue = x.disposition;
  // Les côtés des extensions d'abord : la forme de la ferme (rectangle) en dépend.
  const base = reparerExtensions({
    ...v5,
    version: 6,
    disposition: dispositionDepart(),
    extensions: lireExtensions(x),
    nidsEnPlus: lireNidsEnPlus(x),
    // Potager, verger et pots : lus tels quels, remis en ordre par `reparerCultures` (finirV6).
    potager: x.potager as Ferme['potager'],
    verger: x.verger as Ferme['verger'],
    pots: x.pots as Ferme['pots'],
    stock: {},
    // J7 : le Mont Givre, facultatif (absent : île neuve, stock plein, Poupi caché).
    neige: lireNeige(x.neige, v5),
    ...lireProgression(x),
  });
  // Mondes d'après la Neige (facultatif, sans changement de version) : absent = jamais visités.
  const mondes = lireMondes(x.mondes, v5);
  if (mondes) base.mondes = mondes;
  // Maison en modules (facultative, sans changement de version) : absente = ancien joueur.
  const maison = lireMaison(x.maison);
  if (maison) base.maison = maison;
  // Réserve (facultative, sans changement de version) : lue avant la disposition, un objet rangé
  // n'est pas dans la ferme.
  const reserve = lireReserve(x.reserve, base.achats);
  if (reserve.length > 0) base.reserve = reserve;
  // Garde-manger : `stock` lu tel quel ; absent (sauvegarde d'avant le 19 décembre 2026), l'ancien
  // panier `recoltes` est repris, plus GARDE_MANGER.cadeauMigration (une seule fois : la ferme
  // relue a ensuite toujours un `stock`).
  base.stock = estObjet(x.stock) ? lireStock(x.stock) : stockMigre(base, x.recoltes);
  const disposition: Disposition = dispositionDepart(tailleGrille(base));
  const absents = new Set<ObjetId>();
  for (const id of Object.keys(disposition) as (keyof Disposition)[]) {
    const c = lue[id];
    if (!estCase(c)) {
      absents.add(id);
      continue;
    }
    const r = (c as { rotation?: unknown }).rotation;
    disposition[id] = { i: c.i, j: c.j, rotation: estRotation(r) ? r : disposition[id].rotation };
  }
  // Serre à champignons (facultative) : abîmée ou absente, la pousse recommence (`tenirSerre`).
  if (estObjet(x.serre) && estInstant(x.serre.depuis)) base.serre = { depuis: x.serre.depuis };
  if (estJour(x.granulesOffertsLe)) base.granulesOffertsLe = x.granulesOffertsLe;
  const course = lireCourse(x.course);
  const f = finirV6({ ...base, disposition, ...(course ? { course } : {}) }, absents);
  const cacheCache = lireCompteurCacheCache(x.cacheCache);
  const g0 = cacheCache ? { ...f, cacheCache } : f;
  // Coin des aventures (facultatif) : abîmé ou absent → pose de départ.
  const aventures = lireAventures(x.aventures);
  const g = aventures ? { ...g0, aventures } : g0;
  // Tutoriel (facultatif) : absent ou abîmé, la ferme est d'avant le tuto → proposition.
  return { ...g, tuto: lireTuto(x.tuto) ?? tutoMigre(g) };
}

/**
 * La réserve d'une v6 (facultative) : seulement les objets qui se rangent (GESTES_OBJETS), sans
 * doublon, et, pour un objet acheté, si son achat est fait. Le reste est oublié : l'objet revient
 * dans la ferme (ou reste vendu). Absente ou abîmée : vide.
 */
function lireReserve(x: unknown, achats: readonly AchatId[]): ObjetId[] {
  if (!Array.isArray(x)) return [];
  const reserve: ObjetId[] = [];
  for (const id of x) {
    const o = OBJETS_DEPLACABLES.find((d) => d.id === id);
    if (!o || reserve.includes(o.id) || GESTES_OBJETS[o.id] === 'bouger') continue;
    if (o.achat !== undefined && !achats.includes(o.achat)) continue;
    reserve.push(o.id);
  }
  return reserve;
}

/** Les colonnes du coin des aventures (facultatives) : abîmées ou absentes → oubliées. */
function lireAventures(x: unknown): Ferme['aventures'] {
  if (!estObjet(x)) return undefined;
  const c = { place: x.place, course: x.course };
  return colonnesValides(c as ColonnesAventures)
    ? { place: c.place as number, course: c.course as number }
    : undefined;
}

/** La course d'une v6 (facultative) : abîmée ou absente → oubliée (`undefined`). */
function lireCourse(x: unknown): EtatCourse | undefined {
  if (!estObjet(x) || !estEntier(x.jour, 0) || !estEntier(x.payees, 0)) return undefined;
  const m = x.meilleure;
  const meilleure = estEntier(m, 1) && m <= COURSE.recompenses.length ? m : null;
  return { jour: x.jour, payees: x.payees, meilleure };
}

/**
 * Cache-cache : le compteur du jour d'une v6 (facultatif, sans changement de version). Abîmé ou
 * absent : oublié (au pire, quelques pièces de plus ce jour-là).
 */
function lireCompteurCacheCache(x: unknown): CompteurCacheCache | undefined {
  if (!estObjet(x) || !estJour(x.jour) || !estEntier(x.parties, 0)) return undefined;
  return { jour: x.jour, parties: x.parties };
}

/**
 * Quêtes du jour et cadeaux de niveau d'une v6 (facultatifs). Abîmés ou absents : oubliés, et
 * game-core les refait (nouveau tirage du jour, cadeaux comptés depuis l'XP).
 */
type Progression = Pick<Ferme, 'quetesDuJour' | 'cadeauxNiveau' | 'cadeauJour' | 'derniereLettre'>;
function lireProgression(x: Objet): Progression {
  const sortie: Progression = {};
  if (estEntier(x.cadeauJour, 1)) sortie.cadeauJour = x.cadeauJour;
  if (estEntier(x.derniereLettre, 1)) sortie.derniereLettre = x.derniereLettre;
  if (estEntier(x.cadeauxNiveau, 1)) sortie.cadeauxNiveau = x.cadeauxNiveau;
  const q = x.quetesDuJour;
  if (
    estObjet(q) &&
    typeof q.jour === 'string' &&
    Array.isArray(q.quetes) &&
    q.quetes.every(
      (t) =>
        estObjet(t) &&
        QUETES_DU_JOUR.some((d) => d.id === t.id) &&
        estEntier(t.progres, 0) &&
        typeof t.recue === 'boolean',
    )
  ) {
    sortie.quetesDuJour = {
      jour: q.jour,
      quetes: (q.quetes as Objet[]).map((t) => ({
        id: t.id as QueteDuJourId,
        progres: t.progres as number,
        recue: t.recue as boolean,
      })),
    };
  }
  return sortie;
}

/** Le côté d'une zone de la PR 93 voisine de la ferme ((−1, 0) = gauche…), sinon `undefined`. */
function coteDeZone(z: Objet): CoteFerme | undefined {
  const { colonne, rangee } = z;
  if (colonne === -1 && rangee === 0) return 'gauche';
  if (colonne === 1 && rangee === 0) return 'droite';
  if (colonne === 0 && rangee === -1) return 'arriere';
  if (colonne === 0 && rangee === 1) return 'avant';
  return undefined;
}

/**
 * Extensions : les côtés d'une v6. `extensions` lisible d'abord ; sinon (v6 de la PR 93, ou ancien
 * jeu qui ne le connaît pas) la case de `zones` si elle touche la ferme par un côté ; sinon rien.
 * `reparerExtensions` donne ensuite un côté libre à chaque extension achetée qui n'en a pas, et
 * oublie celles qui ne sont pas achetées (l'achat, lui, est dans `achats` : jamais perdu).
 */
function lireExtensions(x: Objet): ExtensionsFerme {
  const extensions: ExtensionsFerme = {};
  const lues = estObjet(x.extensions) ? x.extensions : {};
  const zones = estObjet(x.zones) ? x.zones : {};
  for (const e of EXTENSIONS_ACHETABLES) {
    const l = lues[e.id];
    const z = zones[e.id];
    const cote =
      estObjet(l) && estCoteFerme(l.cote) ? l.cote : estObjet(z) ? coteDeZone(z) : undefined;
    if (cote) extensions[e.id] = { cote };
  }
  return extensions;
}

/**
 * Les nids en plus d'une v6 : un nid abîmé (ou absent) est plat. Ceux dont l'extension n'est pas
 * achetée, les parents absents et les doublons (un cochon d'Inde dans deux nids) sont réglés par
 * `reparerNids`.
 */
function lireNidsEnPlus(x: Objet): NidsEnPlus {
  const lus = estObjet(x.nidsEnPlus) ? x.nidsEnPlus : {};
  const nids: NidsEnPlus = {};
  for (const id of NIDS) {
    if (id === 'nid' || lus[id] === undefined) continue;
    nids[id as NidEnPlusId] = nidV3(lus[id]) ?? { etat: 'vide' };
  }
  return nids;
}
