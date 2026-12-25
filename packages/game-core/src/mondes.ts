/**
 * Les mondes d'après la Neige (Volcan, puis Jungle et Espace) : une seule règle pour tous, avec
 * les chiffres de MONDES et les textes de TEXTES_MONDES (packages/content). Règles pures : l'heure
 * est passée en paramètre, le hasard vient de la graine de la ferme et du numéro de chaque sauvage.
 *
 * L'état d'un monde (`ferme.mondes[id]`) n'est écrit qu'à la première action : avant, `mondeDe`
 * rend toujours le même état de départ. Le Mont Givre garde ses propres règles (neige.ts).
 */
import {
  CHAMPIGNONS,
  HEROS,
  MONDES,
  MONDES_AVENTURE_IDS,
  REPRODUCTION,
  SOINS,
  type MondeAventureId,
  type TypeId,
} from '@foliii/content';
import { capaciteCabane } from './achats';
import { HEURE, typeDe } from './etat';
import { hasardNumero } from './hasard';
import { graineMarche } from './marche';
import { niveauDe } from './niveaux';
import type {
  CleMonde,
  Cochon,
  EtatMonde,
  Evenement,
  Ferme,
  Message,
  ResultatMonde,
  SauvageMonde,
  Valeurs,
} from './types';

/** Flux de hasard de chaque monde (voir `hasardNumero` ; 1 à 7 sont déjà pris). Ne change jamais. */
const FLUX: Readonly<Record<MondeAventureId, number>> = { volcan: 11, jungle: 12, espace: 13 };

const msg = (
  monde: MondeAventureId,
  cle: CleMonde,
  valeurs: Valeurs = {},
  suite?: Message,
): Message =>
  suite
    ? { groupe: 'monde', monde, cle, valeurs, suite }
    : { groupe: 'monde', monde, cle, valeurs };

const pareil = (nom: string) => nom.normalize('NFC').toLocaleLowerCase('fr');

/* ============================================================================
 * État : tirage des sauvages, départ, recharge
 * ========================================================================== */

/** Le sauvage numéro `numero` de ce monde : toujours le même pour la même graine. */
function tirerSauvage(
  monde: MondeAventureId,
  graine: number,
  numero: number,
  pris: ReadonlySet<string>,
): SauvageMonde {
  const { noms, typeSauvage } = MONDES[monde];
  const r = hasardNumero(graine, FLUX[monde], numero);
  const sexe = r() * 100 < REPRODUCTION.chanceMale ? 'male' : 'femelle';
  const libres = noms.filter((n) => !pris.has(pareil(n)));
  const liste = libres.length > 0 ? libres : noms;
  const nom = liste[Math.floor(r() * liste.length)] ?? liste[0] ?? '';
  return { id: `${typeSauvage}-${numero}`, nom, sexe, confiance: 0 };
}

/** Remplace chaque place vide (`null`) par un nouveau sauvage ; un numéro ne sert qu'une fois. */
function completer(
  monde: MondeAventureId,
  etat: Omit<EtatMonde, 'sauvages'> & { sauvages: readonly (SauvageMonde | null)[] },
  cochons: readonly Pick<Cochon, 'nom'>[],
): EtatMonde {
  let prochain = etat.prochain;
  const places = Array.from({ length: MONDES[monde].sauvages }, (_, i) => etat.sauvages[i] ?? null);
  const pris = new Set([...places.filter((x) => x !== null), ...cochons].map((x) => pareil(x.nom)));
  const sauvages = places.map((place) => {
    if (place) return place;
    const s = tirerSauvage(monde, etat.graine, prochain, pris);
    prochain += 1;
    pris.add(pareil(s.nom));
    return s;
  });
  return { ...etat, sauvages, prochain };
}

