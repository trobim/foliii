import {
  CARTES_POSTALES,
  HEROS,
  REPRODUCTION,
  SOINS,
  TYPES,
  type CartePostaleId,
  type SexeId,
  type TypeId,
} from '@foliii/content';
import type { Carnet, Cochon, Ferme, Nid, NidOccupe, Voyage } from './types';

/**
 * Relit une sauvegarde de n'importe quelle version et rend une ferme v4, ou `null` si elle est
 * abîmée. v3 → v4 : aucun voyage au Pérou (les départs d'avant n'envoient pas de carte). v1 → v3 : Mimou devient Popcorn, Poupi devient Chocolat (besoins, propreté,
 * champignons et visites gardés), carnet de départ, nid plat. v2 → v3 : nid `null` → nid plat
 * (`vide`), naissance en cours → nid `occupe` (gardée telle quelle). Une v4 valide passe telle
 * quelle. Ne fait pas avancer le temps.
 */
export function migrerFerme(ancienne: unknown): Ferme | null {
  if (!estObjet(ancienne)) return null;
  if (ancienne.version === 1) return depuisV1(ancienne);
  if (ancienne.version === 2) return verifier(ancienne, nidV2, sansVoyages);
  if (ancienne.version === 3) return verifier(ancienne, nidV3, sansVoyages);
  if (ancienne.version === 4) return verifier(ancienne, nidV3, voyagesV4);
  return null;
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

function depuisV1(f: Objet): Ferme | null {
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
  if (c.pauseJusquA !== undefined) {
    if (!estInstant(c.pauseJusquA)) return null;
    cochon.pauseJusquA = c.pauseJusquA;
  }
  if (c.nomDonne !== undefined) {
    if (typeof c.nomDonne !== 'boolean') return null;
    cochon.nomDonne = c.nomDonne;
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
): Ferme | null {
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
