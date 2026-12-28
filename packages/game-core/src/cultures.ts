import {
  ARBRES,
  ARBRES_POTS,
  PARCELLES,
  CULTURES,
  EMPLACEMENTS_VERGER,
  ETAPES_ARBRE,
  ETAPES_POTAGER,
  FRUITS,
  LEGUMES,
  OBJETS_DEPLACABLES,
  PARCELLES_POTAGER,
  POTS,
  SOINS,
  VERGER,
  XP,
  estPot,
  type ArbreId,
  type ArbrePotId,
  type ParcelleId,
  type EtapeArbre,
  type EtapePotager,
  type FruitId,
  type LegumeId,
  type PotId,
  type RecolteId,
} from '@foliii/content';
import { enPhrase, t } from '@foliii/langues';
import { HEURE, MINUTE, borne, modifierCochon, trouverCochon } from './etat';
import { pousseEnMoins } from './ameliorations';
import { casesCultures } from './extensions';
import { satisfaireEnvie } from './envies';
import { ajouterStock, conseilStockVide, lireStock, placesLibres, stockDe } from './gardeManger';
import { avancerQuete } from './quetes';
import type { ArbrePlante, CaseFerme, Ferme, Message, PotsFerme, Semis, Valeurs } from './types';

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
 * Plantations payantes et petits pots (19 décembre 2026) : une graine coûte LEGUMES[].prixGraine,
 * un jeune arbre ARBRES[].prix ; une récolte donne CULTURES.recolteParParcelle (potager) ou
 * CULTURES.recolteParPot (petit pot), tout ou rien selon la place du garde-manger
 * (gardeManger.ts) ; une cueillette prend autant de fruits que la place le permet.
 *
 * Invariants : les pièces ne deviennent jamais négatives ; un arbre porte de 0 à
 * VERGER.fruitsMaxParArbre fruits ; `ferme.potager` et `ferme.verger` ont une case par
 * emplacement de leur extension si elle est achetée, aucune sinon ; `ferme.pots` a une clé par
 * petit pot présent (offert ou acheté), et seulement eux.
 */

type Resultat = { ok: boolean; ferme: Ferme; message: Message };

const message = (cle: Extract<Message, { groupe: 'cultures' }>['cle'], valeurs: Valeurs = {}) =>
  ({ groupe: 'cultures', cle, valeurs }) as Message;

const legumeDe = (id: unknown) => LEGUMES.find((l) => l.id === id);
const arbreDe = (id: unknown) => ARBRES.find((a) => a.id === id);
const fruitDe = (id: unknown) => FRUITS.find((f) => f.id === id);

/** « 25 min », « 1 h », « 1 h 30 min » : un temps qui reste, arrondi à la minute du dessus. */
export function dureeCulture(ms: number): string {
  const m = Math.max(1, Math.ceil(Math.max(0, ms) / MINUTE));
  if (m < 60) return t('{n} min', { n: m });
  const h = Math.floor(m / 60);
  const r = m % 60;
  const heures = t('{n} h', { n: h });
  return r === 0 ? heures : `${heures} ${t('{n} min', { n: r })}`;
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
  return etatSemis(ferme.potager[n], t);
}

/** L'état du petit pot `pot` à l'heure `t` (vide s'il est vide ou absent). Comme une parcelle. */
export function etatPot(ferme: Ferme, pot: PotId, t: number): EtatParcelle {
  return etatSemis(aLePot(ferme, pot) ? ferme.pots[pot] : null, t);
}

