import type { CartePostaleId, NourritureId, SexeId, TEXTES, TypeId } from '@foliii/content';

export interface Cochon {
  /** Unique et stable ; sert aussi de graine de robe à la scène. */
  id: string;
  nom: string;
  /** 0 à 100. */
  satiete: number;
  hydratation: number;
  bonheur: number;
  /** Heure du dernier câlin en ms, 0 = jamais. */
  dernierCalinLe: number;
  /** Page du carnet (race ou héros). */
  type: TypeId;
  sexe: SexeId;
  /** Naissance (ms). Les cochons d'Inde reçus (sans `parents`) sont toujours adultes. */
  neLe: number;
  /** Ids des deux parents, pour un bébé né à la ferme. */
  parents?: [string, string] | undefined;
  /** Repos après une naissance, jusqu'à cet instant (ms). */
  pauseJusquA?: number | undefined;
  /** Le joueur a choisi ce nom (sinon, nom tiré au dé à la naissance). */
  nomDonne?: boolean | undefined;
}

/** Le nid douillet occupé : le duo fait la sieste, les bébés arrivent à `finPrevue`. */
export interface NidOccupe {
  etat: 'occupe';
  parents: [string, string];
  debut: number;
  finPrevue: number;
  bonusMiniDefi: boolean;
  /** Les deux parents étaient « très contents » au départ (bonus de surprise). */
  tresContents: boolean;
  /** Graine du tirage des bébés. */
  graine: number;
}

/** Nid préparé par le joueur : il attend, sans limite, qu'un duo puisse venir. */
export interface NidPrepare {
  etat: 'prepare';
  /** Mini-défi réussi : nid doré (bonus de surprise, chance d'un bébé de plus). */
  bonusMiniDefi: boolean;
  /** Graine du tirage des bébés. */
  graine: number;
}

/** Le nid douillet, en 3 états : plat (`vide`), préparé (`prepare`), sieste (`occupe`). */
export type Nid = { etat: 'vide' } | NidPrepare | NidOccupe;

export interface Carnet {
  /** Nombre de cochons d'Inde obtenus par type, depuis le début (un départ au Pérou ne l'efface pas). */
  types: Partial<Record<TypeId, number>>;
  /** Clés des recettes découvertes (`cleRecette`, ex. « americain+abyssin »). */
  recettes: string[];
}

/**
 * J2+ : un cochon d'Inde parti en vacances au Pérou. Sa carte postale (et un champignon) arrive
 * `PEROU.carteApresMinutes` après le départ ; la carte reçue reste dans la collection.
 */
export interface Voyage {
  cochonId: string;
  nom: string;
  type: TypeId;
  /** Départ (ms). */
  parti: number;
  /** La carte qu'il enverra (dans l'ordre de CARTES_POSTALES). */
  carte: CartePostaleId;
  /** Arrivée de la carte (ms) ; absent tant qu'elle est en route. */
  recueLe?: number | undefined;
}

export interface Ferme {
  version: 4;
  /** ms */
  creeLe: number;
  majLe: number;
  /** 0 à 100, commune à la cabane. */
  proprete: number;
  /** Stock actuel de champignons exotiques. */
  champignons: number;
  /** ms, base de la recharge des champignons. */
  champignonsMajLe: number;
  /** 1 à la création. */
  visites: number;
  cochons: Cochon[];
  carnet: Carnet;
  nid: Nid;
  /** Numéro du prochain bébé : ids `bebe-1`, `bebe-2`… jamais réutilisés. */
  prochainId: number;
  /** J2+ : les vacances au Pérou, dans l'ordre des départs (cartes en route ou reçues). */
  voyages: Voyage[];
}

export type Action =
  | { type: 'nourrir'; cochonId: string; nourriture: NourritureId }
  | { type: 'eau'; cochonId: string }
  | { type: 'calin'; cochonId: string }
  | { type: 'nettoyer' }
  /** Prépare le nid plat après le mini-défi ; le duo s'y installe dès qu'il le peut. */
  | { type: 'preparerNid'; miniDefiReussi: boolean; graine: number }
  /** Le nid préparé (pas encore occupé) redevient plat, gratuitement. */
  | { type: 'defaireNid' }
  | { type: 'nommer'; cochonId: string; nom: string }
  | { type: 'perou'; cochonId: string };

