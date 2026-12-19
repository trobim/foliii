import {
  ARBRES,
  ARBRES_POTS,
  CULTURES,
  EMPLACEMENTS_VERGER,
  ETAPES_ARBRE,
  ETAPES_POTAGER,
  FRUITS,
  LEGUMES,
  PARCELLES_POTAGER,
  SOINS,
  VERGER,
  XP,
  type ArbreId,
  type ArbrePotId,
  type EtapeArbre,
  type EtapePotager,
  type FruitId,
  type LegumeId,
  type RecolteId,
} from '@foliii/content';
import { HEURE, MINUTE, borne, modifierCochon, trouverCochon } from './etat';
import { casesCultures } from './extensions';
import { avancerQuete } from './quetes';
import type { ArbrePlante, CaseFerme, Ferme, Message, Recoltes, Semis, Valeurs } from './types';

/*
 * Potager et verger (15 décembre 2026) : les cultures des extensions du même nom (cultures.ts de
 * packages/content). Règles pures : l'heure est toujours passée en paramètre.
 *
 * Le temps est calculé, jamais simulé : une parcelle garde son heure de plantation, un arbre son
 * heure de plantation et la base du compte de ses fruits (`fruitsDepuis`). L'étape, la part
 * poussée et le nombre de fruits se lisent à toute heure (`etatParcelle`, `etatArbre`). Les
 * plantes poussent en temps réel, même hors jeu et au-delà de SOINS.plafondHeures (c'est plus
 * gentil : rien ne s'abîme jamais, une récolte prête attend sans limite).
 *
 * Invariants : le panier (`ferme.recoltes`) est fait d'entiers de 1 à CULTURES.stockMax (une
 * sorte à 0 n'y est pas) ; un arbre porte de 0 à VERGER.fruitsMaxParArbre fruits ;
 * `ferme.potager` et `ferme.verger` ont une case par emplacement de leur extension si elle est
 * achetée, aucune sinon.
 */

type Resultat = { ok: boolean; ferme: Ferme; message: Message };

const message = (cle: Extract<Message, { groupe: 'cultures' }>['cle'], valeurs: Valeurs = {}) =>
  ({ groupe: 'cultures', cle, valeurs }) as Message;

const legumeDe = (id: unknown) => LEGUMES.find((l) => l.id === id);
const arbreDe = (id: unknown) => ARBRES.find((a) => a.id === id);
const fruitDe = (id: unknown) => FRUITS.find((f) => f.id === id);
const nomRecolte = (id: RecolteId) => (legumeDe(id) ?? fruitDe(id))!.nom.toLowerCase();

/** « 25 min », « 1 h », « 1 h 30 min » : un temps qui reste, arrondi à la minute du dessus. */
export function dureeCulture(ms: number): string {
  const m = Math.max(1, Math.ceil(Math.max(0, ms) / MINUTE));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r === 0 ? `${h} h` : `${h} h ${r} min`;
}

/** L'étape d'une parcelle qui a poussé de cette part (0 à 1) de son temps (ETAPES_POTAGER). */
export function etapePotager(progression: number): EtapePotager {
  let etape = ETAPES_POTAGER[0]!.etape;
  for (const e of ETAPES_POTAGER) if (progression >= e.des) etape = e.etape;
  return etape;
}

/** L'étape d'un arbre qui a grandi de cette part (0 à 1) de sa croissance (ETAPES_ARBRE). */
export function etapeArbre(progression: number): EtapeArbre {
  let etape = ETAPES_ARBRE[0]!.etape;
  for (const e of ETAPES_ARBRE) if (progression >= e.des) etape = e.etape;
  return etape;
}

/** Part écoulée (0 à 1) d'une durée commencée à `debut`, à `t`. Une horloge qui recule : 0. */
const part = (debut: number, duree: number, t: number) =>
  Math.min(1, Math.max(0, (t - debut) / duree));

/* ============================================================================
 * Lecture (scène et interface)
 * ========================================================================== */