function etatSemis(s: Semis | null | undefined, t: number): EtatParcelle {
  const l = s ? legumeDe(s.legume) : undefined;
  if (!s || !l) return { etat: 'vide' };
  const duree = l.pousseMinutes * MINUTE;
  const pretLe = s.pretLe ?? s.planteLe + duree;
  const progression = part(s.planteLe, Math.max(1, pretLe - s.planteLe), t);
  return {
    etat: 'plante',
    legume: l.id,
    etape: etapePotager(progression),
    progression,
    pretLe,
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
  objet?: ArbrePotId | ParcelleId;
}

/** Les parcelles du potager (vide si pas acheté), avec leur case et leur état à `t`. */
export function parcellesPotager(ferme: Ferme, t: number): CultureEnPlace<EtatParcelle>[] {
  // Chaque bac est un objet déplaçable (PARCELLES) : sa case est dans la disposition.
  return casesCultures(ferme).map((c) => ({
    index: c.index,
    case: { i: c.i, j: c.j },
    etat: etatParcelle(ferme, c.index, t),
    objet: PARCELLES[c.index]!,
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

/** Vrai si ce petit pot est dans la ferme (offert ou acheté). */
export function aLePot(ferme: Ferme, pot: PotId): boolean {
  return estPot(pot) && Object.hasOwn(ferme.pots, pot);
}

/** Un petit pot posé dans la ferme, avec sa case (coin) et sa plante (pour la scène). */
export interface PotEnPlace {
  pot: PotId;
  case: CaseFerme;
  etat: EtatParcelle;
}

/** Les petits pots présents (ordre de POTS), avec leur case et leur état à `t`. */
export function potsFerme(ferme: Ferme, t: number): PotEnPlace[] {
  return POTS.filter((p) => aLePot(ferme, p)).map((pot) => {
    const pose = ferme.disposition[pot];
    return { pot, case: { i: pose.i, j: pose.j }, etat: etatPot(ferme, pot, t) };
  });
}

/** Ce que fait le toucher d'un petit pot à `t` : planter (vide), récolter (prêt), rien (pousse). */
export function actionPot(ferme: Ferme, pot: PotId, t: number): 'planter' | 'recolter' | null {
  if (!aLePot(ferme, pot)) return null;
  const e = etatPot(ferme, pot, t);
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

/* ============================================================================
 * Actions (le temps `t` est l'heure de la ferme, déjà avancée)
 * ========================================================================== */

const existe = (cases: readonly unknown[], n: number) =>
  Number.isInteger(n) && n >= 0 && n < cases.length;

const rienIci = (ferme: Ferme): Resultat => ({ ok: false, ferme, message: message('rienIci') });

/**
 * Le prix d'une graine (`prixGraine`) ou d'un jeune arbre (`prix`) : `null` si on peut payer,
 * sinon le refus gentil avec les pièces qui manquent. Rien n'est payé.
 */
function manque(ferme: Ferme, prix: number, cle: 'potager.pasAssez' | 'verger.pasAssez') {
  return ferme.pieces >= prix
    ? null
    : ({ ok: false, ferme, message: message(cle, { n: prix - ferme.pieces }) } as Resultat);
}

/** Combien de temps (ms) pousse ce légume s'il est planté maintenant (l'abreuvoir amélioré aide). */
export function dureePousse(ferme: Ferme, legume: LegumeId): number {
  return (legumeDe(legume)!.pousseMinutes * MINUTE * (100 - pousseEnMoins(ferme))) / 100;
}

/** Met une graine payée en terre (parcelle ou pot) : `ecrire` range le semis dans la ferme. */
function semer(
  ferme: Ferme,
  dejaPlante: boolean,
  legume: LegumeId,
  t: number,
  ecrire: (f: Ferme, s: Semis) => Ferme,
): Resultat {
  const l = legumeDe(legume)!;
  if (dejaPlante) return { ok: false, ferme, message: message('potager.dejaPlante') };
  const refus = manque(ferme, l.prixGraine, 'potager.pasAssez');
  if (refus) return refus;
  const duree = dureePousse(ferme, l.id);
  return {
    ok: true,
    ferme: ecrire(
      { ...ferme, pieces: ferme.pieces - l.prixGraine, xp: ferme.xp + XP.plantation },
      {
        legume: l.id,
        planteLe: t,
        ...(duree < l.pousseMinutes * MINUTE ? { pretLe: t + duree } : {}),
      },
    ),
    message: message('potager.plante', {
      type: enPhrase(l.nom),
      duree: dureeCulture(duree),
    }),
  };
}

/**
 * Récolte un semis prêt (parcelle ou pot) : `n` légumes au garde-manger s'il y a la place pour
 * tous, sinon refus (la plante reste prête, rien ne se perd). `vider` remet la place vide.
 */
function recolterSemis(
  ferme: Ferme,
  e: EtatParcelle,
  n: number,
  t: number,
  vider: (f: Ferme) => Ferme,
): Resultat {
  if (e.etat === 'vide') return rienIci(ferme);
  if (e.etape !== 'pret') {
    return {
      ok: false,
      ferme,
      message: message('potager.pasPret', { duree: dureeCulture(e.pretLe - t) }),
    };
  }
  if (placesLibres(ferme) < n) return { ok: false, ferme, message: message('panier.plein') };
  return {
    ok: true,
    ferme: vider({
      ...ferme,
      stock: ajouterStock(ferme.stock, e.legume, n),
      xp: ferme.xp + XP.recolte,
    }),
    message: message('potager.recolte', { n, type: enPhrase(legumeDe(e.legume)!.nom) }),
  };
}

/** Plante une graine payée sur une parcelle vide du potager (+XP.plantation). */
export function planter(ferme: Ferme, n: number, legume: LegumeId, t: number): Resultat {
  if (!legumeDe(legume) || !existe(ferme.potager, n)) return rienIci(ferme);
  return semer(ferme, ferme.potager[n] != null, legume, t, (f, s) => {
    const potager = f.potager.slice();
    potager[n] = s;
    return { ...f, potager };
  });
}

/** Récolte une parcelle prête : CULTURES.recolteParParcelle au garde-manger, +XP.recolte. */
export function recolter(ferme: Ferme, n: number, t: number): Resultat {
  if (!existe(ferme.potager, n)) return rienIci(ferme);
  return recolterSemis(ferme, etatParcelle(ferme, n, t), CULTURES.recolteParParcelle, t, (f) => {
    const potager = f.potager.slice();
    potager[n] = null;
    return { ...f, potager };
  });
}

/** Plante une graine payée dans un petit pot vide (+XP.plantation). */
export function planterPot(ferme: Ferme, pot: PotId, legume: LegumeId, t: number): Resultat {
  if (!legumeDe(legume) || !aLePot(ferme, pot)) return rienIci(ferme);
  return semer(ferme, ferme.pots[pot] != null, legume, t, (f, s) => ({
    ...f,
    pots: { ...f.pots, [pot]: s },
  }));
}

/** Récolte un petit pot prêt : CULTURES.recolteParPot au garde-manger, +XP.recolte. */
export function recolterPot(ferme: Ferme, pot: PotId, t: number): Resultat {
  if (!aLePot(ferme, pot)) return rienIci(ferme);
  return recolterSemis(ferme, etatPot(ferme, pot, t), CULTURES.recolteParPot, t, (f) => ({
    ...f,
    pots: { ...f.pots, [pot]: null },
  }));
}

/** Plante un jeune arbre payé (ARBRES[].prix) sur un emplacement vide du verger (+XP.plantation). */
export function planterArbre(ferme: Ferme, n: number, arbre: ArbreId, t: number): Resultat {
  const a = arbreDe(arbre);
  if (!a || !existe(ferme.verger, n)) return rienIci(ferme);
  if (ferme.verger[n]) return { ok: false, ferme, message: message('verger.dejaPlante') };
  const refus = manque(ferme, a.prix, 'verger.pasAssez');
  if (refus) return refus;
  const verger = ferme.verger.slice();
  verger[n] = { arbre: a.id, planteLe: t, fruitsDepuis: t + CROISSANCE };
  return {
    ok: true,
    ferme: { ...ferme, verger, pieces: ferme.pieces - a.prix, xp: ferme.xp + XP.plantation },
    message: message('verger.plante', {
      type: enPhrase(a.nom),
      duree: dureeCulture(CROISSANCE),
    }),
  };
}

/**
 * Cueille les fruits de l'arbre : autant que le garde-manger en prend, +XP.recolte par fruit. Ceux qui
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
  const k = Math.min(e.fruits, placesLibres(ferme));
  if (k <= 0) return { ok: false, ferme, message: message('panier.plein') };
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
      stock: ajouterStock(ferme.stock, e.fruit, k),
      xp: ferme.xp + k * XP.recolte,
    },
    message: message('verger.cueilli', { n: k }),
  };
}

/**
 * Donne une récolte du garde-manger à un cochon d'Inde : comme un repas (refusé s'il n'a plus
 * faim, SOINS.seuilRassasie), avec le rassasiement et le bonheur de LEGUMES ou FRUITS ; en retire
 * une ; compte pour la quête « nourrir ». C'est l'envie en cours du cochon d'Inde : l'envie est
 * satisfaite (`satisfaireEnvie`). À 0 : refus sans effet, avec le conseil qui dit où en trouver.
 */
export function donnerRecolte(
  ferme: Ferme,
  cochonId: string,
  recolte: RecolteId,
  t: number = ferme.majLe,
): Resultat {
  const r = legumeDe(recolte) ?? fruitDe(recolte);
  if (!r) return rienIci(ferme);
  const c = trouverCochon(ferme, cochonId);
  if (stockDe(ferme, r.id) <= 0) return { ok: false, ferme, message: conseilStockVide(r.id) };
  const envie = satisfaireEnvie(ferme, cochonId, r.id, t);
  if (envie) return { ok: true, ...envie };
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
    ferme: avancerQuete({ ...g, stock: ajouterStock(ferme.stock, r.id, -1) }, 'nourrir'),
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
  if (!l) return null;
  const s: Semis = { legume: l.id, planteLe: Math.min(x.planteLe, majLe) + 0 };
  // Prêt plus tôt (abreuvoir amélioré) : jamais avant la plantation ni après la durée habituelle.
  if (estInstant(x.pretLe) && x.pretLe >= s.planteLe) {
    const normal = s.planteLe + l.pousseMinutes * MINUTE;
    if (x.pretLe < normal) s.pretLe = x.pretLe;
  }
  return s;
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

/** Les petits pots présents : offerts (sans achat), ou dont l'achat est fait. */
export function potsPresents(ferme: Ferme): PotId[] {
  return POTS.filter((p) => {
    const o = OBJETS_DEPLACABLES.find((x) => x.id === p);
    return o !== undefined && (o.achat === undefined || ferme.achats.includes(o.achat));
  });
}

/**
 * Remet les cultures en ordre (après un achat, à la lecture) : une case par parcelle du potager
 * et par emplacement du verger si l'extension est achetée (vides au départ), aucune sinon ; une
 * clé par petit pot présent (vide au départ) ; une case abîmée (légume ou arbre inconnu, heure
 * illisible) redevient vide ; une heure dans le futur est ramenée à `majLe`. Le garde-manger ne
 * garde que des sortes connues, en entiers ≥ 1 (`lireStock` : rien d'autre n'est retiré). Ferme
 * rendue telle quelle si rien ne change.
 */
export function reparerCultures(ferme: Ferme): Ferme {
  const lus = (x: unknown) => (Array.isArray(x) ? (x as unknown[]) : []);
  const potager = ferme.achats.includes('potager')
    ? PARCELLES_POTAGER.map((_, n) => semisLu(lus(ferme.potager)[n], ferme.majLe))
    : [];
  const verger = ferme.achats.includes('verger')
    ? EMPLACEMENTS_VERGER.map((_, n) => arbreLu(lus(ferme.verger)[n], ferme.majLe))
    : [];
  const potsBruts: unknown = ferme.pots;
  const potsLus = estObjet(potsBruts) ? potsBruts : {};
  const pots: PotsFerme = {};
  for (const p of potsPresents(ferme)) pots[p] = semisLu(potsLus[p], ferme.majLe);
  const brut: unknown = ferme.stock;
  const stock = lireStock(brut);
  const memes =
    Array.isArray(ferme.potager) &&
    Array.isArray(ferme.verger) &&
    memesCases(potager, ferme.potager) &&
    memesCases(verger, ferme.verger) &&
    estObjet(potsBruts) &&
    JSON.stringify(pots) === JSON.stringify(potsBruts) &&
    estObjet(brut) &&
    JSON.stringify(stock) === JSON.stringify(brut);
  return memes ? ferme : { ...ferme, potager, verger, pots, stock };
}
