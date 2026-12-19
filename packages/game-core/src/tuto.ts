/* ============================================================================
 * Le tutoriel : premiers pas, proposition aux anciennes fermes, cartes « Nouveau ! ».
 * Textes, étapes, ordre et déclencheurs : packages/content (tutoriel.ts). Ici, les règles :
 * où en est le joueur, ce qui fait avancer une étape, quelles cartes sont dues.
 * Le tuto ne donne ni pièces ni XP (les quêtes « premiers pas » paient comme avant).
 * ========================================================================== */
import {
  ETAPES_TUTO,
  ETAPES_TUTO_IDS,
  NOUVEAUTES,
  NOUVEAUTES_IDS,
  SOINS,
  type CarteNouveau,
  type DeclencheurNouveau,
  type EtapeTuto,
  type EtapeTutoId,
  type FinEtapeTuto,
  type IdNouveau,
} from '@foliii/content';
import { achatsEtats, besoinsAuto, capaciteCabane } from './achats';
import { enviesEnCours } from './envies';
import { estHeros, peutServir } from './marche';
import { niveauDe } from './niveaux';
import { auNid, nidsDe } from './nids';
import type { Action, EtapeTutoEtat, EtatTuto, Ferme, Message } from './types';

/** Ce que l'interface sait et que la ferme ne contient pas (pour `nouveautesAMontrer`). */
export interface ContexteNouveautes {
  /** Heure de l'écran (ms), pour savoir si une envie est en cours. Absent : `ferme.majLe`. */
  maintenant?: number | undefined;
  /** Nombre d'amis du joueur (liste des copains, côté API). Absent : 0. */
  amis?: number | undefined;
}

/** Le tuto d'une ferme neuve : il démarre tout seul. */
export const tutoDepart = (): EtatTuto => ({ etape: 'bienvenue', vus: [] });

/**
 * Le tuto de la ferme ; absent (ferme construite à la main) : fini, aucune carte vue. Une étape
 * que l'état de la ferme a rendue sans objet entre-temps (ex. mangeoire achetée pendant l'étape
 * « nourrir » : plus de bouton Foin) est sautée.
 */
export function etatTuto(ferme: Ferme): EtatTuto {
  const t = ferme.tuto ?? { etape: 'fini', vus: [] };
  if (!estEtape(t.etape) || !dejaFaite(ferme, t.etape)) return t;
  return { ...t, etape: etapeApres(ferme, t.etape) };
}

const estEtape = (x: unknown): x is EtapeTutoId =>
  (ETAPES_TUTO_IDS as readonly unknown[]).includes(x);
const estEtat = (x: unknown): x is EtapeTutoEtat => x === 'propose' || x === 'fini' || estEtape(x);
const estIdNouveau = (x: unknown): x is IdNouveau =>
  (NOUVEAUTES_IDS as readonly unknown[]).includes(x);

/**
 * Relit le tuto d'une sauvegarde : étape inconnue ou forme abîmée → `undefined` (la migration le
 * refait) ; ids de cartes inconnus et doublons oubliés.
 */
export function lireTuto(x: unknown): EtatTuto | undefined {
  if (typeof x !== 'object' || x === null) return undefined;
  const { etape, vus } = x as { etape?: unknown; vus?: unknown };
  if (!estEtat(etape) || !Array.isArray(vus)) return undefined;
  return { etape, vus: [...new Set(vus.filter(estIdNouveau))] };
}

/** L'étape en cours des premiers pas (définition du contenu), ou `null` (proposé, fini). */
export function etapeTuto(ferme: Ferme): EtapeTuto | null {
  const { etape } = etatTuto(ferme);
  return ETAPES_TUTO.find((e) => e.id === etape) ?? null;
}

/** Vrai si cette carte « Nouveau ! » a déjà été vue (ex. carte de règles avant le cache-cache). */
export const nouveauVu = (ferme: Ferme, id: IdNouveau): boolean => etatTuto(ferme).vus.includes(id);

/**
 * Le bouton « Pérou » apparaît (même règle que les règles du Pérou et la fiche) : cabane pleine
 * et au moins un cochon d'Inde qui peut partir (pas un héros, pas au nid).
 */
export function perouPossible(ferme: Ferme): boolean {
  return (
    ferme.cochons.length >= capaciteCabane(ferme) &&
    ferme.cochons.some((c) => !estHeros(c) && auNid(ferme, c.id) === null)
  );
}

