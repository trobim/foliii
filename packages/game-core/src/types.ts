import type { NourritureId, SexeId, TEXTES, TypeId } from '@foliii/content';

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

/** La naissance en cours au nid douillet. */
export interface Nid {
  parents: [string, string];
  debut: number;
  finPrevue: number;
  bonusMiniDefi: boolean;
  /** Les deux parents étaient « très contents » au départ (bonus de surprise). */
  tresContents: boolean;
  /** Graine du tirage des bébés. */
  graine: number;
}

export interface Carnet {
  /** Nombre de cochons d'Inde obtenus par type, depuis le début (un départ au Pérou ne l'efface pas). */
  types: Partial<Record<TypeId, number>>;
  /** Clés des recettes découvertes (`cleRecette`, ex. « americain+abyssin »). */
  recettes: string[];
}

export interface Ferme {
  version: 2;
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
  nid: Nid | null;
  /** Numéro du prochain bébé : ids `bebe-1`, `bebe-2`… jamais réutilisés. */
  prochainId: number;
}

export type Action =
  | { type: 'nourrir'; cochonId: string; nourriture: NourritureId }
  | { type: 'eau'; cochonId: string }
  | { type: 'calin'; cochonId: string }
  | { type: 'nettoyer' }
  | {
      type: 'reproduire';
      cochonId: string;
      /** Sinon, le meilleur partenaire possible est choisi. */
      partenaireId?: string | undefined;
      miniDefiReussi: boolean;
      graine: number;
    }
  | { type: 'nommer'; cochonId: string; nom: string }
  | { type: 'perou'; cochonId: string };

export type Reaction = keyof typeof TEXTES.reactions;

/** Valeurs des modèles de TEXTES : {nom}, {nom2}, {n}, {type}, {a}, {b}. */
export interface Valeurs {
  nom?: string;
  nom2?: string;
  n?: number | string;
  type?: string;
  a?: string;
  b?: string;
}

/** Un texte de TEXTES à afficher, avec ses valeurs déjà connues. Voir `texteDe`. */
export type Message =
  | { groupe: 'reactions'; cle: keyof typeof TEXTES.reactions; valeurs: Valeurs }
  | { groupe: 'reproduction'; cle: keyof typeof TEXTES.reproduction; valeurs: Valeurs }
  | { groupe: 'carnet'; cle: keyof typeof TEXTES.carnet; valeurs: Valeurs };

/** Ce que Piquou doit annoncer après un passage du temps (voir `evenementsEntre`). */
export type Evenement =
  | { type: 'naissance'; parents: [string, string]; bebes: string[]; message: Message }
  | { type: 'rareteSurprise'; cochonId: string; typeId: TypeId; message: Message }
  | { type: 'nouvelleRecette'; recette: string; typeId: TypeId; message: Message }
  | { type: 'nouvellePage'; typeId: TypeId; message: Message }
  | { type: 'carnetComplet'; message: Message }
  | { type: 'devenuAdulte'; cochonId: string; message: Message };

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

/** Raisons d'un refus de l'action « Bébés » (= clés de TEXTES.reproduction). */
export type RaisonRefus =
  | 'refusPasAdulte'
  | 'refusEnPause'
  | 'refusPasContent'
  | 'refusPasPartenaire'
  | 'refusCabanePleine'
  | 'refusNidOccupe';