/** Ce qu'on voit d'une parcelle à l'heure `t`. */
export type EtatParcelle =
  | { etat: 'vide' }
  | {
      etat: 'plante';
      legume: LegumeId;
      etape: EtapePotager;
      /** Part poussée, de 0 (graine) à 1 (prêt) : la barre au-dessus de la parcelle. */
      progression: number;
      /** Heure (ms) où la récolte est prête. */
      pretLe: number;
    };

/** L'état de la parcelle n° `n` à l'heure `t` (vide si elle n'existe pas). */
export function etatParcelle(ferme: Ferme, n: number, t: number): EtatParcelle {
  const s = ferme.potager[n];
  const l = s ? legumeDe(s.legume) : undefined;
  if (!s || !l) return { etat: 'vide' };
  const duree = l.pousseMinutes * MINUTE;
  const progression = part(s.planteLe, duree, t);
  return {
    etat: 'plante',
    legume: l.id,
    etape: etapePotager(progression),
    progression,
    pretLe: s.planteLe + duree,
  };
}

/** Ce qu'on voit d'un emplacement d'arbre à l'heure `t`. */
export type EtatArbre =
  | { etat: 'vide' }
  | {
      etat: 'plante';
      arbre: ArbreId;
      fruit: FruitId;
      etape: EtapeArbre;
      /** Part de croissance, de 0 (jeune pousse) à 1 (adulte). */
      progression: number;
      /** Heure (ms) où l'arbre devient adulte. */
      adulteLe: number;
      /** Fruits qui attendent sur l'arbre (0 à VERGER.fruitsMaxParArbre). */
      fruits: number;
      /** Heure (ms) du prochain fruit ; `null` quand l'arbre en porte déjà le maximum. */
      prochainFruitLe: number | null;
    };

const CROISSANCE = VERGER.croissanceHeures * HEURE;
const PERIODE = VERGER.fruitToutesLesHeures * HEURE;

/** Fruits sur l'arbre à `t` et heure du prochain (base du compte : `fruitsDepuis`, au plus tôt adulte). */
function fruitsDe(a: ArbrePlante, t: number): { fruits: number; prochainFruitLe: number | null } {
  const base = Math.max(a.fruitsDepuis, a.planteLe + CROISSANCE);
  const ecoules = t < base ? 0 : Math.floor((t - base) / PERIODE);
  const fruits = Math.min(VERGER.fruitsMaxParArbre, ecoules);
  return {
    fruits,
    prochainFruitLe: fruits >= VERGER.fruitsMaxParArbre ? null : base + (ecoules + 1) * PERIODE,
  };
}

/** L'état de l'arbre n° `n` à l'heure `t` (vide s'il n'existe pas). */
export function etatArbre(ferme: Ferme, n: number, t: number): EtatArbre {
  const a = ferme.verger[n];
  const def = a ? arbreDe(a.arbre) : undefined;
  if (!a || !def) return { etat: 'vide' };
  const progression = part(a.planteLe, CROISSANCE, t);
  return {
    etat: 'plante',
    arbre: def.id,
    fruit: def.fruit,
    etape: etapeArbre(progression),
    progression,
    adulteLe: a.planteLe + CROISSANCE,
    ...fruitsDe(a, t),
  };
}

/**
 * Une parcelle ou un arbre, avec sa case dans la ferme et son état (pour la scène). Pour un arbre
 * du verger, `objet` est son grand pot (objet déplaçable) et `case` le coin de ce pot.
 */
export interface CultureEnPlace<E> {
  index: number;
  case: CaseFerme;
  etat: E;
  objet?: ArbrePotId;
}

/** Les parcelles du potager (vide si pas acheté), avec leur case et leur état à `t`. */
export function parcellesPotager(ferme: Ferme, t: number): CultureEnPlace<EtatParcelle>[] {
  return casesCultures(ferme)
    .filter((c) => c.extension === 'potager')
    .map((c) => ({
      index: c.index,
      case: { i: c.i, j: c.j },
      etat: etatParcelle(ferme, c.index, t),
    }));
}

/**
 * Les arbres du verger (vide si pas acheté), chacun dans son grand pot déplaçable (ARBRES_POTS) :
 * la case du coin du pot (disposition) et l'état de l'arbre à `t`.
 */
