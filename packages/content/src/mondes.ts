/* ============================================================================
 * Les mondes d'après la Neige (décision de Fabio, 25 décembre 2026) : Volcan, puis Jungle, puis
 * Espace. Ils suivent tous la même règle, écrite une fois ici et dans game-core (mondes.ts) ;
 * chaque monde n'apporte que ses chiffres, ses textes et ses trois mini-jeux.
 *
 * Règles pour un enfant :
 * - « Un nouveau portail s'ouvre à un certain niveau. »
 * - « Touche un cochon d'Inde sauvage : il file, suis-le (jeu 1), puis gagne sa confiance (jeu 2). »
 * - « Sa jauge est pleine ? Il vient vivre à ta ferme. »
 * - « Après 2 adoptions, le repaire s'ouvre : un héros t'attend pour un défi (jeu 3). »
 *
 * Jamais de punition : rater ne coûte que du temps, la confiance gagnée ne baisse jamais, et un
 * cochon d'Inde prêt attend aussi longtemps qu'il faut (ferme pleine, plus d'adoption du jour).
 *
 * Ce fichier n'importe que des types de ./index (pas de valeur), comme neige.ts.
 * ========================================================================== */
import type { MondeId, TypeId } from './index';
import { ESPACE, TEXTES_ESPACE } from './espace';
import { JUNGLE, TEXTES_JUNGLE } from './jungle';
import { TEXTES_VOLCAN, VOLCAN } from './volcan';

/** Les mondes ouverts qui suivent la règle commune, dans l'ordre où ils s'ouvrent. */
export const MONDES_AVENTURE_IDS = [
  'volcan',
  'jungle',
  'espace',
] as const satisfies readonly MondeId[];
export type MondeAventureId = (typeof MONDES_AVENTURE_IDS)[number];

/**
 * Où est le portail de chaque monde : à la ferme, ou dans un autre monde (les quatre côtés de la
 * ferme sont pris). Le Mont Braise est un carrefour : la Jungle à sa gauche, l'Espace à sa
 * droite.
 */
export const PORTAIL_DANS: Readonly<Record<MondeAventureId, 'ferme' | MondeAventureId>> = {
  volcan: 'ferme',
  jungle: 'volcan',
  espace: 'volcan',
};

export interface ReglageMonde {
  monde: MondeId;
  /** Niveau du joueur qui ouvre le portail. */
  niveauDeblocage: number;
  /** Cochons d'Inde sauvages présents ; un adopté est remplacé aussitôt. */
  sauvages: number;
  /** Leur type (TYPES), aussi le préfixe de leurs ids (`braise-3`). */
  typeSauvage: TypeId;
  /** Points de la jauge de confiance (un par réussite du jeu 2). */
  confiance: number;
  /** Points donnés par un champignon exotique. */
  champignon: number;
  /** Stock d'adoptions, qui se recharge comme les champignons. */
  adoptions: { stockMax: number; rechargeMs: number };
  heros: {
    type: TypeId;
    /** Adoptions (au total) avant que son repaire s'ouvre. */
    adoptesAvant: number;
    /** Il rejoint la ferme quand son défi est gagné ; faux : il y vit déjà, il gagne son pouvoir. */
    rejoint: boolean;
  };
  recompenses: {
    sauvage: { xp: number; pieces: number };
    heros: { xp: number; pieces: number };
  };
  /** Noms tirés pour les sauvages (renommables à la ferme). */
  noms: readonly string[];
}

/**
 * Les textes d'un monde. {nom} = un nom, {n} = un nombre. Messages : 70 caractères au plus,
 * libellés : 30 au plus, boutons : un seul mot.
 */
export interface TextesMonde {
  libelles: {
    lieu: string;
    /** Nom accessible du canvas 3D. */
    scene: string;
    /** Le portail, à la ferme (nom accessible). */
    portail: string;
    partir: string;
    rentrer: string;
    /** Nom accessible de la jauge. */
    confiance: string;
    sauvage: string;
    /** Le repaire du héros. */
    repaire: string;
    /** Titre de la carte plein écran quand le défi du héros est gagné. */
    heros: string;
    origineAdopte: string;
    adoptionsRestantes: string;
  };
  porte: { verrouillee: string; depart: string; retour: string };
  reactions: { moment: string; champignon: string; parti: string; pasEncore: string };
  adoption: {
    reussie: string;
    fermePleine: string;
    plusAujourdhui: string;
    plusAujourdhuiBientot: string;
    pret: string;
  };
  heros: {
    repaireFerme: string;
    /** Combien d'adoptions il manque ({n}). */
    indice: string;
    repaireOuvert: string;
    defi: string;
    gagne: string;
    fermePleine: string;
    repaireVide: string;
  };
  carnet: { cadenasNiveau: string; indiceSauvage: string; indiceHeros: string };
}

export const MONDES: Readonly<Record<MondeAventureId, ReglageMonde>> = {
  volcan: VOLCAN,
  jungle: JUNGLE,
  espace: ESPACE,
};

export const TEXTES_MONDES: Readonly<Record<MondeAventureId, TextesMonde>> = {
  volcan: TEXTES_VOLCAN,
  jungle: TEXTES_JUNGLE,
  espace: TEXTES_ESPACE,
};

export const estMondeAventure = (id: string): id is MondeAventureId =>
  (MONDES_AVENTURE_IDS as readonly string[]).includes(id);