/** Un monde tout neuf : sauvages tirés avec la graine de `creeLe`, stock d'adoptions plein. */
export function mondeDepart(
  monde: MondeAventureId,
  ferme: Pick<Ferme, 'creeLe' | 'majLe' | 'cochons'>,
): EtatMonde {
  return completer(
    monde,
    {
      graine: graineMarche(ferme.creeLe),
      prochain: 1,
      sauvages: [],
      adoptions: MONDES[monde].adoptions.stockMax,
      adoptionsMajLe: ferme.majLe,
      adoptes: 0,
      heros: { gagne: false, retrouve: false },
    },
    ferme.cochons,
  );
}

/** Ce monde dans cette ferme (son état de départ s'il n'a jamais servi). */
export const mondeDe = (ferme: Ferme, monde: MondeAventureId): EtatMonde =>
  ferme.mondes?.[monde] ?? mondeDepart(monde, ferme);

/** Le portail de ce monde est ouvert. */
export const mondeOuvert = (ferme: Ferme, monde: MondeAventureId): boolean =>
  niveauDe(ferme.xp).niveau >= MONDES[monde].niveauDeblocage;

/** Recharge du stock jusqu'à `t` : +1 par `rechargeMs`, jamais au-dessus du maximum. */
function recharger(monde: MondeAventureId, etat: EtatMonde, t: number): EtatMonde {
  const { stockMax, rechargeMs } = MONDES[monde].adoptions;
  if (!Number.isFinite(t)) return etat;
  if (etat.adoptions >= stockMax) {
    return etat.adoptionsMajLe === t ? etat : { ...etat, adoptionsMajLe: t };
  }
  const base = Math.min(etat.adoptionsMajLe, t);
  const gagnes = Math.floor((t - base) / rechargeMs);
  const adoptions = Math.min(stockMax, etat.adoptions + gagnes);
  const adoptionsMajLe = adoptions >= stockMax ? t : base + gagnes * rechargeMs;
  if (adoptions === etat.adoptions && adoptionsMajLe === etat.adoptionsMajLe) return etat;
  return { ...etat, adoptions, adoptionsMajLe };
}

/** Recharge tous les mondes déjà visités (appelé par `avancerFerme`). */
export function rechargerMondes(ferme: Ferme, t: number): Pick<Ferme, 'mondes'> {
  if (!ferme.mondes) return {};
  const mondes = { ...ferme.mondes };
  for (const id of MONDES_AVENTURE_IDS) {
    const etat = mondes[id];
    if (etat) mondes[id] = recharger(id, etat, t);
  }
  return { mondes };
}

/* ============================================================================
 * Actions
 * ========================================================================== */

export type ActionMonde =
  /** Une réussite du jeu 2 : un point de confiance pour ce sauvage. */
  | { type: 'momentMonde'; monde: MondeAventureId; cible: string }
  /** Un champignon exotique offert à ce sauvage (il en faut un en stock). */
  | { type: 'champignonMonde'; monde: MondeAventureId; cible: string }
  /** Toucher un sauvage dont la jauge est pleine : il vient à la ferme. */
  | { type: 'adopterMonde'; monde: MondeAventureId; cible: string }
  /** Le défi du héros est gagné (ou : le toucher quand il attend une place). */
  | { type: 'herosMonde'; monde: MondeAventureId };

/** Ce que rend une action d'un monde à `agir`. */
export interface ResultatAgirMonde {
  ok: boolean;
  ferme: Ferme;
  message: Message;
  detail?: ResultatMonde;
  /** Le cochon d'Inde arrivé à la ferme. */
  cochonId?: string;
  evenements: Evenement[];
}

const avecMonde = (f: Ferme, monde: MondeAventureId, etat: EtatMonde): Ferme => ({
  ...f,
  mondes: { ...f.mondes, [monde]: etat },
});

const fermePleine = (f: Ferme) => f.cochons.length >= capaciteCabane(f);