/** Une étape que l'état de la ferme rend déjà faite : elle se termine dès qu'on l'atteint. */
function dejaFaite(ferme: Ferme, etape: EtapeTutoId): boolean {
  // Un nid déjà lancé (préparé ou occupé) ; un achat déjà fait (comme `dejaFait` de quetes.ts).
  if (etape === 'nid') return nidsDe(ferme).some(({ nid }) => nid.etat !== 'vide');
  if (etape === 'achat') return ferme.achats.length > 0;
  // Mangeoire ou abreuvoir achetés : le cercle du cochon n'a plus de Foin ni d'Eau (actionsCochon).
  if (etape === 'nourrir') return besoinsAuto(ferme).some((b) => b.besoin === 'satiete');
  if (etape === 'boire') return besoinsAuto(ferme).some((b) => b.besoin === 'hydratation');
  return false;
}

/** L'étape après `etape`, en sautant celles déjà faites ; `fini` après la dernière. */
function etapeApres(ferme: Ferme, etape: EtapeTutoId): EtapeTutoEtat {
  for (let i = ETAPES_TUTO_IDS.indexOf(etape) + 1; i < ETAPES_TUTO_IDS.length; i++) {
    const id = ETAPES_TUTO_IDS[i]!;
    if (!dejaFaite(ferme, id)) return id;
  }
  return 'fini';
}

const avecEtape = (ferme: Ferme, etape: EtapeTutoEtat): Ferme => ({
  ...ferme,
  tuto: { ...etatTuto(ferme), etape },
});

/**
 * Vrai si l'étape en cours ne peut pas encore se faire : l'interface montre alors son texte
 * `attente` (le jeu continue). Personne n'a faim ou soif, pas encore de bébé (carnet), personne
 * à qui confier un cochon d'Inde, aucun achat à portée.
 */
export function etapeTutoEnAttente(ferme: Ferme): boolean {
  const e = etapeTuto(ferme);
  if (!e) return false;
  const cible = e.cible.genre === 'scene' ? ferme.cochons.find((c) => c.id === e.cible.id) : null;
  const besoin = (champ: 'satiete' | 'hydratation') =>
    cible && cible[champ] < SOINS.seuilRassasie
      ? false
      : !ferme.cochons.some((c) => c[champ] < SOINS.seuilRassasie);
  switch (e.id) {
    case 'nourrir':
      return besoin('satiete');
    case 'boire':
      return besoin('hydratation');
    case 'carnet':
      // `prochainId` part de 1 : il bouge à la première naissance.
      return ferme.prochainId <= 1;
    case 'villageois':
      return (
        ferme.villageois.length === 0 || !ferme.cochons.some((c) => peutServir(ferme, c.id).ok)
      );
    case 'achat':
      return !achatsEtats(ferme).some((a) => a.etat.etat === 'disponible');
    default:
      return false;
  }
}

/** Ce que termine une action du jeu, si elle a réussi (`nettoyer` compte même déjà propre). */
function finDe(action: Action, ok: boolean): FinEtapeTuto | null {
  switch (action.type) {
    case 'nettoyer':
      // Seul refus possible : déjà propre. Le contrat compte l'étape quand même.
      return 'nettoyer';
    case 'nourrir':
      return ok ? 'nourrir' : null;
    case 'eau':
      return ok ? 'boire' : null;
    case 'preparerNid':
      return ok ? 'nid' : null;
    case 'servirVillageois':
      return ok ? 'confier' : null;
    case 'acheter':
      return ok ? 'acheter' : null;
    default:
      return null;
  }
}

/**
 * Après une action du jeu (`agir`) : si elle termine l'étape en cours, le tuto passe à la
 * suivante. Seule l'étape en cours avance : une action d'une étape future ne la saute pas.
 */
export function suivreTuto(ferme: Ferme, action: Action, ok: boolean): Ferme {
  const brute = ferme.tuto?.etape;
  const e = ETAPES_TUTO.find((x) => x.id === brute);
  if (e && finDe(action, ok) === e.fin) return avecEtape(ferme, etapeApres(ferme, e.id));
  // L'action a pu rendre l'étape sans objet (ex. mangeoire achetée) : on garde l'étape réelle.
  const reelle = etatTuto(ferme).etape;
  return brute !== undefined && reelle !== brute ? avecEtape(ferme, reelle) : ferme;
}

/** Actions du tutoriel. */
export type ActionTuto = Extract<
  Action,
  { type: 'tutoSuivant' | 'tutoPasser' | 'tutoRevoir' | 'tutoAccepter' | 'tutoRefuser' | 'tutoVu' }
>;

export const estActionTuto = (a: Action): a is ActionTuto =>
  a.type === 'tutoSuivant' ||
  a.type === 'tutoPasser' ||
  a.type === 'tutoRevoir' ||
  a.type === 'tutoAccepter' ||
  a.type === 'tutoRefuser' ||
  a.type === 'tutoVu';

/** Fins que l'interface signale elle-même avec `tutoSuivant`. */
const FINS_INTERFACE: readonly FinEtapeTuto[] = ['bouton', 'camera', 'carnet'];

const tuto = (cle: Extract<Message, { groupe: 'tuto' }>['cle']): Message => ({
  groupe: 'tuto',
  cle,
  valeurs: {},
});