export function arbresVerger(ferme: Ferme, t: number): CultureEnPlace<EtatArbre>[] {
  if (!ferme.achats.includes('verger')) return [];
  return EMPLACEMENTS_VERGER.flatMap((_, n) => {
    const objet = ARBRES_POTS[n];
    const pose = objet ? ferme.disposition[objet] : undefined;
    return objet && pose
      ? [{ index: n, case: { i: pose.i, j: pose.j }, etat: etatArbre(ferme, n, t), objet }]
      : [];
  });
}

/** Ce que fait le toucher d'une parcelle à `t` : planter (vide), récolter (prête), rien (pousse). */
export function actionParcelle(ferme: Ferme, n: number, t: number): 'planter' | 'recolter' | null {
  if (!existe(ferme.potager, n)) return null;
  const e = etatParcelle(ferme, n, t);
  if (e.etat === 'vide') return 'planter';
  return e.etape === 'pret' ? 'recolter' : null;
}

/** Ce que fait le toucher d'un arbre à `t` : planter (vide), cueillir (fruits), rien sinon. */
export function actionArbre(ferme: Ferme, n: number, t: number): 'planter' | 'cueillir' | null {
  if (!existe(ferme.verger, n)) return null;
  const e = etatArbre(ferme, n, t);
  if (e.etat === 'vide') return 'planter';
  return e.fruits > 0 ? 'cueillir' : null;
}

/** Le panier, dans l'ordre de LEGUMES puis de FRUITS, sans ce qui est à 0. */
export function panier(ferme: Ferme): { recolte: RecolteId; n: number }[] {
  return [...LEGUMES, ...FRUITS]
    .map((x) => ({ recolte: x.id, n: ferme.recoltes[x.id] ?? 0 }))
    .filter((x) => x.n > 0);
}

/* ============================================================================
 * Actions (le temps `t` est l'heure de la ferme, déjà avancée)
 * ========================================================================== */

const existe = (cases: readonly unknown[], n: number) =>
  Number.isInteger(n) && n >= 0 && n < cases.length;

const rienIci = (ferme: Ferme): Resultat => ({ ok: false, ferme, message: message('rienIci') });

/** Le panier avec `n` de plus (ou de moins) de cette récolte ; une sorte à 0 en sort. */
function ajouter(recoltes: Recoltes, id: RecolteId, n: number): Recoltes {
  const v = (recoltes[id] ?? 0) + n;
  const res: Recoltes = { ...recoltes };
  if (v > 0) res[id] = v;
  else delete res[id];
  return res;
}

const place = (ferme: Ferme, id: RecolteId) => CULTURES.stockMax - (ferme.recoltes[id] ?? 0);

/** Plante une graine gratuite sur une parcelle vide (+XP.plantation). */
export function planter(ferme: Ferme, n: number, legume: LegumeId, t: number): Resultat {
  const l = legumeDe(legume);
  if (!l || !existe(ferme.potager, n)) return rienIci(ferme);
  if (ferme.potager[n]) return { ok: false, ferme, message: message('potager.dejaPlante') };
  const potager = ferme.potager.slice();
  potager[n] = { legume: l.id, planteLe: t };
  return {
    ok: true,
    ferme: { ...ferme, potager, xp: ferme.xp + XP.plantation },
    message: message('potager.plante', {
      type: l.nom.toLowerCase(),
      duree: dureeCulture(l.pousseMinutes * MINUTE),
    }),
  };
}

/** Récolte une parcelle prête : +1 au panier, +XP.recolte, la parcelle redevient vide. */
export function recolter(ferme: Ferme, n: number, t: number): Resultat {
  if (!existe(ferme.potager, n)) return rienIci(ferme);
  const e = etatParcelle(ferme, n, t);
  if (e.etat === 'vide') return rienIci(ferme);
  if (e.etape !== 'pret') {
    return {
      ok: false,
      ferme,
      message: message('potager.pasPret', { duree: dureeCulture(e.pretLe - t) }),
    };
  }
  const type = nomRecolte(e.legume);
  if (place(ferme, e.legume) <= 0) {
    return { ok: false, ferme, message: message('panier.plein', { type }) };
  }
  const potager = ferme.potager.slice();
  potager[n] = null;
  return {
    ok: true,
    ferme: {
      ...ferme,
      potager,
      recoltes: ajouter(ferme.recoltes, e.legume, 1),
      xp: ferme.xp + XP.recolte,
    },
    message: message('potager.recolte', { type }),
  };
}