/** Pourquoi un sauvage prêt doit attendre, avec son texte ; `null` s'il peut venir. */
function attenteDe(
  f: Ferme,
  monde: MondeAventureId,
  etat: EtatMonde,
  t: number,
): { raison: 'fermePleine' | 'plusAujourdhui'; message: Message } | null {
  if (fermePleine(f)) {
    return { raison: 'fermePleine', message: msg(monde, 'adoption.fermePleine') };
  }
  if (etat.adoptions > 0) return null;
  const reste = etat.adoptionsMajLe + MONDES[monde].adoptions.rechargeMs - t;
  return {
    raison: 'plusAujourdhui',
    message:
      reste < HEURE
        ? msg(monde, 'adoption.plusAujourdhuiBientot')
        : msg(monde, 'adoption.plusAujourdhui', { n: Math.ceil(reste / HEURE) }),
  };
}

/** Un nouveau cochon d'Inde adulte à la ferme, avec sa récompense et sa page du carnet. */
function accueillir(
  f: Ferme,
  cochon: Cochon,
  gain: { xp: number; pieces: number },
): { ferme: Ferme; evenements: Evenement[] } {
  const vus = f.carnet.types[cochon.type] ?? 0;
  const ferme: Ferme = {
    ...f,
    cochons: [...f.cochons, cochon],
    xp: f.xp + gain.xp,
    pieces: f.pieces + gain.pieces,
    carnet: { ...f.carnet, types: { ...f.carnet.types, [cochon.type]: vus + 1 } },
  };
  const evenements: Evenement[] =
    vus > 0
      ? []
      : [
          {
            type: 'nouvellePage',
            typeId: cochon.type,
            message: {
              groupe: 'carnet',
              cle: 'nouvellePage',
              valeurs: { type: typeDe(cochon.type).nom },
            },
          },
        ];
  return { ferme, evenements };
}

const besoinsDeDepart = {
  satiete: SOINS.depart,
  hydratation: SOINS.depart,
  bonheur: SOINS.depart,
  dernierCalinLe: 0,
};

/** Le sauvage `i` vient à la ferme s'il le peut ; sinon il attend, jauge pleine. */
function adopter(f: Ferme, monde: MondeAventureId, i: number): ResultatAgirMonde {
  const reglage = MONDES[monde];
  const etat = mondeDe(f, monde);
  const s = etat.sauvages[i]!;
  const attente = attenteDe(f, monde, etat, f.majLe);
  if (attente) {
    return {
      ok: false,
      ferme: f,
      message: attente.message,
      detail: { monde, attente: attente.raison },
      evenements: [],
    };
  }
  const cochon: Cochon = {
    ...besoinsDeDepart,
    id: s.id,
    nom: s.nom,
    type: reglage.typeSauvage,
    sexe: s.sexe,
    neLe: f.majLe,
    adopteAu: reglage.monde,
  };
  const { ferme, evenements } = accueillir(f, cochon, reglage.recompenses.sauvage);
  const adoptes = etat.adoptes + 1;
  const suivant = completer(
    monde,
    {
      ...etat,
      sauvages: etat.sauvages.map((x, j) => (j === i ? null : x)),
      adoptions: etat.adoptions - 1,
      // Stock plein : la recharge part de maintenant.
      adoptionsMajLe: etat.adoptions >= reglage.adoptions.stockMax ? f.majLe : etat.adoptionsMajLe,
      adoptes,
    },
    ferme.cochons,
  );
  const repaire =
    adoptes === reglage.heros.adoptesAvant && !herosParti(f, monde, etat)
      ? msg(monde, 'heros.repaireOuvert')
      : undefined;
  return {
    ok: true,
    ferme: avecMonde(ferme, monde, suivant),
    message: msg(monde, 'adoption.reussie', { nom: s.nom }, repaire),
    detail: { monde, adopte: s.id },
    cochonId: s.id,
    evenements,
  };
}

/** Le héros a déjà quitté son repaire (défi gagné et retrouvé, ou déjà à la ferme). */
const herosParti = (f: Ferme, monde: MondeAventureId, etat: EtatMonde) =>
  etat.heros.retrouve ||
  (MONDES[monde].heros.rejoint && f.cochons.some((c) => c.id === MONDES[monde].heros.type));