/** Message de l'étape où l'on arrive : sa consigne, ou la phrase de fin. */
const messageEtape = (etape: EtapeTutoEtat): Message =>
  estEtape(etape) ? { groupe: 'etapeTuto', cle: etape, valeurs: {} } : tuto('fin');

/**
 * Applique une action du tuto. Refus (ferme inchangée, `ok: false`) : `tutoSuivant` sur une
 * étape qui attend une action du jeu ou pas encore possible (carnet avant la naissance),
 * `tutoPasser` déjà fini, `tutoAccepter` / `tutoRefuser` hors proposition, `tutoVu` déjà vue.
 * `tutoRevoir` remet à « bienvenue » sans toucher aux quêtes, pièces ni cartes vues.
 */
export function agirTuto(
  ferme: Ferme,
  action: ActionTuto,
): { ok: boolean; ferme: Ferme; message: Message } {
  const t = etatTuto(ferme);
  const e = etapeTuto(ferme);
  const refus = (message: Message) => ({ ok: false, ferme, message });
  const enCours = e ? messageEtape(e.id) : tuto('fin');
  switch (action.type) {
    case 'tutoSuivant': {
      if (!e || !FINS_INTERFACE.includes(e.fin) || etapeTutoEnAttente(ferme)) return refus(enCours);
      const etape = etapeApres(ferme, e.id);
      return { ok: true, ferme: avecEtape(ferme, etape), message: messageEtape(etape) };
    }
    case 'tutoPasser':
      if (t.etape === 'fini') return refus(tuto('fin'));
      return { ok: true, ferme: avecEtape(ferme, 'fini'), message: tuto('passe') };
    case 'tutoRevoir':
      return {
        ok: true,
        ferme: avecEtape(ferme, 'bienvenue'),
        message: tuto('bienvenue.texte'),
      };
    case 'tutoAccepter':
      if (t.etape !== 'propose') return refus(enCours);
      return { ok: true, ferme: avecEtape(ferme, 'bienvenue'), message: tuto('bienvenue.texte') };
    case 'tutoRefuser':
      if (t.etape !== 'propose') return refus(enCours);
      return { ok: true, ferme: avecEtape(ferme, 'fini'), message: tuto('proposition.plusTard') };
    case 'tutoVu': {
      const message: Message = { groupe: 'nouveau', cle: action.id, valeurs: {} };
      if (t.vus.includes(action.id)) return refus(message);
      return { ok: true, ferme: { ...ferme, tuto: { ...t, vus: [...t.vus, action.id] } }, message };
    }
  }
}

/** Vrai si ce déclencheur est atteint en ce moment. */
function atteint(ferme: Ferme, d: DeclencheurNouveau, ctx: ContexteNouveautes): boolean {
  const niveau = niveauDe(ferme.xp).niveau;
  switch (d.genre) {
    case 'niveau':
      return niveau >= d.niveau;
    case 'envie':
      return enviesEnCours(ferme, ctx.maintenant ?? ferme.majLe).length > 0;
    case 'ami':
      return (ctx.amis ?? 0) > 0 || niveau >= d.niveau;
    case 'fatigue':
      return perouPossible(ferme);
  }
}

/**
 * Les cartes « Nouveau ! » dues, dans l'ordre de NOUVEAUTES (la première passe d'abord) :
 * déclencheur atteint, pas encore vue, et jamais pendant les premiers pas ni la proposition.
 * L'interface en montre une à la fois (écart TUTO.ecartNouveautesMs), puis envoie `tutoVu`.
 */
export function nouveautesAMontrer(
  ferme: Ferme,
  contexte: ContexteNouveautes = {},
): CarteNouveau[] {
  const t = etatTuto(ferme);
  if (t.etape !== 'fini') return [];
  return NOUVEAUTES.filter((c) => !t.vus.includes(c.id) && atteint(ferme, c.declencheur, contexte));
}

/**
 * Le tuto d'une ancienne ferme (sauvegarde sans `tuto`) : Piquou propose un petit tour une fois.
 * Les cartes des fonctions déjà débloquées sont marquées vues (une envie déjà tirée, un voyage
 * déjà fait comptent), SAUF celle du cache-cache : tout le monde la voit une fois.
 */
export function tutoMigre(ferme: Ferme): EtatTuto {
  const deja = (d: DeclencheurNouveau): boolean => {
    if (d.genre === 'envie') return ferme.envie !== null || ferme.marche.envies > 1;
    if (d.genre === 'fatigue') return perouPossible(ferme) || ferme.voyages.length > 0;
    return atteint(ferme, d, {});
  };
  const vus = NOUVEAUTES.filter((c) => c.id !== 'cacheCache' && deja(c.declencheur)).map(
    (c) => c.id,
  );
  return { etape: 'propose', vus };
}