/** Plante un arbre gratuit sur un emplacement vide du verger (+XP.plantation). */
export function planterArbre(ferme: Ferme, n: number, arbre: ArbreId, t: number): Resultat {
  const a = arbreDe(arbre);
  if (!a || !existe(ferme.verger, n)) return rienIci(ferme);
  if (ferme.verger[n]) return { ok: false, ferme, message: message('verger.dejaPlante') };
  const verger = ferme.verger.slice();
  verger[n] = { arbre: a.id, planteLe: t, fruitsDepuis: t + CROISSANCE };
  return {
    ok: true,
    ferme: { ...ferme, verger, xp: ferme.xp + XP.plantation },
    message: message('verger.plante', {
      type: a.nom.toLowerCase(),
      duree: dureeCulture(CROISSANCE),
    }),
  };
}

/**
 * Cueille les fruits de l'arbre : autant que le panier en prend, +XP.recolte par fruit. Ceux qui
 * restent attendent sur l'arbre ; le temps déjà commencé pour le fruit suivant est gardé (s'il
 * portait déjà le maximum, le suivant arrive une période entière plus tard).
 */
export function cueillir(ferme: Ferme, n: number, t: number): Resultat {
  if (!existe(ferme.verger, n)) return rienIci(ferme);
  const a = ferme.verger[n];
  const e = etatArbre(ferme, n, t);
  if (!a || e.etat === 'vide') return rienIci(ferme);
  if (e.etape !== 'adulte') {
    return {
      ok: false,
      ferme,
      message: message('verger.jeune', { duree: dureeCulture(e.adulteLe - t) }),
    };
  }
  if (e.fruits === 0) {
    const dans = (e.prochainFruitLe ?? t) - t;
    return {
      ok: false,
      ferme,
      message: message('verger.pasDeFruit', { duree: dureeCulture(dans) }),
    };
  }
  const k = Math.min(e.fruits, place(ferme, e.fruit));
  if (k <= 0) {
    return { ok: false, ferme, message: message('panier.plein', { type: nomRecolte(e.fruit) }) };
  }
  const base = Math.max(a.fruitsDepuis, e.adulteLe);
  const reste = e.fruits - k;
  const fruitsDepuis =
    e.fruits >= VERGER.fruitsMaxParArbre ? t - reste * PERIODE : base + k * PERIODE;
  const verger = ferme.verger.slice();
  verger[n] = { ...a, fruitsDepuis };
  return {
    ok: true,
    ferme: {
      ...ferme,
      verger,
      recoltes: ajouter(ferme.recoltes, e.fruit, k),
      xp: ferme.xp + k * XP.recolte,
    },
    message: message('verger.cueilli', { n: k }),
  };
}

/**
 * Donne une récolte du panier à un cochon d'Inde : comme un repas (refusé s'il n'a plus faim,
 * SOINS.seuilRassasie), avec le rassasiement et le bonheur de LEGUMES ou FRUITS ; compte pour la
 * quête « nourrir ». Panier vide : refus gentil.
 */
export function donnerRecolte(ferme: Ferme, cochonId: string, recolte: RecolteId): Resultat {
  const r = legumeDe(recolte) ?? fruitDe(recolte);
  if (!r) return rienIci(ferme);
  const c = trouverCochon(ferme, cochonId);
  if ((ferme.recoltes[r.id] ?? 0) <= 0) {
    return { ok: false, ferme, message: message('panier.vide', { type: r.nom.toLowerCase() }) };
  }
  if (c.satiete >= SOINS.seuilRassasie) {
    return {
      ok: false,
      ferme,
      message: { groupe: 'reactions', cle: 'plusFaim', valeurs: { nom: c.nom } },
    };
  }
  const g = modifierCochon(ferme, cochonId, (x) => ({
    ...x,
    satiete: borne(x.satiete + r.rassasie),
    bonheur: borne(x.bonheur + r.bonheur),
  }));
  return {
    ok: true,
    ferme: avancerQuete({ ...g, recoltes: ajouter(ferme.recoltes, r.id, -1) }, 'nourrir'),
    message: message('panier.mange', { nom: c.nom }),
  };
}