const repaireFerme = (monde: MondeAventureId, etat: EtatMonde) =>
  msg(
    monde,
    'heros.repaireFerme',
    {},
    msg(monde, 'heros.indice', { n: MONDES[monde].heros.adoptesAvant - etat.adoptes }),
  );

/**
 * Le défi du héros est gagné : il rejoint la ferme, ou attend une place sans rien perdre. Un héros
 * qui vit déjà à la ferme (Chocolat, Popcorn) gagne son pouvoir.
 */
function gagnerHeros(f: Ferme, monde: MondeAventureId): ResultatAgirMonde {
  const { heros, recompenses } = MONDES[monde];
  const etat = mondeDe(f, monde);
  if (!heros.rejoint) {
    return {
      ok: true,
      ferme: avecMonde(
        {
          ...f,
          xp: f.xp + recompenses.heros.xp,
          pieces: f.pieces + recompenses.heros.pieces,
        },
        monde,
        { ...etat, heros: { gagne: true, retrouve: true } },
      ),
      message: msg(monde, 'heros.gagne'),
      detail: { monde, pouvoir: heros.type },
      evenements: [],
    };
  }
  if (fermePleine(f)) {
    return {
      ok: true,
      ferme: avecMonde(f, monde, { ...etat, heros: { gagne: true, retrouve: false } }),
      message: msg(monde, 'heros.fermePleine'),
      detail: { monde, attente: 'fermePleine' },
      evenements: [],
    };
  }
  const h = HEROS.find((x) => x.id === heros.type);
  if (!h) throw new Error(`Héros introuvable : ${heros.type}`);
  const cochon: Cochon = {
    ...besoinsDeDepart,
    id: h.id,
    nom: h.nom,
    type: heros.type,
    sexe: h.sexe,
    neLe: f.majLe,
  };
  const { ferme, evenements } = accueillir(f, cochon, recompenses.heros);
  return {
    ok: true,
    ferme: avecMonde(ferme, monde, { ...etat, heros: { gagne: true, retrouve: true } }),
    message: msg(monde, 'heros.gagne'),
    detail: { monde, adopte: h.id },
    cochonId: h.id,
    evenements,
  };
}

/**
 * Une action d'un monde sur la ferme `f`, déjà avancée jusqu'à maintenant (`f.majLe`). Toujours un
 * refus gentil (ferme inchangée) : portail fermé, sauvage parti, plus de champignon, jauge pas
 * pleine, repaire fermé ou vide. Une jauge remplie enchaîne tout de suite sur l'adoption.
 */
export function agirMonde(f: Ferme, action: ActionMonde): ResultatAgirMonde {
  const { monde } = action;
  const reglage = MONDES[monde];
  const refus = (message: Message): ResultatAgirMonde => ({
    ok: false,
    ferme: f,
    message,
    evenements: [],
  });
  if (!mondeOuvert(f, monde)) {
    return refus(msg(monde, 'porte.verrouillee', { n: reglage.niveauDeblocage }));
  }
  const etat = mondeDe(f, monde);

  if (action.type === 'herosMonde') {
    if (herosParti(f, monde, etat)) return refus(msg(monde, 'heros.repaireVide'));
    if (etat.adoptes < reglage.heros.adoptesAvant) return refus(repaireFerme(monde, etat));
    return gagnerHeros(f, monde);
  }

  const i = etat.sauvages.findIndex((x) => x.id === action.cible);
  // Id périmé (double appui, ferme remplacée par la synchro) : refus gentil.
  if (i < 0) return refus(msg(monde, 'reactions.parti'));
  const s = etat.sauvages[i]!;
  if (action.type === 'adopterMonde') {
    return s.confiance >= reglage.confiance
      ? adopter(f, monde, i)
      : refus(msg(monde, 'reactions.pasEncore'));
  }

  const champignon = action.type === 'champignonMonde';
  if (champignon && f.champignons <= 0) {
    return refus({ groupe: 'reactions', cle: 'plusDeChampignons', valeurs: {} });
  }
  const gain = champignon ? reglage.champignon : 1;
  const confiance = Math.min(reglage.confiance, s.confiance + gain);
  const stock = champignon
    ? {
        champignons: f.champignons - 1,
        champignonsMajLe: f.champignons >= CHAMPIGNONS.stockMax ? f.majLe : f.champignonsMajLe,
      }
    : {};
  const ferme = avecMonde({ ...f, ...stock }, monde, {
    ...etat,
    sauvages: etat.sauvages.map((x, j) => (j === i ? { ...x, confiance } : x)),
  });
  const reaction = msg(monde, champignon ? 'reactions.champignon' : 'reactions.moment');
  if (confiance < reglage.confiance) {
    return { ok: true, ferme, message: reaction, detail: { monde }, evenements: [] };
  }
  // La réussite compte toujours, même s'il doit attendre une place ou une adoption.
  const a = adopter(ferme, monde, i);
  return { ...a, ok: true, message: { ...reaction, suite: a.message } };
}

