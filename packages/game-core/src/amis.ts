/**
 * J5 « Les copains » : cadeaux entre fermes et classement entre amis. Fonctions pures : l'heure
 * est toujours passée en paramètre. Le serveur les applique sur la ferme qu'il a lui-même
 * relue (contrat J5) ; le jeu peut les appeler pour savoir quoi proposer.
 */
import {
  AMIS,
  CHAMPIGNONS,
  COMPTE,
  MARCHE,
  REPRODUCTION,
  SEXES,
  SOINS,
  TYPES,
  type SexeId,
  type TypeId,
} from '@foliii/content';
import { capaciteCabane } from './achats';
import { borne, HEURE, MINUTE, naitALaFerme } from './etat';
import { avancerFerme } from './ferme';
import { estHeros } from './marche';
import { estAdulte, partGrandie } from './naissances';
import { niveauDe } from './niveaux';
import { nettoyerNom, nomAuHasard, validerNom } from './noms';
import { auNid } from './nids';
import type { Cochon, Ferme } from './types';

const ADULTE_MS = REPRODUCTION.adulteMinutes * MINUTE;

/** Pourquoi ce cochon d'Inde ne peut pas être offert (ordre de vérification). */
export type RaisonPasOffrir = 'absent' | 'heros' | 'adulte' | 'garde' | 'nid';

/** Ce que le joueur choisit d'offrir. */
export type ContenuCadeau = { type: 'cochon'; cochonId: string } | { type: 'champignon' };

/**
 * Le bébé tel qu'il voyage d'une ferme à l'autre : sans id ni parents (ils sont locaux à la
 * ferme du donneur), avec son âge au départ (il ne grandit pas dans la boîte aux lettres).
 */
export interface CochonCadeau {
  nom: string;
  type: TypeId;
  sexe: SexeId;
  /** Âge au moment du départ (ms), toujours moins que l'âge adulte. */
  ageMs: number;
  satiete: number;
  hydratation: number;
  bonheur: number;
  /** Le donneur avait choisi ce nom. */
  nomDonne?: boolean | undefined;
}

/** Le cadeau enregistré par le serveur et livré au copain. */
export type Cadeau = { type: 'cochon'; cochon: CochonCadeau } | { type: 'champignon' };

/** Refus de `offrirCadeau` (l'API répond `cadeauImpossible`). */
export type ErreurOffrir = RaisonPasOffrir | 'plusDeChampignons';

/** Refus de `recevoirCadeau` : le cadeau attend (`cabanePleine`) ou ne peut pas arriver. */
export type ErreurRecevoir = 'cabanePleine' | 'cadeauImpossible';

/** Score d'une ferme pour le classement entre amis. */
export interface ScoreClassement {
  xp: number;
  niveau: number;
  /** Pages obtenues du carnet (types qui existent dans TYPES). */
  carnet: number;
}

/** Valeurs retenues par le classement (plafonnées par AMIS.plafonds). */
export interface ProgressionRetenue {
  xp: number;
  carnet: number;
}

/**
 * Ce cochon d'Inde peut-il partir chez un copain, à cette heure ? Seulement un bébé de la ferme :
 * jamais un héros (Popcorn, Chocolat, Mimou, Poupi, ni aucun cochon d'Inde sans parents),
 * jamais un adulte, un gardé (cœur cadenas) ni un cochon d'Inde en sieste dans un nid.
 */
export function peutOffrir(
  ferme: Ferme,
  cochonId: string,
  maintenant: number,
): true | RaisonPasOffrir {
  const c = ferme.cochons.find((x) => x.id === cochonId);
  if (!c) return 'absent';
  if (estHeros(c)) return 'heros';
  if (estAdulte(c, maintenant)) return 'adulte';
  if (c.garde) return 'garde';
  if (auNid(ferme, cochonId) !== null) return 'nid';
  return true;
}

/**
 * Offre un bébé ou un champignon. Le temps avance d'abord jusqu'à `maintenant` (un bébé a pu
 * grandir depuis la dernière sauvegarde), puis le bébé quitte la ferme (son envie avec lui) ou
 * le stock de champignons baisse de 1. Le carnet ne perd rien.
 */
export function offrirCadeau(
  ferme: Ferme,
  contenu: ContenuCadeau,
  maintenant: number,
): { ferme: Ferme; cadeau: Cadeau } | { erreur: ErreurOffrir } {
  const f = avancerFerme(ferme, maintenant);
  const t = f.majLe;
  if (contenu.type === 'champignon') {
    if (f.champignons <= 0) return { erreur: 'plusDeChampignons' };
    return {
      ferme: {
        ...f,
        champignons: f.champignons - 1,
        // Stock plein : la recharge repart de maintenant (comme quand on en mange un).
        champignonsMajLe:
          f.champignons >= CHAMPIGNONS.stockMax
            ? Math.max(f.champignonsMajLe, t)
            : f.champignonsMajLe,
      },
      cadeau: { type: 'champignon' },
    };
  }
  const verdict = peutOffrir(f, contenu.cochonId, t);
  if (verdict !== true) return { erreur: verdict };
  const c = f.cochons.find((x) => x.id === contenu.cochonId)!;
  const cochon: CochonCadeau = {
    nom: c.nom,
    type: c.type,
    sexe: c.sexe,
    // L'âge qu'aurait un bébé d'ici aussi grand (une mangeoire améliorée l'a fait grandir plus vite).
    ageMs: Math.round(partGrandie(c, t) * ADULTE_MS),
    satiete: c.satiete,
    hydratation: c.hydratation,
    bonheur: c.bonheur,
  };
  if (c.nomDonne) cochon.nomDonne = true;
  return {
    ferme: {
      ...f,
      cochons: f.cochons.filter((x) => x.id !== c.id),
      envie: f.envie?.cochonId === c.id ? null : f.envie,
    },
    cadeau: { type: 'cochon', cochon },
  };
}