export type Reaction = keyof typeof TEXTES.reactions;

/** Valeurs des modèles de TEXTES : {nom}, {nom2}, {n}, {type}, {a}, {b}, {noms}, {duree}. */
export interface Valeurs {
  nom?: string;
  nom2?: string;
  n?: number | string;
  type?: string;
  a?: string;
  b?: string;
  /** Liste de noms déjà jointe (« Pistache, Nougat et Biscotte »). */
  noms?: string;
  /** Durée déjà écrite (« 3 h », « 12 min », « 2 jours »). */
  duree?: string;
}

/**
 * Un texte de TEXTES à afficher, avec ses valeurs déjà connues. Voir `texteDe`.
 * `suite` : un second texte affiché après le premier (ex. le nid qui attend, puis la raison).
 */
export type Message = (
  | { groupe: 'reactions'; cle: keyof typeof TEXTES.reactions; valeurs: Valeurs }
  | { groupe: 'reproduction'; cle: keyof typeof TEXTES.reproduction; valeurs: Valeurs }
  | { groupe: 'carnet'; cle: keyof typeof TEXTES.carnet; valeurs: Valeurs }
  | { groupe: 'absence'; cle: keyof typeof TEXTES.absence; valeurs: Valeurs }
) & { suite?: Message };

/** Ce que Piquou doit annoncer après un passage du temps (voir `evenementsEntre`). */
export type Evenement =
  /** Le duo arrive au nid préparé et fait la sieste. */
  | { type: 'installation'; parents: [string, string]; message: Message }
  | { type: 'naissance'; parents: [string, string]; bebes: string[]; message: Message }
  /** Après une naissance, le nid redevient plat (à repréparer). */
  | { type: 'nidDefait'; message: Message }
  | { type: 'rareteSurprise'; cochonId: string; typeId: TypeId; message: Message }
  | { type: 'nouvelleRecette'; recette: string; typeId: TypeId; message: Message }
  | { type: 'nouvellePage'; typeId: TypeId; message: Message }
  | { type: 'carnetComplet'; message: Message }
  | { type: 'devenuAdulte'; cochonId: string; message: Message }
  /** J2+ : la carte postale d'un vacancier arrive du Pérou, avec un champignon. */
  | { type: 'cartePostale'; cochonId: string; carte: CartePostaleId; message: Message };

/**
 * J2+ : la carte « Pendant ton absence », à l'ouverture du jeu. `duree` = temps passé loin de la
 * ferme ; `lignes` = ce qui s'est passé, dans l'ordre des événements. Voir `bilanAbsence`.
 */
export interface BilanAbsence {
  duree: Message;
  lignes: Message[];
}

export interface Resultat {
  ferme: Ferme;
  ok: boolean;
  /**
   * Texte J1 (TEXTES.reactions). Pour les actions J2, une réaction proche : préférer `message`.
   */
  reaction: Reaction;
  /** Le texte exact à afficher, toutes actions comprises : `texteDe(resultat.message)`. */
  message: Message;
  /** Ce qui s'est passé pendant le temps écoulé avant l'action (naissance…). */
  evenements: Evenement[];
  cochonId?: string;
}

/** Pourquoi le nid préparé attend (= clés de TEXTES.reproduction), dans l'ordre de priorité. */
export type RaisonAttente =
  | 'attenteCabanePleine'
  | 'attentePasAdultes'
  | 'attentePasContents'
  | 'attenteEnPause'
  | 'attentePasDeCopains';

/** Le duo qui peut s'installer au nid, ou la raison de l'attente. Voir `coupleDuNid`. */
export type DuoDuNid =
  { ok: true; maleId: string; femelleId: string } | { ok: false; raison: RaisonAttente };

/**
 * Apparence du nid dans la scène (= clés de TEXTES.interface.etatsNid). `prepare` n'est plus
 * renvoyé depuis le 12/12 (tout nid préparé est doré) ; gardé pour ne pas casser l'interface.
 */
export type ApparenceNid = 'plat' | 'prepare' | 'dore' | 'occupe';

/** Actions du menu en cercle du nid (= clés de TEXTES.interface). */
export type ActionNid = 'preparerNid' | 'defaireNid';