/* ============================================================================
 * Lecture pour la scène et l'interface
 * ========================================================================== */

/** Un sauvage et sa jauge ; son `id` est la graine de sa robe. */
export interface VueSauvage extends SauvageMonde {
  max: number;
  pleine: boolean;
}

export interface VueMonde {
  ouvert: boolean;
  niveauDeblocage: number;
  sauvages: VueSauvage[];
  adoptions: { stock: number; max: number };
  adoptes: number;
  /** `ferme` : repaire fermé ; `defi` : à défier ; `attend` : gagné, attend une place ; `parti`. */
  heros: 'ferme' | 'defi' | 'attend' | 'parti';
}

/** Ce monde à `maintenant` (recharge comprise). */
export function etatMonde(ferme: Ferme, monde: MondeAventureId, maintenant: number): VueMonde {
  const reglage = MONDES[monde];
  const t = Number.isFinite(maintenant) ? Math.max(ferme.majLe, maintenant) : ferme.majLe;
  const etat = recharger(monde, mondeDe(ferme, monde), t);
  return {
    ouvert: mondeOuvert(ferme, monde),
    niveauDeblocage: reglage.niveauDeblocage,
    sauvages: etat.sauvages.map((s) => ({
      ...s,
      max: reglage.confiance,
      pleine: s.confiance >= reglage.confiance,
    })),
    adoptions: { stock: etat.adoptions, max: reglage.adoptions.stockMax },
    adoptes: etat.adoptes,
    heros: herosParti(ferme, monde, etat)
      ? 'parti'
      : etat.adoptes < reglage.heros.adoptesAvant
        ? 'ferme'
        : etat.heros.gagne
          ? 'attend'
          : 'defi',
  };
}

/** Ce héros a gagné son pouvoir dans son monde (Chocolat : des fleurs sous ses pas ; Popcorn : il vole). */
export const aSonPouvoir = (ferme: Ferme, type: TypeId): boolean =>
  MONDES_AVENTURE_IDS.some(
    (id) =>
      MONDES[id].heros.type === type &&
      !MONDES[id].heros.rejoint &&
      ferme.mondes?.[id]?.heros.gagne === true,
  );

/** Le texte du repaire du héros : fermé (et combien d'adoptions il manque), défi, ou vide. */
export function messageRepaire(ferme: Ferme, monde: MondeAventureId): Message {
  const etat = mondeDe(ferme, monde);
  if (herosParti(ferme, monde, etat)) return msg(monde, 'heros.repaireVide');
  // Défi gagné, ferme pleine : il attend une place.
  if (etat.heros.gagne && fermePleine(ferme)) return msg(monde, 'heros.fermePleine');
  if (etat.adoptes < MONDES[monde].heros.adoptesAvant) return repaireFerme(monde, etat);
  return msg(monde, 'heros.defi');
}