/* ============================================================================
 * Réparation (achat, lecture d'une sauvegarde)
 * ========================================================================== */

type Objet = Record<string, unknown>;
const estObjet = (x: unknown): x is Objet =>
  typeof x === 'object' && x !== null && !Array.isArray(x);
const estInstant = (x: unknown): x is number =>
  typeof x === 'number' && Number.isFinite(x) && x >= 0;

/** Une parcelle lue : un légume connu planté à une heure lisible, jamais après `majLe`. */
function semisLu(x: unknown, majLe: number): Semis | null {
  if (!estObjet(x) || !estInstant(x.planteLe)) return null;
  const l = legumeDe(x.legume);
  // `+ 0` change −0 en 0 (JSON l'écrit 0) : une ferme relue reste identique.
  return l ? { legume: l.id, planteLe: Math.min(x.planteLe, majLe) + 0 } : null;
}

/**
 * Un arbre lu : un arbre connu planté à une heure lisible (jamais après `majLe`) ; la base des
 * fruits, abîmée, reprend l'heure où il devient adulte, et reste entre celle-ci et `majLe`.
 */
function arbreLu(x: unknown, majLe: number): ArbrePlante | null {
  if (!estObjet(x) || !estInstant(x.planteLe)) return null;
  const a = arbreDe(x.arbre);
  if (!a) return null;
  const planteLe = Math.min(x.planteLe, majLe) + 0; // −0 → 0, comme pour le potager
  const adulte = planteLe + CROISSANCE;
  const lu = estInstant(x.fruitsDepuis) ? x.fruitsDepuis : adulte;
  return { arbre: a.id, planteLe, fruitsDepuis: Math.max(adulte, Math.min(lu, majLe)) };
}

const memesCases = <T>(a: readonly T[], b: readonly T[]) =>
  a.length === b.length && a.every((x, k) => JSON.stringify(x) === JSON.stringify(b[k]));

/**
 * Remet les cultures en ordre (après un achat, à la lecture) : une case par parcelle du potager
 * et par emplacement du verger si l'extension est achetée (vides au départ), aucune sinon ; une
 * case abîmée (légume ou arbre inconnu, heure illisible) redevient vide ; une heure dans le futur
 * est ramenée à `majLe`. Le panier ne garde que des récoltes connues, en entiers de 1 à
 * CULTURES.stockMax (arrondis vers le bas). Ferme rendue telle quelle si rien ne change.
 */
export function reparerCultures(ferme: Ferme): Ferme {
  const lus = (x: unknown) => (Array.isArray(x) ? (x as unknown[]) : []);
  const potager = ferme.achats.includes('potager')
    ? PARCELLES_POTAGER.map((_, n) => semisLu(lus(ferme.potager)[n], ferme.majLe))
    : [];
  const verger = ferme.achats.includes('verger')
    ? EMPLACEMENTS_VERGER.map((_, n) => arbreLu(lus(ferme.verger)[n], ferme.majLe))
    : [];
  const brut: unknown = ferme.recoltes;
  const panierLu = estObjet(brut) ? brut : {};
  const recoltes: Recoltes = {};
  for (const x of [...LEGUMES, ...FRUITS]) {
    const v = panierLu[x.id];
    if (typeof v !== 'number' || !Number.isFinite(v)) continue;
    const n = Math.min(CULTURES.stockMax, Math.floor(v));
    if (n > 0) recoltes[x.id] = n;
  }
  const memes =
    Array.isArray(ferme.potager) &&
    Array.isArray(ferme.verger) &&
    memesCases(potager, ferme.potager) &&
    memesCases(verger, ferme.verger) &&
    estObjet(brut) &&
    JSON.stringify(recoltes) === JSON.stringify(brut);
  return memes ? ferme : { ...ferme, potager, verger, recoltes };
}