/**
 * Ouvre un cadeau reçu de `dePseudo`. Le temps avance d'abord jusqu'à `maintenant`.
 * - Champignon : +1 au stock, même au-delà du maximum (c'est un cadeau, comme la carte du Pérou).
 * - Bébé : nouvel id local `bebe-N` (via `prochainId`, jamais un id déjà pris), même âge qu'au
 *   départ, page du carnet comptée, fiche « Cadeau de {pseudo} » (`offertPar`). Ses parents sont
 *   factices, `ami:<cadeauId>:a` et `ami:<cadeauId>:b` : avec des parents il reste un bébé qui
 *   grandit (sans parents il serait compté adulte et héros) ; aucun id de la ferme ne commence
 *   par `ami:`, donc il n'est ni l'enfant ni le frère de personne ici (les ids de cadeau sont
 *   uniques). Ses futurs petits sont bien de sa famille.
 * Cabane pleine (`capaciteCabane`) : `cabanePleine`, le cadeau attend dans la boîte.
 */
export function recevoirCadeau(
  ferme: Ferme,
  cadeau: Cadeau,
  dePseudo: string,
  cadeauId: string,
  maintenant: number,
): { ferme: Ferme } | { erreur: ErreurRecevoir } {
  const f = avancerFerme(ferme, maintenant);
  const t = f.majLe;
  if (cadeau.type === 'champignon') {
    return { ferme: { ...f, champignons: f.champignons + 1 } };
  }
  const c = cadeau.cochon;
  const type = TYPES.find((x) => x.id === c.type);
  if (
    !type ||
    !type.obtenable ||
    !naitALaFerme(type) ||
    MARCHE.jamaisConfies.includes(type.id) ||
    !SEXES.some((s) => s.id === c.sexe)
  ) {
    return { erreur: 'cadeauImpossible' };
  }
  if (f.cochons.length >= capaciteCabane(f)) return { erreur: 'cabanePleine' };

  const ids = new Set(f.cochons.map((x) => x.id));
  let numero = f.prochainId;
  while (ids.has(`bebe-${numero}`)) numero += 1;
  const id = `bebe-${numero}`;

  const nomPropre = nettoyerNom(typeof c.nom === 'string' ? c.nom : '');
  const nom =
    validerNom(nomPropre) === 'ok'
      ? nomPropre
      : nomAuHasard(graineDe(cadeauId), { cochons: f.cochons });
  const age = Number.isFinite(c.ageMs) ? Math.min(Math.max(0, c.ageMs), ADULTE_MS - 1) : 0;
  const besoin = (v: number) => (Number.isFinite(v) ? borne(v) : SOINS.depart);
  const recu: Cochon = {
    id,
    nom,
    satiete: besoin(c.satiete),
    hydratation: besoin(c.hydratation),
    bonheur: besoin(c.bonheur),
    dernierCalinLe: 0,
    type: type.id,
    sexe: c.sexe,
    neLe: t - age,
    parents: [`ami:${cadeauId}:a`, `ami:${cadeauId}:b`],
    offertPar: [...dePseudo.trim()].slice(0, COMPTE.pseudo.max).join('') || '?',
  };
  if (c.nomDonne && nom === nomPropre) recu.nomDonne = true;
  return {
    ferme: {
      ...f,
      prochainId: numero + 1,
      cochons: [...f.cochons, recu],
      carnet: {
        ...f.carnet,
        types: { ...f.carnet.types, [type.id]: (f.carnet.types[type.id] ?? 0) + 1 },
      },
    },
  };
}

/** XP, niveau et pages obtenues du carnet (seulement les types qui existent dans TYPES). */
export function scoreClassement(ferme: Ferme): ScoreClassement {
  const xp = Number.isFinite(ferme.xp) ? Math.max(0, ferme.xp) : 0;
  const carnet = TYPES.filter((t) => (ferme.carnet.types[t.id] ?? 0) > 0).length;
  return { xp, niveau: niveauDe(xp).niveau, carnet };
}

/**
 * Ce que le classement retient de la ferme (AMIS.plafonds) :
 * `min(valeurFerme, precedent + parHeure × heures écoulées)`, ou `min(valeurFerme, depart)` sans
 * précédent. La sauvegarde, elle, n'est jamais refusée. Les valeurs ne sont pas arrondies : des
 * sauvegardes fréquentes doivent cumuler leurs petites avances (arrondir à l'affichage).
 */
export function retenirProgression(
  precedent: ProgressionRetenue | null,
  ferme: Ferme,
  ecouleMs: number,
): ProgressionRetenue {
  const { xpParHeure, carnetParHeure, xpDepart, carnetDepart } = AMIS.plafonds;
  const score = scoreClassement(ferme);
  if (!precedent) {
    return { xp: Math.min(score.xp, xpDepart), carnet: Math.min(score.carnet, carnetDepart) };
  }
  const heures = Number.isFinite(ecouleMs) ? Math.max(0, ecouleMs) / HEURE : 0;
  const base = (v: number) => (Number.isFinite(v) ? Math.max(0, v) : 0);
  return {
    xp: Math.min(score.xp, base(precedent.xp) + xpParHeure * heures),
    carnet: Math.min(score.carnet, base(precedent.carnet) + carnetParHeure * heures),
  };
}

/** Graine stable tirée d'un id de cadeau (FNV-1a), pour le nom au hasard de secours. */
function graineDe(texte: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texte.length; i++) {
    h ^= texte.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h | 0;
}