/** Le texte du portail, à la ferme : « En route » ou le niveau qui l'ouvre. */
export function messagePortail(ferme: Ferme, monde: MondeAventureId): Message {
  return mondeOuvert(ferme, monde)
    ? msg(monde, 'porte.depart')
    : msg(monde, 'porte.verrouillee', { n: MONDES[monde].niveauDeblocage });
}

/* ============================================================================
 * Sauvegarde : relire `mondes` (facultatif, sans changement de version)
 * ========================================================================== */

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const estEntier = (x: unknown, min: number, max = Number.MAX_SAFE_INTEGER): x is number =>
  typeof x === 'number' && Number.isInteger(x) && x >= min && x <= max;

function lireMonde(
  monde: MondeAventureId,
  x: Objet,
  ferme: Pick<Ferme, 'creeLe' | 'majLe' | 'cochons'>,
): EtatMonde {
  const reglage = MONDES[monde];
  const depart = mondeDepart(monde, ferme);
  const aLaFerme = new Set(ferme.cochons.map((c) => c.id));
  const vus = new Set<string>();
  const lus: unknown[] = Array.isArray(x.sauvages) ? x.sauvages.slice(0, reglage.sauvages) : [];
  const sauvages = lus.map((s): SauvageMonde | null => {
    if (!estObjet(s) || typeof s.id !== 'string' || s.id === '') return null;
    if (aLaFerme.has(s.id) || vus.has(s.id)) return null;
    if (typeof s.nom !== 'string' || s.nom === '') return null;
    if (s.sexe !== 'male' && s.sexe !== 'femelle') return null;
    if (!estEntier(s.confiance, 0, reglage.confiance)) return null;
    vus.add(s.id);
    return { id: s.id, nom: s.nom, sexe: s.sexe, confiance: s.confiance };
  });
  // Jamais un numéro déjà donné (ici ou à la ferme).
  const prefixe = `${reglage.typeSauvage}-`;
  const donnes = [...vus, ...aLaFerme]
    .filter((id) => id.startsWith(prefixe))
    .map((id) => Number(id.slice(prefixe.length)))
    .filter((n) => Number.isInteger(n));
  const prochain = Math.max(estEntier(x.prochain, 1) ? x.prochain : 1, ...donnes.map((n) => n + 1));
  const stockOk =
    estEntier(x.adoptions, 0, reglage.adoptions.stockMax) &&
    typeof x.adoptionsMajLe === 'number' &&
    Number.isFinite(x.adoptionsMajLe);
  const heros = estObjet(x.heros) ? x.heros : {};
  return completer(
    monde,
    {
      graine: estEntier(x.graine, Number.MIN_SAFE_INTEGER) ? x.graine : depart.graine,
      prochain,
      sauvages,
      adoptions: stockOk ? (x.adoptions as number) : depart.adoptions,
      adoptionsMajLe: stockOk ? (x.adoptionsMajLe as number) : depart.adoptionsMajLe,
      adoptes: estEntier(x.adoptes, 0) ? x.adoptes : 0,
      heros: { gagne: heros.gagne === true, retrouve: heros.retrouve === true },
    },
    ferme.cochons,
  );
}

/** Relit les mondes d'une sauvegarde ; `undefined` si aucun n'a encore servi. */
export function lireMondes(
  x: unknown,
  ferme: Pick<Ferme, 'creeLe' | 'majLe' | 'cochons'>,
): Ferme['mondes'] {
  if (!estObjet(x)) return undefined;
  const mondes: NonNullable<Ferme['mondes']> = {};
  for (const id of MONDES_AVENTURE_IDS) {
    const lu = x[id];
    if (estObjet(lu)) mondes[id] = lireMonde(id, lu, ferme);
  }
  return Object.keys(mondes).length > 0 ? mondes : undefined;
}
